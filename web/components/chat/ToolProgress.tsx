import { Loader } from "lucide-react";
import type { ToolName } from "@/lib/chat/events";
import { TEXT } from "@/lib/text";

// "ກຳລັງກວດ <ສິ່ງ>..." (ສະເພາະໂໝດ ai) — ສະຫງວນຄວາມສູງ 1 ແຖວ ເພື່ອບໍ່ໃຫ້ layout ຂະຍັບ
export function ToolProgress({ tool }: { tool: ToolName | null }) {
  return (
    <p className="flex min-h-6 items-center gap-2 text-sm leading-[1.4] text-muted-fg" data-tool-progress={tool ?? ""}>
      {tool ? (
        <>
          <Loader aria-hidden="true" className="size-4 animate-spin" />
          <span>{TEXT.chat.ui.checking(TEXT.chat.ui.tool[tool])}</span>
        </>
      ) : null}
    </p>
  );
}
