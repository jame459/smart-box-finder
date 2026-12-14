"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useAlerts } from "@/components/AlertsFeed";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { EmptyState } from "@/components/EmptyState";
import { Mascot } from "@/components/Mascot";
import { SimulatedChip } from "@/components/SimulatedChip";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { TextField } from "@/components/ui/TextField";
import { formatDateTime } from "@/lib/format";
import { useOnline } from "@/lib/hooks/useOnline";
import { useStoredRecorder } from "@/lib/hooks/useStoredRecorder";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { NOTE_MAX_LENGTH, ORDER_QTY_MAX, RECORDER_MAX_LENGTH } from "@/lib/stock/limits";
import { parseQtyInput } from "@/lib/stock/qtyInput";
import type { Order, StockDataMode } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

const R = TEXT.orders.receiveForm;
const O = TEXT.orders;
const REQUEST_TIMEOUT_MS = 10_000;

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "missing" }
  | { kind: "ready"; order: Order; dataMode: StockDataMode; requireRecorder: boolean };

type Gap = { code: string; name: string; unit: string; ordered: number; received: number };
type Saved = {
  balances: { code: string; name: string; unit: string; balance: number }[];
  short: Gap[];
  over: Gap[];
};

// ຟອມຮັບຂອງຕາມໃບສັ່ງ (/orders/[id]/receive): ກອກຈຳນວນຕາມທີ່ສັ່ງໃຫ້ແລ້ວ (ແກ້ໄດ້; ໃສ່ 0 = ບໍ່ໄດ້ຮັບລາຍການນີ້)
// → POST /api/orders/[id]/receive → ບັນທຶກ "ຮັບເຂົ້າ" + ປິດໃບເປັນ "ຮັບຂອງແລ້ວ" (ຮັບຄັ້ງດຽວ; server ກັນບັນທຶກຊ້ຳ)
// ຮັບໜ້ອຍ/ເກີນກວ່າທີ່ສັ່ງ → Sheet ຢືນຢັນກ່ອນ (ບໍ່ບລັອກ ຖ້າຢືນຢັນ)
export function OrderReceiveForm({ id }: { id: string }) {
  const online = useOnline();
  const alerts = useAlerts();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (res.status === 404 || res.status === 400) return setLoad({ kind: "missing" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as {
          order?: Order;
          dataMode?: StockDataMode;
          requireRecorder?: boolean;
        };
        if (!json.order) throw new Error("bad shape");
        setLoad({
          kind: "ready",
          order: json.order,
          dataMode: json.dataMode === "demo" ? "demo" : "real",
          requireRecorder: json.requireRecorder === true,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ kind: "error" });
      });
    return () => controller.abort();
  }, [id, attempt]);

  const retry = useCallback(() => {
    setLoad({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  if (load.kind === "loading") {
    return (
      <main aria-busy="true" className="flex flex-col gap-3 p-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </main>
    );
  }
  if (load.kind === "error") {
    return (
      <main className="p-4">
        <EmptyState
          eye="offline"
          title={TEXT.orders.loadError}
          description={online ? TEXT.rack.loadErrorDesc : TEXT.offline.strip}
          action={<Button onClick={retry}>{TEXT.common.retry}</Button>}
        />
      </main>
    );
  }
  if (load.kind === "missing") {
    return (
      <main className="p-4">
        <EmptyState
          eye="neutral"
          title={R.notFoundTitle}
          action={<LinkButton href="/orders">{R.backToOrders}</LinkButton>}
        />
      </main>
    );
  }
  if (load.order.status !== "ordered") {
    return (
      <main className="p-4">
        <EmptyState
          eye="neutral"
          title={R.notOpenTitle}
          description={R.notOpenDesc}
          action={<LinkButton href="/orders">{R.backToOrders}</LinkButton>}
        />
      </main>
    );
  }
  return (
    <ReceiveFields
      order={load.order}
      dataMode={load.dataMode}
      requireRecorder={load.requireRecorder}
      onSaved={alerts.refresh}
    />
  );
}

function ReceiveFields({
  order,
  dataMode,
  requireRecorder,
  onSaved,
}: {
  order: Order;
  dataMode: StockDataMode;
  requireRecorder: boolean;
  onSaved: () => void;
}) {
  const online = useOnline();
  const { recorder, setRecorder, remember } = useStoredRecorder();
  // ຈຳນວນເລີ່ມຕົ້ນ = ຈຳນວນທີ່ສັ່ງ (ກອກໃຫ້ແລ້ວ — ແກ້ໄດ້)
  const [qtys, setQtys] = useState<string[]>(() => order.items.map((i) => String(i.qty)));
  const [note, setNote] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [confirming, setConfirming] = useState(false);
  const savingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const reasonId = useId();

  const parsed = qtys.map((q) => parseQtyInput(q, { min: 0, max: ORDER_QTY_MAX }));
  const allZero = parsed.every((p) => "value" in p && p.value === 0);
  const noteTooLong = [...note].length > NOTE_MAX_LENGTH;
  const recorderTooLong = [...recorder.trim()].length > RECORDER_MAX_LENGTH;
  const recorderMissing = requireRecorder && recorder.trim() === "";

  // ລາຍການທີ່ຮັບຂາດ/ເກີນ (ຄິດຈາກຄ່າທີ່ກອກ — ໃຊ້ຕອນຂຶ້ນ Sheet ຢືນຢັນ)
  const gaps = order.items.flatMap((i, idx) => {
    const p = parsed[idx];
    if (!("value" in p)) return [];
    return p.value === i.qty
      ? []
      : [{ code: i.code, name: i.name, unit: i.unit, ordered: i.qty, received: p.value }];
  });
  const shortGaps = gaps.filter((g) => g.received < g.ordered);
  const overGaps = gaps.filter((g) => g.received > g.ordered);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingRef.current || !online) return;
    setAttempted(true);
    if (parsed.some((p) => "error" in p) || allZero || noteTooLong || recorderTooLong || recorderMissing) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    // ຮັບບໍ່ຄົບ/ເກີນ → ຖາມຢືນຢັນໃນແອັບກ່ອນ (ໃບຈະຖືກປິດ)
    if (shortGaps.length > 0 || overGaps.length > 0) {
      setConfirming(true);
      return;
    }
    void save();
  }

  async function save() {
    if (savingRef.current || !online) return;
    setConfirming(false);
    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/receive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: order.items.map((i, idx) => ({
            code: i.code,
            qty: (parsed[idx] as { value: number }).value,
          })),
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(recorder.trim() ? { recordedBy: recorder.trim() } : {}),
        }),
        signal: controller.signal,
      });
      const body = (await res.json().catch(() => ({}))) as {
        balances?: Saved["balances"];
        short?: Gap[];
        over?: Gap[];
        error?: string;
      };
      if (res.ok && body.balances) {
        remember();
        setSaved({ balances: body.balances, short: body.short ?? [], over: body.over ?? [] });
        onSaved();
      } else {
        setFormError(body.error ?? TEXT.api.serverError);
      }
    } catch (err) {
      setFormError(err instanceof DOMException && err.name === "AbortError" ? R.timeoutError : R.networkError);
    } finally {
      clearTimeout(timer);
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
        {dataMode === "demo" ? <DemoModeBanner /> : null}
        <div className="my-auto flex flex-col items-center gap-3 text-center">
          <Mascot eye="happy" size="lg" />
          <h2 className="text-[22px] leading-[1.4] font-bold">{R.saved}</h2>
          <ul role="status" className="w-full rounded-card border-2 border-border bg-card p-4 text-left">
            {saved.balances.map((b) => (
              <li key={b.code} className="leading-[1.4] wrap-break-word">
                {R.savedBalance(b.name, b.balance, b.unit)}
              </li>
            ))}
          </ul>
          <div className="w-full rounded-card border-2 border-border bg-card p-4 text-left">
            <p className="font-semibold">{R.closedNote}</p>
            {saved.short.length > 0 ? (
              <div className={`mt-2 rounded-button border-2 px-3 py-2 ${GROUP_CLASSES.warn}`}>
                <p className="font-semibold">{R.closedShort}</p>
                <ul className="leading-[1.4]">
                  {saved.short.map((g) => (
                    <li key={g.code} className="wrap-break-word">
                      {R.shortLine(g.name, g.ordered - g.received, g.unit, g.ordered, g.received)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {saved.over.length > 0 ? (
              <div className={`mt-2 rounded-button border-2 px-3 py-2 ${GROUP_CLASSES.info}`}>
                <p className="font-semibold">{R.closedOver}</p>
                <ul className="leading-[1.4]">
                  {saved.over.map((g) => (
                    <li key={g.code} className="wrap-break-word">
                      {R.overLine(g.name, g.received - g.ordered, g.unit, g.ordered, g.received)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          {dataMode === "demo" ? <SimulatedChip className="text-muted-fg" /> : null}
        </div>
        <LinkButton href="/orders" className="w-full">
          {R.backToOrders}
        </LinkButton>
        <LinkButton href="/stock" variant="secondary" className="w-full">
          {TEXT.stock.ui.form.backToList}
        </LinkButton>
      </main>
    );
  }

  return (
    <main className="p-4">
      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        aria-busy={saving || undefined}
        className="flex min-h-[calc(100dvh-10rem)] flex-col gap-4"
      >
        {dataMode === "demo" ? <DemoModeBanner /> : null}
        <p className="text-sm text-muted-fg">
          {O.createdAt} {formatDateTime(order.createdAt)} · {R.intro}
        </p>
        <p className={`rounded-card border-2 px-3 py-2 text-base font-semibold ${GROUP_CLASSES.info}`}>
          {O.internalNote}
        </p>

        <ul className="flex flex-col gap-4">
          {order.items.map((item, idx) => {
            const p = parsed[idx];
            const error =
              attempted || qtys[idx] !== String(item.qty)
                ? "error" in p
                  ? R.qtyInvalid
                  : attempted && allZero
                    ? R.allZero
                    : undefined
                : undefined;
            return (
              <li key={item.code} className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-3">
                <p className="leading-[1.4]">
                  <span className="block font-bold wrap-break-word">{item.name}</span>
                  <span className="sb-code text-sm text-muted-fg">{item.code}</span>
                </p>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <TextField
                      label={R.qtyLabel(item.name)}
                      hint={R.qtyHint(item.qty, item.unit)}
                      error={error}
                      value={qtys[idx]}
                      inputMode="decimal"
                      autoComplete="off"
                      onChange={(e) => {
                        const v = e.target.value;
                        setQtys((all) => all.map((q, i) => (i === idx ? v : q)));
                        setFormError(null);
                      }}
                      className="w-full"
                    />
                  </div>
                  <span className="mt-8 shrink-0 text-base font-semibold text-muted-fg">{item.unit}</span>
                </div>
              </li>
            );
          })}
        </ul>

        <TextField
          label={R.noteLabel}
          value={note}
          error={noteTooLong ? TEXT.stock.ui.form.noteTooLong : undefined}
          onChange={(e) => setNote(e.target.value)}
          autoComplete="off"
          className="w-full"
        />
        <TextField
          label={requireRecorder ? R.recorderLabel : R.recorderOptional}
          hint={TEXT.stock.ui.form.recorderHint}
          error={
            recorderTooLong
              ? TEXT.stock.ui.form.recorderTooLong
              : attempted && recorderMissing
                ? R.recorderEmpty
                : undefined
          }
          value={recorder}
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

        <Button
          type="submit"
          loading={saving}
          disabled={!online}
          aria-describedby={!online ? reasonId : undefined}
          className="mt-auto min-h-14 w-full"
        >
          {R.save}
        </Button>
        <LinkButton href="/orders" variant="secondary" className="w-full">
          {R.backToOrders}
        </LinkButton>
      </form>

      <Sheet open={confirming} onClose={() => setConfirming(false)} title={R.confirmTitle}>
        <div className="flex flex-col gap-3">
          {shortGaps.length > 0 ? (
            <div className={`rounded-button border-2 px-3 py-2 ${GROUP_CLASSES.warn}`}>
              <p className="font-bold">{R.shortTitle}</p>
              <p className="text-sm">{R.shortDesc}</p>
              <ul className="mt-1 leading-[1.4]">
                {shortGaps.map((g) => (
                  <li key={g.code} className="wrap-break-word">
                    {R.shortLine(g.name, g.ordered - g.received, g.unit, g.ordered, g.received)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {overGaps.length > 0 ? (
            <div className={`rounded-button border-2 px-3 py-2 ${GROUP_CLASSES.info}`}>
              <p className="font-bold">{R.overTitle}</p>
              <p className="text-sm">{R.overDesc}</p>
              <ul className="mt-1 leading-[1.4]">
                {overGaps.map((g) => (
                  <li key={g.code} className="wrap-break-word">
                    {R.overLine(g.name, g.received - g.ordered, g.unit, g.ordered, g.received)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <Button onClick={() => void save()} loading={saving} className="w-full">
            {R.confirmSave}
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)} disabled={saving} className="w-full">
            {R.confirmBack}
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
