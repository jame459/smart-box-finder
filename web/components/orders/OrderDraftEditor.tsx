"use client";

import { Loader, ShoppingCart, Trash2 } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { useAlerts } from "@/components/AlertsFeed";
import { Mascot } from "@/components/Mascot";
import { SimulatedChip } from "@/components/SimulatedChip";
import { LinkButton } from "@/components/ui/LinkButton";
import { TextField } from "@/components/ui/TextField";
import { useOnline } from "@/lib/hooks/useOnline";
import { useStoredRecorder } from "@/lib/hooks/useStoredRecorder";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { NOTE_MAX_LENGTH, ORDER_QTY_MAX, RECORDER_MAX_LENGTH } from "@/lib/stock/limits";
import { parseQtyInput } from "@/lib/stock/qtyInput";
import type { Order, StockDataMode } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const D = TEXT.orders.draft;
const REQUEST_TIMEOUT_MS = 10_000;

export type DraftLine = {
  code: string;
  name: string;
  unit: string;
  // ຈຳນວນແນະນຳຈາກ server (null = ຍັງແນະນຳບໍ່ໄດ້ → ຕ້ອງໃສ່ເອງ)
  suggestQty: number | null;
};

// Idempotency-Key (8–128 ຕົວ): ໃຊ້ getRandomValues ເພາະ crypto.randomUUID ໃຊ້ບໍ່ໄດ້ເທິງ http (ບໍ່ແມ່ນ secure context)
function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `order-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

// key ຄົງທີ່ຈາກ (ບັດ + ຂໍ້ມູນທີ່ສົ່ງ): ຂໍ້ມູນຕ່າງ = key ຕ່າງ (ບໍ່ຊົນ 409 keyConflict ຂອງ server)
function seededKey(seed: string, sig: string): string {
  let h = 5381;
  for (const ch of sig) h = ((h * 33) ^ (ch.codePointAt(0) ?? 0)) >>> 0;
  return `order-chat-${seed}-${h.toString(36)}`.replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 128);
}

type Line = DraftLine & { qty: string };

type Props = {
  lines: DraftLine[];
  dataMode: StockDataMode;
  onDiscard: () => void;
  // ໃຊ້ໃນແຊັດ: ສ້າງໃບສຳເລັດ → ບອກບັດໃຫ້ຈື່ (ບໍ່ກັບເປັນຮ່າງຫຼັງ reload)
  onSaved?: (order: Order) => void;
  // ໃຊ້ໃນແຊັດ: Idempotency-Key ຄົງທີ່ຕໍ່ບັດ (ກັນໃບຊ້ຳຫຼັງກັບມາໜ້າແຊັດ); ບໍ່ມີ = ສຸ່ມ
  keySeed?: string;
  // STOCK_REQUIRE_RECORDER=true ຈະໃຫ້ server ປະຕິເສດຖ້າບໍ່ໃສ່ຊື່ — ສະແດງຜົນ error ຈາກ server
};

// ຮ່າງໃບສັ່ງຊື້ (ແກ້ຈຳນວນໄດ້) → "ຢືນຢັນສັ່ງ" → POST /api/orders (ຄົນກົດເທົ່ານັ້ນ — ກົດ 0.3)
// ສຳເລັດ → ສະແດງ "ສ້າງໃບສັ່ງຊື້ແລ້ວ" + ລິ້ງໄປ /orders; ກົດຊ້ຳບໍ່ໄດ້ (aria-busy + Idempotency-Key ຄົງທີ່)
export function OrderDraftEditor({ lines, dataMode, onDiscard, onSaved, keySeed }: Props) {
  const online = useOnline();
  const alerts = useAlerts();
  const { recorder, setRecorder, remember } = useStoredRecorder();
  const [items, setItems] = useState<Line[]>(() =>
    lines.map((l) => ({ ...l, qty: l.suggestQty && l.suggestQty > 0 ? String(l.suggestQty) : "" })),
  );
  const [note, setNote] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ order: Order; replay: boolean } | null>(null);
  const savingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const reasonId = useId();
  // Idempotency-Key ຄົງເດີມຕາບໃດທີ່ຂໍ້ມູນທີ່ສົ່ງຄືເກົ່າ (ລອງໃໝ່ຫຼັງເນັດຫຼຸດ → ບໍ່ສ້າງໃບຊ້ຳ)
  const keyRef = useRef<{ key: string; sig: string } | null>(null);

  const parsed = items.map((i) => parseQtyInput(i.qty, { min: 1, max: ORDER_QTY_MAX }));
  const noteTooLong = [...note].length > NOTE_MAX_LENGTH;
  const recorderTooLong = [...recorder.trim()].length > RECORDER_MAX_LENGTH;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingRef.current || !online) return;
    setAttempted(true);
    if (items.length === 0 || parsed.some((p) => "error" in p) || noteTooLong || recorderTooLong) {
      // ຍ້າຍ focus ໄປຊ່ອງທຳອິດທີ່ຜິດ (ໃຫ້ຄົນ + screen reader ຮູ້)
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    const payload = {
      items: items.map((i, idx) => ({ code: i.code, qty: (parsed[idx] as { value: number }).value })),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(recorder.trim() ? { recordedBy: recorder.trim() } : {}),
    };
    const sig = JSON.stringify(payload);
    if (!keyRef.current || keyRef.current.sig !== sig) {
      keyRef.current = { key: keySeed ? seededKey(keySeed, sig) : newIdempotencyKey(), sig };
    }
    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": keyRef.current.key },
        body: sig,
        signal: controller.signal,
      });
      const body = (await res.json().catch(() => ({}))) as { order?: Order; replay?: boolean; error?: string };
      if ((res.status === 201 || res.status === 200) && body.order) {
        remember();
        setSaved({ order: body.order, replay: res.status === 200 });
        keyRef.current = null;
        alerts.refresh();
        onSaved?.(body.order);
      } else {
        setFormError(body.error ?? TEXT.api.serverError);
      }
    } catch (err) {
      setFormError(err instanceof DOMException && err.name === "AbortError" ? D.timeoutError : D.networkError);
    } finally {
      clearTimeout(timer);
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <section
        data-order-saved
        className="flex flex-col items-center gap-3 rounded-card border-2 border-border bg-card p-4 text-center"
      >
        <Mascot eye="happy" size="md" />
        <h2 className="text-[22px] leading-[1.4] font-bold">{D.saved}</h2>
        <p role="status" className="text-muted-fg">
          {D.savedDesc}
        </p>
        {saved.replay ? <p className="text-sm text-muted-fg">{D.savedReplay}</p> : null}
        <p className="text-sm font-semibold">{TEXT.orders.internalNote}</p>
        <LinkButton href="/orders" className="w-full">
          {D.viewOrders}
        </LinkButton>
      </section>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      aria-busy={saving || undefined}
      aria-label={D.title}
      data-order-draft
      className="overflow-hidden rounded-[18px] border border-sep bg-card shadow-sm"
    >
      <div className="flex flex-col gap-3 p-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-lg bg-butter text-on-butter">
          <ShoppingCart className="size-4" />
        </span>
        <h2 className="text-base leading-[1.4] font-bold">{D.title}</h2>
        <span className="rounded-full bg-lime px-2.5 text-xs leading-[1.7] font-bold text-on-lime">{TEXT.chat.ui.card.draftTag}</span>
        {dataMode === "demo" ? <SimulatedChip className="text-muted-fg" /> : null}
      </div>
      <p className="text-sm text-muted-fg">{D.note}</p>
      <p className={`rounded-button border-2 px-3 py-2 text-sm font-semibold ${GROUP_CLASSES.info}`}>
        {TEXT.orders.internalNote}
      </p>

      {items.length === 0 ? <p className="text-muted-fg">{D.empty}</p> : null}
      <ul className="flex flex-col gap-3">
        {items.map((item, idx) => {
          const p = parsed[idx];
          const error =
            attempted || item.qty !== ""
              ? "error" in p
                ? p.error === "empty"
                  ? D.qtyEmpty
                  : D.qtyInvalid
                : undefined
              : undefined;
          return (
            <li key={item.code} className="flex flex-col gap-2 border-t-2 border-border pt-3 first:border-0 first:pt-0">
              <p className="leading-[1.4]">
                <span className="block font-bold wrap-break-word">{item.name}</span>
                <span className="sb-code text-sm text-muted-fg">{item.code}</span>
              </p>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <TextField
                    label={D.qtyLabel(item.name)}
                    hint={item.suggestQty === null ? TEXT.alerts.noSuggest : D.qtyHint}
                    error={error}
                    value={item.qty}
                    inputMode="decimal"
                    autoComplete="off"
                    enterKeyHint="done"
                    onChange={(e) => {
                      const v = e.target.value;
                      setItems((all) => all.map((x, i) => (i === idx ? { ...x, qty: v } : x)));
                      setFormError(null);
                    }}
                    className="w-full"
                  />
                </div>
                <span className="mt-8 shrink-0 text-base font-semibold text-muted-fg">{item.unit}</span>
              </div>
              <button
                type="button"
                aria-label={D.remove(item.name)}
                onClick={() => setItems((all) => all.filter((_, i) => i !== idx))}
                className="sb-press inline-flex min-h-12 w-fit items-center gap-2 rounded-button border-2 border-border bg-card px-3 text-base font-semibold text-fg"
              >
                <Trash2 aria-hidden="true" className="size-5" />
                {D.removeShort}
              </button>
            </li>
          );
        })}
      </ul>

      <TextField
        label={D.noteLabel}
        value={note}
        error={noteTooLong ? D.noteTooLong : undefined}
        onChange={(e) => setNote(e.target.value)}
        autoComplete="off"
        className="w-full"
      />
      <TextField
        label={D.recorderLabel}
        value={recorder}
        error={recorderTooLong ? TEXT.stock.ui.form.recorderTooLong : undefined}
        onChange={(e) => setRecorder(e.target.value)}
        autoComplete="off"
        className="w-full"
      />

      {formError ? (
        <p role="alert" className={`rounded-button border-2 px-3 py-2 text-base font-semibold ${GROUP_CLASSES.danger}`}>
          {formError}
        </p>
      ) : null}
      {!online ? (
        <p id={reasonId} role="status" className="text-sm font-semibold text-muted-fg">
          {TEXT.offline.saveDisabled}
        </p>
      ) : null}

      </div>
      {/* ແຖວປຸ່ມແບບ alert ຂອງ iOS: ຍົກເລີກ | ຢືນຢັນ */}
      <div className="grid grid-cols-2 border-t border-sep">
        <button
          type="button"
          onClick={onDiscard}
          disabled={saving}
          className="sb-press min-h-12 px-2 text-base leading-[1.4] text-muted-fg disabled:opacity-60"
        >
          {D.discard}
        </button>
        <button
          type="submit"
          disabled={!online || items.length === 0 || saving}
          aria-busy={saving || undefined}
          aria-describedby={!online ? reasonId : undefined}
          className="sb-press min-h-12 border-l border-sep px-2 text-base leading-[1.4] font-bold text-link disabled:cursor-not-allowed disabled:text-muted-fg"
        >
          {saving ? <Loader aria-hidden="true" className="mr-2 inline size-5 animate-spin" /> : null}
          {D.confirm}
        </button>
      </div>
    </form>
  );
}
