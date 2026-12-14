import { ListChecks, Sparkles } from "lucide-react";
import type { ChatMode, ChatProviderName } from "@/lib/chat/events";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

// ປ້າຍໂໝດຂອງຄຳຕອບ (ກົດ 0.5): ຂໍ້ຄວາມ + icon ສະເໝີ — ໂໝດກົດຫ້າມຂຽນວ່າ "AI ຕອບ"
export function ModeBadge({
  mode,
  provider,
  className = "",
}: {
  mode: ChatMode;
  provider?: ChatProviderName;
  className?: string;
}) {
  const isAi = mode === "ai";
  const Icon = isAi ? Sparkles : ListChecks;
  const providerName =
    provider && provider in TEXT.chat.providerName
      ? TEXT.chat.providerName[provider as keyof typeof TEXT.chat.providerName]
      : "AI";
  const label = isAi ? TEXT.chat.replyBadge.ai(providerName) : TEXT.chat.replyBadge.rules;
  return (
    <span
      data-mode-badge={mode}
      className={`inline-flex max-w-full items-start gap-1.5 rounded-button border-2 px-2 py-1 text-sm leading-[1.4] font-semibold ${
        isAi ? GROUP_CLASSES.info : GROUP_CLASSES.neutral
      } ${className}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 wrap-break-word">{label}</span>
    </span>
  );
}
