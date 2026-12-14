import type { Metadata } from "next";
import { ChatView } from "@/components/chat/ChatView";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.chat.agentName };

// ໜ້າຫຼັກ (`/`) = Chat (ຊື່ Agent ຢູ່ lib/text.ts) (C6) — ຊັ້ນວາງຍ້າຍໄປ `/shelf`; ການນຳທາງຢູ່ໃນເມນູ ☰ ມຸມຂວາເທິງ
export default function HomePage() {
  return <ChatView />;
}
