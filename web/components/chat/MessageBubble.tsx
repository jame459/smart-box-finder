import { Info } from "lucide-react";
import { ChatCardView } from "@/components/chat/cards/ChatCardView";
import { ModeBadge } from "@/components/chat/ModeBadge";
import { ToolProgress } from "@/components/chat/ToolProgress";
import { formatClock } from "@/lib/format";
import type { UiMessage } from "@/lib/chat/ui";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

const U = TEXT.chat.ui;

// ຟອງຂໍ້ຄວາມແບບ iMessage (R2): ຜູ້ໃຊ້ຂວາ ສີຟ້າ + ຫາງ; Agent ຊ້າຍ + ຮູບນ້ອຍ + ຫາງ
// ຂໍ້ຄວາມເປັນ React text (whitespace-pre-wrap) ບໍ່ແປງ HTML; ສະແດງ "ເວລາ" ເທົ່ານັ້ນ — ບໍ່ມີ "ອ່ານແລ້ວ" (ບໍ່ມີສະຖານະອ່ານຈິງ)
export function MessageBubble({ message }: { message: UiMessage }) {
  const time = message.at ? formatClock(message.at) : null;
  if (message.role === "user") {
    return (
      <li data-msg="user" className="relative flex flex-col items-end gap-0.5 pr-1.5">
        <p className="sb-bub sb-bub-out max-w-[80%] rounded-[20px] rounded-br-[6px] px-4 py-2 text-base leading-[1.7] whitespace-pre-wrap wrap-break-word shadow-sm">
          <span className="sr-only">{U.you}: </span>
          {message.text}
        </p>
        {time ? <span className="px-1 text-[0.6875rem] leading-[1.4] text-muted-fg">{time}</span> : null}
      </li>
    );
  }
  const streaming = message.status === "streaming";
  const thinking = streaming && message.text === "" && message.tool === null;
  return (
    <li data-msg="assistant" data-status={message.status} className="relative flex items-start gap-2">
      <div className="flex min-w-0 max-w-[92%] flex-1 flex-col items-start gap-2">
        <span className="sr-only">{TEXT.chat.agentName}: </span>
        {message.text !== "" ? (
          <p className="sb-bub sb-bub-in w-fit max-w-full rounded-[20px] rounded-bl-[6px] border border-sep bg-ai px-4 py-2 text-base leading-[1.7] whitespace-pre-wrap text-on-ai wrap-break-word shadow-sm">
            {message.text}
          </p>
        ) : null}
        {thinking ? (
          <div
            data-typing
            className="sb-bub sb-bub-in w-fit rounded-[20px] rounded-bl-[6px] border border-sep bg-ai shadow-sm"
          >
            <span aria-hidden="true" className="sb-typing">
              <i />
              <i />
              <i />
            </span>
            <span role="status" className="sr-only">
              {U.typing}
            </span>
          </div>
        ) : null}
        {streaming && !thinking ? <ToolProgress tool={message.tool} /> : null}
        {message.notice ? (
          <p
            className={`flex items-start gap-2 rounded-button border-2 px-3 py-2 text-sm leading-[1.4] font-semibold ${GROUP_CLASSES.info}`}
          >
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 wrap-break-word">{message.notice}</span>
          </p>
        ) : null}
        {message.cards.map((card, i) => (
          <ChatCardView key={i} card={card} cardId={`${message.id}.${i}`} />
        ))}
        {message.status === "error" ? (
          <p className={`rounded-button border-2 px-3 py-2 text-base font-semibold ${GROUP_CLASSES.danger}`}>
            {message.error ?? TEXT.chat.errors.server_error}
          </p>
        ) : null}
        {message.mode ? <ModeBadge mode={message.mode} provider={message.provider} /> : null}
        {time && !streaming ? <span className="px-1 text-[0.6875rem] leading-[1.4] text-muted-fg">{time}</span> : null}
      </div>
    </li>
  );
}
