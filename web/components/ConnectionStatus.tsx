import { Radio, TriangleAlert, WifiOff } from "lucide-react";
import { SimulatedChip } from "@/components/SimulatedChip";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

type ConnectionStatusProps = {
  error: boolean; // ໂຫຼດຄັ້ງຫຼ້າສຸດຜິດພາດ → ຂໍ້ມູນເກົ່າ
  simulated: number; // ຈຳນວນຊ່ອງທີ່ເປັນ mock
  total: number;
  offline?: boolean; // ອຸປະກອນບໍ່ມີເນັດ (navigator.onLine = false)
};

const BASE =
  "inline-flex min-h-8 items-center gap-1 rounded-full border-2 px-2 text-sm leading-[1.4] font-semibold";

// ປ້າຍສະຖານະໃນແຖບເທິງ: "ອອບລາຍ" > "ຂໍ້ມູນເກົ່າ" > "ຈຳລອງ X/6" > "ສົດ" (ມີ icon + ຂໍ້ຄວາມສະເໝີ)
export function ConnectionStatus({ error, simulated, total, offline = false }: ConnectionStatusProps) {
  if (offline) {
    return (
      <span data-connection="offline" className={`${BASE} ${GROUP_CLASSES.neutral}`}>
        <WifiOff aria-hidden="true" className="size-4 shrink-0" />
        {TEXT.offline.chip}
      </span>
    );
  }
  if (error) {
    return (
      <span data-connection="stale" className={`${BASE} ${GROUP_CLASSES.warn}`}>
        <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
        {TEXT.rack.stale}
      </span>
    );
  }
  if (simulated > 0) {
    return (
      <span data-connection="simulated" className={`${BASE} ${GROUP_CLASSES.info}`}>
        <SimulatedChip />
        <span>
          {simulated}/{total}
        </span>
      </span>
    );
  }
  return (
    <span data-connection="live" className={`${BASE} ${GROUP_CLASSES.ok}`}>
      <Radio aria-hidden="true" className="size-4 shrink-0" />
      {TEXT.rack.live}
    </span>
  );
}
