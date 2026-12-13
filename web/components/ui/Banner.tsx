import {
  CircleCheck,
  Info,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { GROUP_CLASSES, type StatusGroup } from "@/lib/statusMeta";

type Tone = "info" | "warn" | "offline" | "ok";

const TONES: Record<Tone, { group: StatusGroup; icon: LucideIcon }> = {
  info: { group: "info", icon: Info },
  warn: { group: "warn", icon: TriangleAlert },
  offline: { group: "neutral", icon: WifiOff },
  ok: { group: "ok", icon: CircleCheck },
};

type BannerProps = {
  tone: Tone;
  children: ReactNode; // ຂໍ້ຄວາມ (ບັງຄັບ — ບໍ່ໃຊ້ສີ/icon ຢ່າງດຽວ)
  action?: ReactNode; // ປຸ່ມ ເຊັ່ນ "ລອງໃໝ່"
  urgent?: boolean; // true = ຂໍ້ຜິດພາດທີ່ຕ້ອງແຈ້ງທັນທີ (role="alert"); ປົກກະຕິ role="status"
};

export function Banner({ tone, children, action, urgent = false }: BannerProps) {
  const { group, icon: Icon } = TONES[tone];
  return (
    <div
      role={urgent ? "alert" : "status"}
      className={`flex items-center gap-3 rounded-card border-2 p-4 ${GROUP_CLASSES[group]}`}
    >
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      <p className="flex-1 text-base leading-[1.4] font-semibold">{children}</p>
      {action}
    </div>
  );
}
