import type { ReactNode } from "react";
import { Mascot } from "@/components/Mascot";
import type { MascotEye } from "@/lib/statusMeta";

type EmptyStateProps = {
  eye?: MascotEye;
  title: string;
  description?: string;
  action?: ReactNode; // ປຸ່ມ
};

// ສະຖານະວ່າງ/ຜິດພາດ: mascot + ຂໍ້ຄວາມ + ປຸ່ມ (ຂໍ້ຄວາມຕ້ອງມີສະເໝີ)
export function EmptyState({
  eye = "neutral",
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <Mascot eye={eye} size="md" />
      <h2 className="text-[22px] leading-[1.4] font-bold">{title}</h2>
      {description ? <p className="text-muted-fg">{description}</p> : null}
      {action}
    </div>
  );
}
