"use client";

import { ArrowDown, ArrowUp, CircleCheck, Loader, TriangleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";
import { OrderDraftEditor } from "@/components/orders/OrderDraftEditor";
import { SimulatedChip } from "@/components/SimulatedChip";
import Link from "next/link";
import { LinkButton } from "@/components/ui/LinkButton";
import { TextField } from "@/components/ui/TextField";
import type { ChatCard } from "@/lib/chat/events";
import { useCardState } from "@/lib/hooks/useCardState";
import { useOnline } from "@/lib/hooks/useOnline";
import { useStoredRecorder } from "@/lib/hooks/useStoredRecorder";
import { notifyStockChanged } from "@/lib/stockEvents";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { RECORDER_MAX_LENGTH } from "@/lib/stock/limits";
import { TEXT } from "@/lib/text";

const C = TEXT.chat.ui.card;
const T = TEXT.stock.ui;
// ບັດແບບ alert ຂອງ iOS: ມຸມມົນ 18, ເສັ້ນບາງ, ເງົາອ່ອນ; ແຖວປຸ່ມລຸ່ມແບ່ງ 2 ຖັນ (ຍົກເລີກ | ຢືນຢັນ)
const shell = "flex flex-col gap-2 overflow-hidden rounded-[18px] border border-sep bg-card p-3 shadow-sm";
const alertShell = "overflow-hidden rounded-[18px] border border-sep bg-card shadow-sm";
const REQUEST_TIMEOUT_MS = 10_000;

type MovementState =
  | { k: "saved"; balance: number; unit: string; kind: "in" | "out"; qty: number; replay: boolean }
  | { k: "dismissed" };

// Idempotency-Key (8–128 ຕົວ) ຄົງທີ່ຕໍ່ບັດ: ກົດຢືນຢັນຊ້ຳ/ກັບມາຫຼັງ reload → server ບໍ່ບັນທຶກຊ້ຳ
function movementKey(cardId: string | undefined): string {
  if (cardId) return `chat-${cardId}`.replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 128);
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return `chat-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

// ບັດຮ່າງຮັບ/ເບີກ: Agent ບໍ່ບັນທຶກເອງ — ຄົນກົດ "ຢືນຢັນບັນທຶກ" → POST /api/stock/movements (via "chat") ຄືຟອມເດີມ
export function MovementDraftCard({
  card,
  cardId,
}: {
  card: Extract<ChatCard, { kind: "movement_draft" }>;
  cardId?: string;
}) {
  const d = card.draft;
  const online = useOnline();
  const [state, setState] = useCardState<MovementState>(cardId);
  const { recorder, setRecorder, remember } = useStoredRecorder();
  const [needRecorder, setNeedRecorder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const keyRef = useRef<string | null>(null);
  const reasonId = useId();
  const blocked = d.warning === "insufficient";
  const demo = card.dataMode === "demo";

  if (state?.k === "dismissed") {
    return (
      <section data-card="movement_draft" data-state="dismissed" aria-label={C.movementTitle} className={shell}>
        <p role="status" className="text-sm text-muted-fg">
          {C.draftDiscarded}
        </p>
      </section>
    );
  }
  if (state?.k === "saved") {
    return (
      <section data-card="movement_draft" data-state="saved" aria-label={C.movementTitle} className={shell}>
        <p className={`flex items-center gap-2 rounded-button border-2 px-3 py-2 font-bold ${GROUP_CLASSES.ok}`}>
          <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
          {C.recordedTitle}
        </p>
        <p role="status" className="leading-[1.4]">
          <span className="block font-bold wrap-break-word">{d.name}</span>
          <span className="block">{C.recordedLine(T.kind[state.kind], state.qty, state.unit)}</span>
          <span className="block text-lg font-bold">{C.recordedBalance(state.balance, state.unit)}</span>
          {state.replay ? <span className="block text-sm text-muted-fg">{C.recordedReplay}</span> : null}
        </p>
        {demo ? <SimulatedChip className="text-muted-fg" /> : null}
        <LinkButton href={`/stock/${encodeURIComponent(d.code)}`} variant="secondary" className="w-full">
          {C.openStock}
        </LinkButton>
      </section>
    );
  }

  async function confirm() {
    if (savingRef.current || !online || blocked) return;
    if (needRecorder && recorder.trim() === "") {
      setError(C.recorderNeeded);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    keyRef.current ??= movementKey(cardId);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": keyRef.current },
        body: JSON.stringify({
          code: d.code,
          kind: d.kind,
          qty: d.qty,
          unit: d.unit,
          via: "chat",
          ...(d.note ? { note: d.note } : {}),
          ...(recorder.trim() ? { recordedBy: recorder.trim().slice(0, RECORDER_MAX_LENGTH) } : {}),
        }),
        signal: controller.signal,
      });
      const body = (await res.json().catch(() => ({}))) as {
        movement?: { code: string; kind: "in" | "out"; qty: number; unit: string };
        balance?: number;
        replay?: boolean;
        error?: string;
        field?: string;
      };
      if ((res.status === 201 || res.status === 200) && body.movement) {
        remember();
        // 200 (key ຊ້ຳ) ບໍ່ມີ balance → ອ່ານຍອດປັດຈຸບັນຈາກ server
        let balance = body.balance;
        if (balance === undefined) {
          const again = await fetch(`/api/stock?code=${encodeURIComponent(d.code)}`, { cache: "no-store" })
            .then((r) => (r.ok ? (r.json() as Promise<{ items?: { quantity: number }[] }>) : null))
            .catch(() => null);
          balance = again?.items?.[0]?.quantity ?? 0;
        }
        setState({
          k: "saved",
          balance,
          unit: body.movement.unit,
          kind: body.movement.kind,
          qty: body.movement.qty,
          replay: res.status === 200,
        });
        notifyStockChanged();
      } else {
        if (body.field === "recordedBy") setNeedRecorder(true);
        setError(body.error ?? TEXT.api.serverError);
      }
    } catch (err) {
      setError(err instanceof DOMException && err.name === "AbortError" ? C.saveTimeout : C.saveNetwork);
    } finally {
      clearTimeout(timer);
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <section
      data-card="movement_draft"
      aria-label={C.movementTitle}
      aria-busy={saving || undefined}
      className={alertShell}
    >
      <div className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg bg-butter text-on-butter">
          {d.kind === "out" ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
        <h3 className="min-w-0 text-sm leading-[1.4] font-semibold text-muted-fg">{C.movementTitle}</h3>
        <span className="ml-auto shrink-0 rounded-full bg-lime px-2.5 text-xs leading-[1.7] font-bold text-on-lime">{C.draftTag}</span>
      </div>
      {demo ? <SimulatedChip className="text-muted-fg" /> : null}
      <p className="leading-[1.4]">
        <span className="block font-bold wrap-break-word">{d.name}</span>
        <span className="sb-code text-sm text-muted-fg">{d.code}</span>
      </p>
      <p className="text-lg font-bold">
        {T.kind[d.kind]} {d.qty} {d.unit}
      </p>
      <p className="text-sm text-muted-fg">
        {C.quantity} {d.currentQuantity} {d.unit}
      </p>
      {d.note ? <p className="text-sm wrap-break-word">{d.note}</p> : null}
      {card.typedUnit ? (
        <p className={`rounded-button border-2 px-3 py-2 text-sm font-semibold ${GROUP_CLASSES.warn}`}>
          {C.unitMismatchNote(card.typedUnit, d.unit)}
        </p>
      ) : null}
      {blocked ? (
        <p
          id={reasonId}
          className={`flex items-start gap-2 rounded-button border-2 px-3 py-2 font-semibold ${GROUP_CLASSES.warn}`}
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {C.insufficientBlocked}
        </p>
      ) : (
        <p className="text-sm text-muted-fg">{C.draftNote}</p>
      )}
      {needRecorder ? (
        <TextField
          label={C.recorderLabel}
          hint={T.form.recorderHint}
          value={recorder}
          onChange={(e) => {
            setRecorder(e.target.value);
            setError(null);
          }}
          autoComplete="off"
          className="w-full"
        />
      ) : null}
      {error ? (
        <p role="alert" className={`rounded-button border-2 px-3 py-2 font-semibold ${GROUP_CLASSES.danger}`}>
          {error}
        </p>
      ) : null}
      {!online ? (
        <p id={reasonId} role="status" className="text-sm font-semibold text-muted-fg">
          {TEXT.offline.saveDisabled}
        </p>
      ) : null}
      <Link
        href={`/stock/new?code=${encodeURIComponent(d.code)}&kind=${d.kind}`}
        className="sb-press inline-flex min-h-11 w-fit items-center text-sm font-semibold text-link underline underline-offset-4"
      >
        {C.editInForm}
      </Link>
      </div>
      {/* ແຖວປຸ່ມແບບ alert ຂອງ iOS: ຍົກເລີກ | ຢືນຢັນ (logic ເດີມ: disabled ເມື່ອອອບລາຍ/ເບີກເກີນ, aria-describedby, aria-busy) */}
      <div className="grid grid-cols-2 border-t border-sep">
        <button
          type="button"
          onClick={() => setState({ k: "dismissed" })}
          disabled={saving}
          className="sb-press min-h-12 px-2 text-base leading-[1.4] text-muted-fg disabled:opacity-60"
        >
          {C.discardDraft}
        </button>
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={!online || blocked || saving}
          aria-busy={saving || undefined}
          aria-describedby={!online || blocked ? reasonId : undefined}
          className="sb-press min-h-12 border-l border-sep px-2 text-base leading-[1.4] font-bold text-link disabled:cursor-not-allowed disabled:text-muted-fg"
        >
          {saving ? <Loader aria-hidden="true" className="mr-2 inline size-5 animate-spin" /> : null}
          {C.confirmRecord}
        </button>
      </div>
    </section>
  );
}

type OrderState = { k: "saved"; count: number } | { k: "dismissed" };

// ບັດຮ່າງໃບສັ່ງຊື້: ໃຊ້ OrderDraftEditor ເດີມ (ແກ້ຈຳນວນ → "ຢືນຢັນສັ່ງ" → POST /api/orders) — Agent ບໍ່ສ້າງໃບເອງ
export function OrderDraftCard({
  card,
  cardId,
}: {
  card: Extract<ChatCard, { kind: "order_draft" }>;
  cardId?: string;
}) {
  const [state, setState] = useCardState<OrderState>(cardId);
  if (state?.k === "dismissed") {
    return (
      <section data-card="order_draft" data-state="dismissed" aria-label={C.orderTitle} className={shell}>
        <p role="status" className="text-sm text-muted-fg">
          {C.orderDiscarded}
        </p>
      </section>
    );
  }
  if (state?.k === "saved") {
    return (
      <section data-card="order_draft" data-state="saved" aria-label={C.orderTitle} className={shell}>
        <p className={`flex items-center gap-2 rounded-button border-2 px-3 py-2 font-bold ${GROUP_CLASSES.ok}`}>
          <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
          {C.orderSavedTitle}
        </p>
        <p role="status" className="text-sm text-muted-fg">
          {C.orderSavedDesc}
        </p>
        <LinkButton href="/orders" className="w-full">
          {TEXT.orders.draft.viewOrders}
        </LinkButton>
      </section>
    );
  }
  return (
    <div data-card="order_draft" role="group" aria-label={C.orderTitle}>
      <OrderDraftEditor
        lines={card.draft.items.map((i) => ({
          code: i.code,
          name: i.name,
          unit: i.unit,
          suggestQty: i.qty,
        }))}
        dataMode={card.dataMode}
        keySeed={cardId}
        onSaved={(order) => {
          setState({ k: "saved", count: order.items.length });
          notifyStockChanged();
        }}
        onDiscard={() => setState({ k: "dismissed" })}
      />
    </div>
  );
}
