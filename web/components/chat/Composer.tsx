"use client";

import { ArrowUp, ScanLine, Square } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MAX_CONTENT_CHARS } from "@/lib/chat/schema";
import { TEXT } from "@/lib/text";

const U = TEXT.chat.ui;

type ComposerProps = {
  onSend: (text: string) => void;
  onStop?: () => void;
  // ກຳລັງຕອບ — ສະແດງປຸ່ມ "ຢຸດ" ແທນ "ສົ່ງ"
  busy?: boolean;
  // ມີຄ່າ = ສົ່ງບໍ່ໄດ້ (ອອບລາຍ ຯລຯ) — ສະແດງເຫດຜົນ + ຂໍ້ຄວາມທີ່ພິມຍັງຢູ່
  disabledReason?: string | null;
  // ມີ = ສະແດງປຸ່ມສະແກນ
  onScan?: () => void;
  // ຄ່າໃສ່ໃນຊ່ອງ (ເຊັ່ນ ຂໍ້ຄວາມທີ່ສົ່ງບໍ່ໄດ້ ແລະ ຕ້ອງການຄືນ)
  initialValue?: string;
  autoFocus?: boolean;
};

// ຊ່ອງພິມ: textarea 16px ≥ 48px ≤ 4 ແຖວ; Enter ສົ່ງເທິງຄອມ (ເມົາສ໌ລະອຽດ) — ມືຖື Enter = ຂຶ້ນແຖວໃໝ່
export function Composer({
  onSend,
  onStop,
  busy = false,
  disabledReason = null,
  onScan,
  initialValue = "",
  autoFocus = false,
}: ComposerProps) {
  const [value, setValue] = useState(initialValue);
  const ref = useRef<HTMLTextAreaElement>(null);
  const reasonId = useId();
  const blocked = disabledReason !== null;

  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    // ≤ 4 ແຖວ (line-height 1.4 × 16px ≈ 22px + padding)
    const max = 22.4 * 4 + 24;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
  }, []);
  useEffect(fit, [value, fit]);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  function submit() {
    const text = value.trim();
    if (text === "" || blocked || busy) return;
    onSend(text);
    setValue("");
    // ຄືນ focus ໃຫ້ຊ່ອງພິມ (ພິມຕໍ່ໄດ້ທັນທີ)
    ref.current?.focus();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="@container relative flex flex-col gap-2"
    >
      {blocked ? (
        <p id={reasonId} role="status" className="text-sm leading-[1.4] font-semibold text-muted-fg">
          {disabledReason}
        </p>
      ) : null}
      {/* R2: ແຖວ composer ແບບ iMessage — ປຸ່ມສະແກນກົມ + pill ຊ່ອງພິມ ມີປຸ່ມສົ່ງກົມຢູ່ໃນ; ຟອນໃຫຍ່ → ຫໍ່ແຖວ */}
      <div className="flex flex-wrap items-end gap-2">
        {onScan ? (
          <button
            type="button"
            onClick={onScan}
            aria-label={U.scanLabel}
            title={U.scan}
            className="sb-press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-link"
          >
            <ScanLine aria-hidden="true" className="size-6" />
          </button>
        ) : null}
        <div className="flex min-w-0 flex-1 basis-40 items-end gap-1 rounded-[24px] border border-border bg-card py-1 pr-1 pl-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{U.composerLabel}</span>
            <textarea
              ref={ref}
              rows={1}
              value={value}
              maxLength={MAX_CONTENT_CHARS}
              placeholder={U.composerPlaceholder}
              aria-describedby={blocked ? reasonId : undefined}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                // ສົ່ງດ້ວຍ Enter ສະເພາະອຸປະກອນທີ່ມີເມົາສ໌/ຄີບອດ (pointer: fine)
                if (window.matchMedia("(pointer: fine)").matches) {
                  e.preventDefault();
                  submit();
                }
              }}
              className="sb-bare-focus block min-h-11 w-full resize-none bg-transparent py-2.5 text-base leading-[1.4] text-fg outline-none placeholder:text-muted-fg"
            />
          </label>
          {busy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={U.stop}
              title={U.stop}
              className="sb-press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-fg"
            >
              <Square aria-hidden="true" className="size-5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={blocked || value.trim() === ""}
              aria-label={U.send}
              title={U.send}
              aria-describedby={blocked ? reasonId : undefined}
              className="sb-press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-fg"
            >
              <ArrowUp aria-hidden="true" className="size-6" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
