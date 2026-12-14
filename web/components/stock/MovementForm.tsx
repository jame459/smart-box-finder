"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Camera,
  Save,
  ScanLine,
  Scale,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { Mascot } from "@/components/Mascot";
import { Scanner, type ScannerError } from "@/components/Scanner";
import { SimulatedChip } from "@/components/SimulatedChip";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";
import { boxIdErrorText } from "@/lib/api/boxes";
import { normalizeBoxId, sameBoxId } from "@/lib/boxId";
import { useOnline } from "@/lib/hooks/useOnline";
import { roundQty } from "@/lib/stock/balance";
import { NOTE_MAX_LENGTH, QTY_MAX, RECORDER_MAX_LENGTH } from "@/lib/stock/limits";
import type { StockDataMode, StockItem } from "@/lib/stock/types";
import { TEXT } from "@/lib/text";

export type MovementKindChoice = "in" | "out" | "adjust";

const T = TEXT.stock.ui;
const F = T.form;
const REQUEST_TIMEOUT_MS = 10_000;
const BALANCE_DELAY_MS = 300;
const RECORDER_KEY = "sbf.stock.recorder";

const KIND_META: Record<MovementKindChoice, { icon: LucideIcon }> = {
  in: { icon: ArrowDownToLine },
  out: { icon: ArrowUpFromLine },
  adjust: { icon: Scale },
};
const KINDS: MovementKindChoice[] = ["in", "out", "adjust"];

const CAMERA_ERROR_TEXT: Record<ScannerError, string> = {
  insecure: TEXT.scan.cameraInsecure,
  unsupported: TEXT.scan.cameraUnsupported,
  denied: TEXT.scan.cameraDenied,
  none: TEXT.scan.cameraNone,
  failed: TEXT.scan.cameraFailed,
};

type Errors = {
  code?: string;
  qty?: string;
  note?: string;
  recorder?: string;
  form?: string;
};

// ຂໍ້ມູນຄົງເຫຼືອຂອງລະຫັດທີ່ກຳລັງພິມ — ເກັບຄູ່ກັບລະຫັດ ເພື່ອບໍ່ໃຊ້ຜິດລາຍການເມື່ອລະຫັດປ່ຽນ
type Balance =
  | { code: string; state: "ok"; item: StockItem }
  | { code: string; state: "unknown" }
  | { code: string; state: "failed" };

type Saved = {
  code: string;
  name: string;
  kind: MovementKindChoice;
  qty: number;
  unit: string;
  balance: number;
  replay: boolean;
};

// ເລກລາວ ໐–໙ → 0–9, ຊ່ອງວ່າງອອກ, ຈຸດ/ຈຸນລະພາກ
function normalizeQtyText(raw: string): string {
  return raw
    .replace(/[໐-໙]/g, (d) => String(d.charCodeAt(0) - 0x0ed0))
    .replace(/\s+/g, "")
    .replace(",", ".");
}

// ກວດຈຳນວນ — ຄືນ { value } ຫຼື { error }
function parseQty(raw: string, kind: MovementKindChoice): { value: number } | { error: string } {
  const text = normalizeQtyText(raw);
  if (text === "") return { error: F.qtyEmpty };
  if (!/^\d+(\.\d{1,3})?$/.test(text)) return { error: F.qtyInvalid };
  const value = roundQty(Number(text));
  if (value > QTY_MAX) return { error: F.qtyTooBig };
  if (kind !== "adjust" && value <= 0) return { error: F.qtyPositive };
  return { value };
}

function validateCode(code: string): string | undefined {
  const checked = normalizeBoxId(code);
  return checked.ok ? undefined : boxIdErrorText(checked.reason);
}

// Idempotency-Key (8–128 ຕົວ): ໃຊ້ getRandomValues ເພາະ crypto.randomUUID ໃຊ້ບໍ່ໄດ້ເທິງ http (ບໍ່ແມ່ນ secure context)
function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `form-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

const subscribeNever = () => () => {};

function readStoredRecorder(): string {
  try {
    return (window.localStorage.getItem(RECORDER_KEY) ?? "").slice(0, RECORDER_MAX_LENGTH);
  } catch {
    return ""; // ບໍ່ມີ localStorage (ໂໝດສ່ວນຕົວ) — ພິມເອງ
  }
}

type Props = {
  initialCode: string;
  initialKind: MovementKindChoice;
  dataMode: StockDataMode;
  // STOCK_REQUIRE_RECORDER=true → ຊື່ຜູ້ບັນທຶກບັງຄັບ
  requireRecorder: boolean;
};

// ຟອມບັນທຶກຮັບ/ເບີກ/ປັບຍອດ (ບໍ່ຜ່ານ chat): ກວດທັນທີ, ກົດຊ້ຳບໍ່ໄດ້, ຜິດພາດບໍ່ລ້າງຂໍ້ມູນທີ່ພິມ
export function MovementForm({ initialCode, initialKind, dataMode, requireRecorder }: Props) {
  const online = useOnline();
  const [code, setCode] = useState(initialCode);
  const [kind, setKind] = useState<MovementKindChoice>(initialKind);
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  // ຊື່ຜູ້ບັນທຶກ: ຄ່າທີ່ເຄື່ອງຈື່ໄວ້ (localStorage — ຝັ່ງ server ເປັນ "") ຈົນກວ່າຜູ້ໃຊ້ຈະພິມເອງ
  const storedRecorder = useSyncExternalStore(subscribeNever, readStoredRecorder, () => "");
  const [recorderEdit, setRecorderEdit] = useState<string | null>(null);
  const recorder = recorderEdit ?? storedRecorder;
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState({ code: initialCode.length > 0, qty: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [boxes, setBoxes] = useState<StockItem[] | "failed" | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [cameraError, setCameraError] = useState<ScannerError | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const savingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  // Idempotency-Key ຄົງເດີມຕາບໃດທີ່ຂໍ້ມູນທີ່ສົ່ງຄືເກົ່າ (ລອງໃໝ່ຫຼັງເນັດຫຼຸດ → ບໍ່ບັນທຶກຊ້ຳ)
  const keyRef = useRef<{ key: string; sig: string } | null>(null);

  // ລາຍການກ່ອງສຳລັບ "ເລືອກຈາກລາຍການ" (ອ່ານຄັ້ງດຽວ)
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stock", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { items?: StockItem[] };
        if (!Array.isArray(json.items)) throw new Error("bad shape");
        setBoxes(json.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setBoxes("failed");
      });
    return () => controller.abort();
  }, []);

  // ຄົງເຫຼືອຂອງລະຫັດທີ່ພິມ (ລໍ 300 ms ຫຼັງຢຸດພິມ) — ບອກໜ່ວຍ + ເຕືອນເບີກເກີນ
  const checkedCode = normalizeBoxId(code);
  const validCode = checkedCode.ok ? checkedCode.code : null;
  useEffect(() => {
    if (validCode === null) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/stock?code=${encodeURIComponent(validCode)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (res) => {
          if (res.status === 404) return setBalance({ code: validCode, state: "unknown" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = (await res.json()) as { items?: StockItem[] };
          const item = json.items?.[0];
          if (!item) throw new Error("bad shape");
          setBalance({ code: validCode, state: "ok", item });
        })
        .catch(() => {
          if (!controller.signal.aborted) setBalance({ code: validCode, state: "failed" });
        });
    }, BALANCE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [validCode]);

  useEffect(() => {
    if (focusNonce > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [focusNonce]);

  // ຜົນຄົງເຫຼືອທີ່ໃຊ້ໄດ້ (ກົງກັບລະຫັດທີ່ພິມຢູ່ປັດຈຸບັນເທົ່ານັ້ນ — ບໍ່ສົນຕົວພິມ)
  const info =
    balance !== null && validCode !== null && sameBoxId(balance.code, validCode) ? balance : null;
  const item = info?.state === "ok" ? info.item : null;
  const unit = item?.unit ?? "";

  const parsedQty = parseQty(qty, kind);
  const codeError =
    errors.code ??
    (info?.state === "unknown" ? TEXT.stock.api.unknownBox : undefined) ??
    (code.length > 0
      ? touched.code
        ? validateCode(code)
        : undefined
      : submitAttempted
        ? validateCode(code)
        : undefined);
  const qtyError =
    errors.qty ?? (touched.qty || submitAttempted ? ("error" in parsedQty ? parsedQty.error : undefined) : undefined);
  const noteError = errors.note ?? ([...note].length > NOTE_MAX_LENGTH ? F.noteTooLong : undefined);
  const recorderError =
    errors.recorder ??
    ([...recorder.trim()].length > RECORDER_MAX_LENGTH
      ? F.recorderTooLong
      : submitAttempted && requireRecorder && recorder.trim() === ""
        ? F.recorderEmpty
        : undefined);
  // ເບີກເກີນຄົງເຫຼືອ → ເຕືອນ (server ຕັດສິນສຸດທ້າຍ — ບໍ່ບລັອກຢູ່ client ເພາະຍອດອາດເກົ່າ)
  const overdraw =
    kind === "out" && item !== null && "value" in parsedQty && parsedQty.value > item.quantity
      ? F.overdraw(item.quantity, item.unit)
      : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingRef.current) return; // ກັນກົດຊ້ຳ
    if (!online) return; // ອອບລາຍ: ປຸ່ມຖືກປິດຢູ່ແລ້ວ (ກັນກົດ Enter ໃນຊ່ອງ)
    setSubmitAttempted(true);
    setTouched({ code: true, qty: true });
    const clientErrors: Errors = {
      code: validateCode(code),
      qty: "error" in parsedQty ? parsedQty.error : undefined,
      note: [...note].length > NOTE_MAX_LENGTH ? F.noteTooLong : undefined,
      recorder:
        [...recorder.trim()].length > RECORDER_MAX_LENGTH
          ? F.recorderTooLong
          : requireRecorder && recorder.trim() === ""
            ? F.recorderEmpty
            : undefined,
    };
    if (Object.values(clientErrors).some(Boolean) || !checkedCode.ok || "error" in parsedQty) {
      // errors ຈາກ server ຖືກແທນດ້ວຍການກວດຝັ່ງ client (ສະແດງຜ່ານ codeError/qtyError ຂ້າງເທິງ)
      setErrors({});
      setFocusNonce((n) => n + 1);
      return;
    }
    const payload = {
      code: checkedCode.code,
      kind,
      qty: parsedQty.value,
      via: "form" as const,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(recorder.trim() ? { recordedBy: recorder.trim() } : {}),
    };
    const sig = JSON.stringify(payload);
    if (!keyRef.current || keyRef.current.sig !== sig) {
      keyRef.current = { key: newIdempotencyKey(), sig };
    }
    savingRef.current = true;
    setSaving(true);
    setErrors({});
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/stock/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": keyRef.current.key },
        body: sig,
        signal: controller.signal,
      });
      const body = (await res.json().catch(() => ({}))) as {
        movement?: { code: string; kind: MovementKindChoice; qty: number; unit: string };
        balance?: number;
        replay?: boolean;
        error?: string;
        field?: string;
        available?: number;
      };
      if ((res.status === 201 || res.status === 200) && body.movement) {
        try {
          if (recorder.trim()) window.localStorage.setItem(RECORDER_KEY, recorder.trim());
        } catch {
          // ບໍ່ເປັນຫຍັງ ຖ້າຈື່ຊື່ບໍ່ໄດ້
        }
        // ຄົງເຫຼືອຫຼັງບັນທຶກ: 201 server ສົ່ງ balance ມາ; 200 (key ຊ້ຳ) ອ່ານຍອດປັດຈຸບັນຈາກ server
        let finalBalance = body.balance;
        if (finalBalance === undefined) {
          const again = await fetch(`/api/stock?code=${encodeURIComponent(body.movement.code)}`, {
            cache: "no-store",
          })
            .then((r) => (r.ok ? (r.json() as Promise<{ items?: StockItem[] }>) : null))
            .catch(() => null);
          finalBalance = again?.items?.[0]?.quantity ?? 0;
        }
        setSaved({
          code: body.movement.code,
          name: item?.name ?? body.movement.code,
          kind: body.movement.kind,
          qty: body.movement.qty,
          unit: body.movement.unit,
          balance: finalBalance,
          replay: res.status === 200,
        });
        keyRef.current = null;
      } else if (res.status === 409 || res.status === 404 || res.status === 400) {
        // 409 ຄົງເຫຼືອບໍ່ພໍ ("ຄົງເຫຼືອບໍ່ພໍ (ມີ X)") — ຂໍ້ມູນທີ່ພິມບໍ່ຫາຍ
        const message = body.error ?? TEXT.api.serverError;
        if (body.field === "code") setErrors({ code: message });
        else if (body.field === "qty") setErrors({ qty: message });
        else if (body.field === "note") setErrors({ note: message });
        else if (body.field === "recordedBy") setErrors({ recorder: message });
        else setErrors({ form: message });
        if (res.status === 409 && typeof body.available === "number") {
          // ອັບເດດຍອດທີ່ສະແດງໃຫ້ກົງກັບ server
          setBalance((b) =>
            b?.state === "ok" ? { ...b, item: { ...b.item, quantity: body.available as number } } : b,
          );
        }
        setFocusNonce((n) => n + 1);
      } else {
        setErrors({ form: body.error ?? TEXT.api.serverError });
      }
    } catch (err) {
      const timeout = err instanceof DOMException && err.name === "AbortError";
      setErrors({ form: timeout ? F.timeoutError : F.networkError });
    } finally {
      clearTimeout(timer);
      savingRef.current = false;
      setSaving(false);
    }
  }

  function resetForNext() {
    setSaved(null);
    setCode("");
    setQty("");
    setNote("");
    setErrors({});
    setTouched({ code: false, qty: false });
    setSubmitAttempted(false);
    setBalance(null);
    keyRef.current = null;
  }

  if (saved) {
    return (
      <main className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 p-4">
        {dataMode === "demo" ? <DemoModeBanner /> : null}
        <div className="my-auto flex flex-col items-center gap-3 text-center">
          <Mascot eye="happy" size="lg" />
          <h2 className="text-[22px] leading-[1.4] font-bold">{F.saved}</h2>
          <div
            role="status"
            className="w-full rounded-card border-2 border-border bg-card p-4 text-left"
          >
            <p className="sb-code text-muted-fg">{saved.code}</p>
            <p className="wrap-break-word">{saved.name}</p>
            <p className="mt-2 text-base font-semibold">
              {T.kind[saved.kind]} {saved.qty} {saved.unit}
            </p>
            <p className="mt-1 text-[28px] leading-[1.2] font-bold">
              {F.savedBalance(saved.balance, saved.unit)}
            </p>
            {saved.replay ? <p className="mt-2 text-sm text-muted-fg">{F.savedReplay}</p> : null}
            {dataMode === "demo" ? <SimulatedChip className="mt-2 text-muted-fg" /> : null}
          </div>
          <LinkButton
            href={`/stock/${encodeURIComponent(saved.code)}`}
            variant="secondary"
            className="w-full"
          >
            {F.viewItem}
          </LinkButton>
          <LinkButton href="/stock" variant="secondary" className="w-full">
            {F.backToList}
          </LinkButton>
        </div>
        <Button onClick={resetForNext} className="w-full">
          {F.again}
        </Button>
      </main>
    );
  }

  const selectValue =
    Array.isArray(boxes) && validCode !== null
      ? (boxes.find((b) => sameBoxId(b.code, validCode))?.code ?? "")
      : "";

  return (
    <main className="p-4">
      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        aria-busy={saving || undefined}
        className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4"
      >
        {dataMode === "demo" ? <DemoModeBanner /> : null}

        {/* ປະເພດ: segmented 3 ອັນ ≥ 48 px (radio ແທ້ — ໃຊ້ຄີບອດ/screen reader ໄດ້) */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base leading-[1.4] font-semibold">{F.kindLabel}</legend>
          <div className="sb-seg flex w-full">
            {KINDS.map((k) => {
              const Icon = KIND_META[k].icon;
              return (
                <label key={k} className="relative flex min-w-0 flex-1">
                  <input
                    type="radio"
                    name="kind"
                    value={k}
                    checked={kind === k}
                    onChange={() => {
                      setKind(k);
                      setErrors((s) => ({ ...s, qty: undefined, form: undefined }));
                    }}
                    className="peer sr-only"
                  />
                  <span className="sb-press flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-lg px-1 text-center text-base leading-[1.3] font-semibold text-fg peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                    <Icon aria-hidden="true" className="size-5" />
                    {T.kind[k]}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* ລະຫັດກ່ອງ: ພິມ / ສະແກນ / ເລືອກຈາກລາຍການ */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              label={F.codeLabel}
              hint={F.codeHint}
              error={codeError}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setErrors((s) => ({ ...s, code: undefined, form: undefined }));
              }}
              onBlur={() => setTouched((t) => ({ ...t, code: true }))}
              className="sb-code w-full"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              required
            />
          </div>
          <button
            type="button"
            aria-label={F.scan}
            onClick={() => {
              setCameraError(null);
              setScanOpen(true);
            }}
            className="sb-press mt-8 inline-flex size-12 shrink-0 items-center justify-center rounded-button border-2 border-border bg-card text-fg"
          >
            <ScanLine aria-hidden="true" className="size-6" />
          </button>
        </div>

        {boxes === "failed" ? (
          <p className="text-sm text-muted-fg">{F.boxesLoadError}</p>
        ) : Array.isArray(boxes) && boxes.length > 0 ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="stock-pick" className="text-base leading-[1.4] font-semibold">
              {F.pickLabel}
            </label>
            <select
              id="stock-pick"
              value={selectValue}
              onChange={(e) => {
                const picked = e.target.value;
                setCode(picked);
                setTouched((t) => ({ ...t, code: picked !== "" }));
                setErrors((s) => ({ ...s, code: undefined, form: undefined }));
              }}
              className="h-12 w-full rounded-button border-2 border-border bg-card px-4 text-base text-fg"
            >
              <option value="">{F.pickPlaceholder}</option>
              {boxes.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {/* ຊື່ + ຄົງເຫຼືອປັດຈຸບັນ (ຢືນຢັນວ່າເລືອກຖືກກ່ອງ) */}
        <div aria-live="polite" className="min-h-6 text-base">
          {item ? (
            <p>
              <span className="font-semibold wrap-break-word">{item.name}</span>
              <span className="text-muted-fg"> · {F.currentBalance(item.quantity, item.unit)}</span>
            </p>
          ) : validCode !== null && info === null ? (
            <p className="text-sm text-muted-fg">{F.balanceLoading}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-2">
          <TextField
            label={F.qtyLabel[kind]}
            hint={F.qtyHint[kind]}
            error={qtyError}
            value={qty}
            onChange={(e) => {
              setQty(e.target.value);
              setErrors((s) => ({ ...s, qty: undefined, form: undefined }));
            }}
            onBlur={() => setTouched((t) => ({ ...t, qty: true }))}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            className="w-full"
            required
          />
          <TextField
            label={F.unitLabel}
            value={unit}
            readOnly
            tabIndex={-1}
            className="w-full bg-muted"
          />
        </div>
        {overdraw && !qtyError ? (
          <p role="status" className="-mt-2 text-sm font-semibold text-st-warn-fg">
            {overdraw}
          </p>
        ) : null}

        <TextField
          label={F.noteLabel}
          error={noteError}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setErrors((s) => ({ ...s, note: undefined, form: undefined }));
          }}
          autoComplete="off"
        />

        <TextField
          label={requireRecorder ? F.recorderLabel : F.recorderOptional}
          hint={F.recorderHint}
          error={recorderError}
          value={recorder}
          onChange={(e) => {
            setRecorderEdit(e.target.value);
            setErrors((s) => ({ ...s, recorder: undefined, form: undefined }));
          }}
          autoComplete="name"
          required={requireRecorder}
        />

        {errors.form ? (
          <Banner tone="warn" urgent>
            {errors.form}
          </Banner>
        ) : null}

        {/* ອອບລາຍ: ປິດປຸ່ມບັນທຶກ + ບອກເຫດຜົນ (ຂໍ້ມູນທີ່ພິມບໍ່ຫາຍ) */}
        {!online ? (
          <div id="stock-offline-reason">
            <Banner tone="offline">{TEXT.offline.saveDisabled}</Banner>
          </div>
        ) : null}

        <Button
          type="submit"
          loading={saving}
          disabled={!online}
          aria-describedby={!online ? "stock-offline-reason" : undefined}
          className="mt-auto w-full"
        >
          {saving ? (
            TEXT.common.saving
          ) : (
            <>
              <Save aria-hidden="true" className="size-5" />
              {F.save}
            </>
          )}
        </Button>
      </form>

      <Sheet open={scanOpen} onClose={() => setScanOpen(false)} title={F.scanTitle}>
        <div className="flex flex-col gap-3">
          <div className="relative h-60 overflow-hidden rounded-card border-2 border-border bg-muted">
            {scanOpen ? (
              <Scanner
                facing="environment"
                onDetect={(text) => {
                  setScanOpen(false);
                  setCode(text.trim());
                  setTouched((t) => ({ ...t, code: true }));
                  setErrors((s) => ({ ...s, code: undefined, form: undefined }));
                }}
                onError={(e) => setCameraError(e)}
                onReady={() => setCameraError(null)}
              />
            ) : null}
            {!scanOpen || cameraError ? (
              <div className="absolute inset-0 grid place-items-center text-muted-fg">
                <Camera aria-hidden="true" className="size-8" />
              </div>
            ) : null}
          </div>
          <p className="text-center text-sm font-semibold">{TEXT.scan.aimHint}</p>
          {cameraError ? (
            <Banner tone="warn" urgent>
              {CAMERA_ERROR_TEXT[cameraError]}
            </Banner>
          ) : null}
        </div>
      </Sheet>
    </main>
  );
}
