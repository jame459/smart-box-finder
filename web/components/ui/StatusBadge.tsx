import {
  Ban,
  CircleCheck,
  CircleHelp,
  Loader,
  Minus,
  OctagonAlert,
  Package,
  PackageOpen,
  PackagePlus,
  Cpu,
  Search,
  SquareDashed,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { GROUP_CLASSES, STATUS_META } from "@/lib/statusMeta";
import type { SlotStatus } from "@/lib/types";

// icon ຂອງແຕ່ລະສະຖານະ (simulation ໃຊ້ cpu — flask-conical ສະຫງວນໄວ້ໃຫ້ປ້າຍ "ຈຳລອງ" ຂອງເວັບ)
export const STATUS_ICONS: Record<SlotStatus, LucideIcon> = {
  offline: WifiOff,
  starting: Loader,
  sensor_unknown: CircleHelp,
  wrong: OctagonAlert,
  missing: TriangleAlert,
  finding: Search,
  storing: PackagePlus,
  await_pickup: PackageOpen,
  ok: CircleCheck,
  unavailable: Ban,
  occupied: Package,
  empty: SquareDashed,
  simulation: Cpu,
  unknown: CircleHelp,
  not_installed: Minus,
};

type StatusBadgeProps = {
  status: SlotStatus;
  // ຂໍ້ຄວາມລາວ — ບັງຄັບສະເໝີ (ຫ້າມໃຊ້ສີ/icon ຢ່າງດຽວ)
  label: string;
  className?: string;
};

export function StatusBadge({ status, label, className = "" }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = STATUS_ICONS[status];
  return (
    <span
      data-status={status}
      className={`inline-flex min-h-8 items-center gap-2 rounded-full border-2 px-3 text-base leading-[1.4] font-semibold ${
        meta.dashed ? "border-dashed" : "border-solid"
      } ${GROUP_CLASSES[meta.group]} ${className}`}
    >
      <Icon
        aria-hidden="true"
        className={`size-5 shrink-0 ${meta.blink ? "sb-blink" : ""}`}
      />
      <span>{label}</span>
    </span>
  );
}
