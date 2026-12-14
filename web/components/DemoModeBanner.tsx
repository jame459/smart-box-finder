import { FlaskConical } from "lucide-react";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

// ແຖບບອກວ່າກຳລັງເບິ່ງຂໍ້ມູນເດໂມ (ຈຳລອງ) — ສະແດງເທິງທຸກໜ້າສະຕັອກເມື່ອ STOCK_DATA_MODE=demo
// ໃຊ້ icon flask-conical + ຂໍ້ຄວາມ (ບໍ່ແມ່ນສີຢ່າງດຽວ) ຄືກັບປ້າຍ "ຈຳລອງ"
export function DemoModeBanner() {
  return (
    <div
      role="status"
      data-demo-banner
      className={`flex items-center gap-3 rounded-card border-2 p-4 ${GROUP_CLASSES.info}`}
    >
      <FlaskConical aria-hidden="true" className="size-6 shrink-0" />
      <p className="flex-1 text-base leading-[1.4] font-semibold">{TEXT.stock.ui.demoBanner}</p>
    </div>
  );
}
