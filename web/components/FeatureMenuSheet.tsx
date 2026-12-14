"use client";

import { MessageSquarePlus } from "lucide-react";
import { FeatureTiles } from "@/components/FeatureTiles";
import { buttonClass } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { TEXT } from "@/lib/text";

type FeatureMenuSheetProps = {
  open: boolean;
  onClose: () => void;
  currentPath: string | null;
  // ມີ = ສະແດງ "ເລີ່ມແຊັດໃໝ່" (ສະເພາະໃນໜ້າ `/`)
  onNewChat: (() => void) | null;
};

// Sheet ເມນູ ☰ (ແບບ A): ກະເບື້ອງຟີເຈີ + ສະຫຼັບທີມ + ເລີ່ມແຊັດໃໝ່ — ໃຊ້ Sheet ເດີມ (focus trap, Esc, ກັບ focus)
export function FeatureMenuSheet({ open, onClose, currentPath, onNewChat }: FeatureMenuSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={TEXT.menu.sheetTitle}>
      <div className="flex flex-col gap-3">
        <FeatureTiles currentPath={currentPath} onNavigate={onClose} />
        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle />
          {onNewChat ? (
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onClose();
              }}
              className={buttonClass("secondary", "px-3")}
            >
              <MessageSquarePlus aria-hidden="true" className="size-5" />
              {TEXT.chat.ui.newChat}
            </button>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}
