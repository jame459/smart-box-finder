"use client";

import {
  Camera,
  CornerDownLeft,
  Lightbulb,
  MapPin,
  MapPinOff,
  Plus,
  ScanLine,
  SwitchCamera,
  VideoOff,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { Scanner, type ScannerError } from "@/components/Scanner";
import { SimulatedSlotNote } from "@/components/SimulatedSlotNote";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { boxIdErrorText } from "@/lib/api/boxes";
import { normalizeBoxId } from "@/lib/boxId";
import { useOnline } from "@/lib/hooks/useOnline";
import { GROUP_CLASSES, STATUS_META, type StatusGroup } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import type { Box, SlotStatus } from "@/lib/types";

type BoxLookup = {
  box: Box;
  slot: number | null;
  slotStatus: SlotStatus | null;
  slotSource: "sensorclouds" | "mock" | "not_installed" | null;
  // false = ອ່ານສະຖານະຊັ້ນວາງບໍ່ໄດ້ (ບໍ່ແມ່ນ "ກ່ອງບໍ່ຢູ່ຊັ້ນ"); ບໍ່ມີ field = ຖືວ່າອ່ານໄດ້
  slotReadable?: boolean;
};

type Result =
  | { kind: "none" }
  | { kind: "loading"; code: string }
  | { kind: "invalid"; message: string }
  | { kind: "found"; data: BoxLookup }
  | { kind: "unknown"; code: string }
  | { kind: "failed"; code: string };

const CAMERA_ERROR_TEXT: Record<ScannerError, string> = {
  insecure: TEXT.scan.cameraInsecure,
  unsupported: TEXT.scan.cameraUnsupported,
  denied: TEXT.scan.cameraDenied,
  none: TEXT.scan.cameraNone,
  failed: TEXT.scan.cameraFailed,
};

// ເມົ້າ/trackpad (ຄອມ, ແທັບເລັດຕໍ່ຄີບອດ) → ຄີບອດຈໍບໍ່ເດັ້ງ ຈຶ່ງ focus ຊ່ອງພິມໃຫ້ໄດ້ (ປືນຍິງພິມເຂົ້າຊ່ອງເລີຍ)
// ມືຖື (ນິ້ວມື) ບໍ່ focus ເອງ — ຄີບອດຈະເດັ້ງຂຶ້ນບັງກ້ອງໂດຍບໍ່ຈຳເປັນ
function hasFinePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
}

// ໜ້າສະແກນ: ກ້ອງ (ເປີດເມື່ອກົດ) + ຊ່ອງພິມສະແດງຕະຫຼອດ (ປືນຍິງ + Enter) + ຜົນຊອກ
export function ScanView() {
  const online = useOnline();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Result>({ kind: "none" });
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<ScannerError | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ຍົກເລີກ request ທີ່ຄ້າງເມື່ອອອກຈາກໜ້າ
  useEffect(() => () => abortRef.current?.abort(), []);

  // ເຂົ້າໜ້າ: ຄອມ/ປືນຍິງ → focus ຊ່ອງພິມທັນທີ; ມືຖື → ບໍ່ focus (ເບິ່ງຄຳອະທິບາຍ hasFinePointer)
  useEffect(() => {
    if (hasFinePointer()) inputRef.current?.focus();
  }, []);

  const lookup = useCallback(async (raw: string) => {
    const checked = normalizeBoxId(raw);
    if (!checked.ok) {
      // ລະຫັດຜິດຮູບແບບ → ບອກທັນທີ ບໍ່ສົ່ງ request
      abortRef.current?.abort();
      abortRef.current = null;
      setResult({ kind: "invalid", message: boxIdErrorText(checked.reason) });
      return;
    }
    const code = checked.code;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(() => controller.abort(), 10_000);
    setResult({ kind: "loading", code });
    try {
      const res = await fetch(`/api/boxes/${encodeURIComponent(code)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (abortRef.current !== controller) return;
      if (res.status === 404) return setResult({ kind: "unknown", code });
      if (!res.ok) return setResult({ kind: "failed", code });
      const data = (await res.json()) as BoxLookup;
      if (abortRef.current !== controller) return;
      setResult({ kind: "found", data });
    } catch {
      if (abortRef.current === controller) setResult({ kind: "failed", code });
    } finally {
      clearTimeout(timer);
    }
  }, []);

  // ເລື່ອນໃຫ້ເຫັນຜົນເມື່ອໄດ້ຜົນ — div ຜົນມີ scroll-margin ກັນ TopBar (sticky) ບັງ ແລະ safe-area ລຸ່ມ
  useEffect(() => {
    if (result.kind !== "none" && result.kind !== "loading") {
      resultRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [result]);

  const onDetect = useCallback(
    (text: string) => {
      setCameraOn(false); // ອ່ານໄດ້ແລ້ວ ປິດກ້ອງ
      setCameraReady(false);
      setInput(text.trim());
      void lookup(text);
    },
    [lookup],
  );
  const onError = useCallback((e: ScannerError) => {
    setCameraOn(false);
    setCameraReady(false);
    setCameraError(e);
  }, []);
  const onReady = useCallback(() => setCameraReady(true), []);

  function openCamera() {
    setCameraError(null);
    setCameraReady(false);
    setCameraOn(true);
  }
  function closeCamera() {
    setCameraOn(false);
    setCameraReady(false);
  }
  function scanAgain() {
    setResult({ kind: "none" });
    setInput("");
    openCamera();
    if (hasFinePointer()) inputRef.current?.focus();
  }

  // ຄົ້ນຫາຈາກຊ່ອງພິມ (Enter / ປຸ່ມ): ເລືອກຂໍ້ຄວາມທັງຊ່ອງໄວ້ ເພື່ອໃຫ້ການສະແກນຄັ້ງຕໍ່ໄປ (ປືນຍິງ)
  // ພິມທັບຄ່າເດີມ ບໍ່ຕໍ່ທ້າຍ (ແກ້ບັ໊ກ BOX-02BOX-03). ຖ້າຊ່ອງບໍ່ໄດ້ focus ຢູ່ ແລະ ເປັນມືຖື (ກົດປຸ່ມ)
  // ບໍ່ດຶງ focus ເພື່ອບໍ່ໃຫ້ຄີບອດເດັ້ງ; ແຕ່ເມື່ອແຕະຊ່ອງຄັ້ງຕໍ່ໄປ onFocus ຈະເລືອກທັງໝົດໃຫ້ເອງ
  function submitInput() {
    if (!online) return; // ອອບລາຍ: ປຸ່ມຖືກປິດ ແລະ Enter ກໍບໍ່ສົ່ງ request
    const el = inputRef.current;
    if (el && (document.activeElement === el || hasFinePointer())) {
      el.focus();
      el.select();
    }
    void lookup(input);
  }

  const showAgain = result.kind !== "none" && result.kind !== "loading";

  return (
    <main className="flex flex-col gap-4 p-4">
      {/* ກ້ອງ */}
      <section aria-label={TEXT.scan.cameraLabel} className="flex flex-col gap-2">
        <div className="relative h-60 overflow-hidden rounded-card border-2 border-border bg-muted">
          {cameraOn ? (
            <Scanner facing={facing} onDetect={onDetect} onError={onError} onReady={onReady} />
          ) : null}
          {cameraOn && cameraReady ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid place-items-center"
            >
              <div className="h-32 w-56 rounded-card border-4 border-accent" />
            </div>
          ) : null}
          {!cameraOn ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-muted-fg">
              <VideoOff aria-hidden="true" className="size-8" />
              <span>{TEXT.scan.cameraOff}</span>
            </div>
          ) : null}
          {cameraOn && !cameraReady ? (
            <p className="absolute inset-x-0 bottom-2 text-center text-sm font-semibold">
              {TEXT.scan.starting}
            </p>
          ) : null}
          {cameraOn && cameraReady ? (
            <p className="absolute inset-x-2 bottom-2 rounded-button bg-bg/80 px-2 text-center text-sm font-semibold text-fg">
              {TEXT.scan.aimHint}
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          {cameraOn ? (
            <Button variant="secondary" className="flex-1" onClick={closeCamera}>
              <VideoOff aria-hidden="true" className="size-5" />
              {TEXT.scan.closeCamera}
            </Button>
          ) : (
            <Button variant="secondary" className="flex-1" onClick={openCamera}>
              <Camera aria-hidden="true" className="size-5" />
              {TEXT.scan.openCamera}
            </Button>
          )}
          <Button
            variant="secondary"
            aria-label={TEXT.scan.switchCamera}
            disabled={!cameraOn}
            onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
          >
            <SwitchCamera aria-hidden="true" className="size-5" />
          </Button>
        </div>
        {cameraError ? <Banner tone="warn" urgent>{CAMERA_ERROR_TEXT[cameraError]}</Banner> : null}
      </section>

      {/* ຊ່ອງພິມ — ສະແດງຕະຫຼອດ */}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submitInput();
        }}
      >
        <label htmlFor="scan-code" className="text-base leading-[1.4] font-semibold">
          {TEXT.scan.inputLabel}
        </label>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            id="scan-code"
            name="code"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={(e) => {
              // ໄດ້ focus ແລ້ວເລືອກທັງໝົດ → ພິມ/ສະແກນຄັ້ງໃໝ່ແທນທີ່ຄ່າເກົ່າ (ໜ່ວງ 0 ms ກັນ browser ຍົກເລີກການເລືອກຕອນປ່ອຍເມົ້າ)
              const el = e.currentTarget;
              setTimeout(() => el.select(), 0);
            }}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-describedby={online ? "scan-code-hint" : "scan-code-hint scan-offline-reason"}
            aria-invalid={result.kind === "invalid" ? true : undefined}
            className={`sb-code h-12 min-w-0 flex-1 rounded-button border-2 bg-card px-4 text-base text-fg ${
              result.kind === "invalid" ? "border-destructive" : "border-border"
            }`}
          />
          <Button
            type="submit"
            loading={result.kind === "loading"}
            disabled={!online}
            aria-label={TEXT.scan.search}
            aria-describedby={!online ? "scan-offline-reason" : undefined}
          >
            <CornerDownLeft aria-hidden="true" className="size-5" />
          </Button>
        </div>
        <p id="scan-code-hint" className="text-sm text-muted-fg">
          {TEXT.scan.inputHint}
        </p>
        {!online ? (
          <div id="scan-offline-reason">
            <Banner tone="offline">{TEXT.offline.searchDisabled}</Banner>
          </div>
        ) : null}
        {result.kind === "invalid" ? (
          <p role="alert" className="text-sm font-semibold text-st-danger-fg">
            {result.message}
          </p>
        ) : null}
      </form>

      {/* ຜົນ */}
      <div
        ref={resultRef}
        aria-live="polite"
        className="flex scroll-mt-20 scroll-mb-[calc(1rem+env(safe-area-inset-bottom))] flex-col gap-3"
      >
        {result.kind === "loading" ? (
          <p className="text-muted-fg">{TEXT.scan.searching}</p>
        ) : null}

        {result.kind === "found" ? (
          <FoundResult data={result.data} onRetry={() => void lookup(result.data.box.code)} />
        ) : null}

        {result.kind === "unknown" ? (
          <>
            <EmptyState
              eye="neutral"
              title={TEXT.scan.unknownTitle}
              description={`${TEXT.scan.code} ${result.code} — ${TEXT.scan.unknownDesc}`}
            />
            <LinkButton href={`/register?code=${encodeURIComponent(result.code)}`}>
              <Plus aria-hidden="true" className="size-5" />
              {TEXT.scan.registerThis}
            </LinkButton>
          </>
        ) : null}

        {result.kind === "failed" ? (
          <Banner
            tone="warn"
            urgent
            action={
              <Button variant="secondary" onClick={() => void lookup(result.code)}>
                {TEXT.scan.retry}
              </Button>
            }
          >
            {TEXT.scan.lookupFailed}
          </Banner>
        ) : null}

        {showAgain ? (
          <Button variant="secondary" onClick={scanAgain}>
            <ScanLine aria-hidden="true" className="size-5" />
            {TEXT.scan.scanAgain}
          </Button>
        ) : null}
      </div>
    </main>
  );
}

// ກ່ອງລົງທະບຽນແລ້ວ: ຢູ່ຊ່ອງ X (ຫຼື ບໍ່ພົບໃນຊັ້ນວາງ / ອ່ານຊັ້ນວາງບໍ່ໄດ້) ຢ່າງຊື່ສັດ
// ສີກອບຕາມກຸ່ມສະຖານະ (token ດຽວກັບບັດຊ່ອງ) — ຜິດຊ່ອງ = ແດງ, ກ່ອງຫາຍ = ເຫຼືອງ, ຖືກຕ້ອງ = ຂຽວ
function FoundResult({ data, onRetry }: { data: BoxLookup; onRetry: () => void }) {
  const { box, slot, slotStatus, slotSource } = data;
  const unreadable = data.slotReadable === false;
  const group: StatusGroup =
    slot !== null && slotStatus ? STATUS_META[slotStatus].group : unreadable ? "neutral" : "empty";
  const dashed =
    slotSource === "mock" || (slotStatus !== null && STATUS_META[slotStatus].dashed) || unreadable;
  const Icon = slot !== null ? MapPin : MapPinOff;
  return (
    <>
      <div
        data-result-group={group}
        className={`flex items-center gap-3 rounded-card border-2 p-4 ${GROUP_CLASSES[group]} ${
          dashed ? "border-dashed" : ""
        }`}
      >
        <Icon aria-hidden="true" className="size-8 shrink-0" />
        <div className="flex min-w-0 flex-col gap-1">
          {slot !== null ? (
            <>
              <p className="text-[28px] leading-[1.2] font-bold">
                {TEXT.scan.atSlot} {slot}
              </p>
              {slotSource === "mock" ? <SimulatedSlotNote /> : null}
              <p className="wrap-break-word">{box.name}</p>
              <p className="sb-code text-sm">{box.code}</p>
              {slotStatus ? (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={slotStatus} label={TEXT.status[slotStatus]} />
                </div>
              ) : null}
            </>
          ) : (
            <>
              <p className="text-[22px] leading-[1.4] font-bold">
                {unreadable ? TEXT.scan.slotUnreadableTitle : TEXT.scan.notOnShelf}
              </p>
              <p className="wrap-break-word">{box.name}</p>
              <p className="sb-code text-sm">{box.code}</p>
            </>
          )}
        </div>
      </div>
      {unreadable ? (
        <Banner
          tone="warn"
          action={
            <Button variant="secondary" onClick={onRetry}>
              {TEXT.scan.retry}
            </Button>
          }
        >
          {TEXT.scan.slotUnreadable}
        </Banner>
      ) : slot === null ? (
        <Banner tone="info">{TEXT.scan.notOnShelfHelp}</Banner>
      ) : null}
      <div className="flex items-start gap-2 rounded-card border-2 border-st-info-border bg-st-info-bg p-3 text-st-info-fg">
        <Lightbulb aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <p className="font-semibold">{TEXT.scan.lightNotReady}</p>
      </div>
    </>
  );
}
