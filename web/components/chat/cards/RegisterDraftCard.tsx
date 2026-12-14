import { CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import { LinkButton } from "@/components/ui/LinkButton";
import type { ChatCard } from "@/lib/chat/events";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

type DraftCard = Extract<ChatCard, { kind: "register_draft" }>;
const C = TEXT.chat.ui.card;

const STATUS = {
  new: { group: "ok", icon: CircleCheck, text: C.statusNew },
  exists: { group: "warn", icon: TriangleAlert, text: C.statusExists },
  invalid: { group: "danger", icon: OctagonAlert, text: C.statusInvalid },
} as const;

// ຮ່າງລົງທະບຽນກ່ອງ — ຍັງບໍ່ບັນທຶກ; ກົດ "ເປີດຟອມ" ເພື່ອກວດ + ບັນທຶກເອງ (ບໍ່ມີ tool ຂຽນຂໍ້ມູນ)
export function RegisterDraftCard({ card }: { card: DraftCard }) {
  const s = STATUS[card.status];
  const Icon = s.icon;
  const href =
    card.status === "exists"
      ? `/boxes/${encodeURIComponent(card.code)}`
      : `/register?code=${encodeURIComponent(card.code)}${card.name ? `&name=${encodeURIComponent(card.name)}` : ""}`;
  return (
    <section
      data-card="register_draft"
      aria-label={C.draftTitle}
      className="flex flex-col gap-2 rounded-card border-2 border-dashed border-border bg-card p-3"
    >
      <h3 className="text-base leading-[1.4] font-bold">{C.draftTitle}</h3>
      <dl className="flex flex-col gap-1 leading-[1.4]">
        <div className="flex gap-2">
          <dt className="text-muted-fg">{C.code}</dt>
          <dd className="sb-code min-w-0 font-semibold wrap-break-word">{card.code}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-fg">{C.name}</dt>
          <dd className="min-w-0 font-semibold wrap-break-word">{card.name ?? C.noName}</dd>
        </div>
      </dl>
      <p
        className={`flex items-start gap-2 rounded-button border-2 px-3 py-2 text-base leading-[1.4] font-semibold ${GROUP_CLASSES[s.group]}`}
      >
        <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        {s.text}
      </p>
      <p className="text-sm text-muted-fg">{C.draftNote}</p>
      <LinkButton href={card.status === "invalid" ? "/register" : href} className="w-full">
        {card.status === "exists" ? C.openBox : C.openForm}
      </LinkButton>
    </section>
  );
}
