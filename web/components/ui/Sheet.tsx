"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { TEXT } from "@/lib/text";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

// Sheet ລຸ່ມຈໍ ໃຊ້ <dialog> ແບບ modal: Esc ປິດ, focus ຖືກຂັງໃນ sheet, ພື້ນຫຼັງ inert
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // ກົດພື້ນຫຼັງ (ນອກເນື້ອໃນ) ເພື່ອປິດ
        if (e.target === ref.current) onClose();
      }}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 text-fg backdrop:bg-black/60"
    >
      <div className="mx-auto max-h-[90dvh] w-full max-w-120 overflow-y-auto rounded-t-card border-2 border-b-0 border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[22px] leading-[1.4] font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={buttonClass("secondary", "px-3")}
          >
            <X aria-hidden="true" className="size-5" />
            {TEXT.common.close}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
