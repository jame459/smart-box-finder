"use client";

import Link from "next/link";
import { glanceCounts } from "@/lib/glance";
import { MQ_TABLET_PORTRAIT, useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { usePanelData } from "@/lib/hooks/usePanelData";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

const R = TEXT.responsive;

// ແຖບສະຫຼຸບ 3 ກະເບື້ອງເທິງໜ້າແຊັດ ສະເພາະແທັບເລັດແນວຕັ້ງ (768–1023): ໝົດ / ຄວນສັ່ງ / ຊ່ອງຫວ່າງ — ແຕ່ລະອັນເປັນລິ້ງ
// ມືຖືບໍ່ mount (ບໍ່ມີ request ເພີ່ມ ບໍ່ປ່ຽນຫຍັງ); ຈໍໃຫຍ່ກວ່າໃຊ້ panel ຂວາແທນ
export function SummaryStrip() {
  const on = useMediaQuery(MQ_TABLET_PORTRAIT);
  if (!on) return null;
  return <StripBody />;
}

function StripBody() {
  const data = usePanelData(true, { alerts: true, slots: true });
  const c = glanceCounts(data.alerts, data.slots);
  const tiles = [
    { key: "out", href: "/stock", label: R.tileOut, value: data.alerts ? c.out : null, tone: c.out > 0 ? GROUP_CLASSES.danger : "border-border bg-card" },
    { key: "reorder", href: "/alerts", label: R.tileReorder, value: data.alerts ? c.reorder : null, tone: c.reorder > 0 ? GROUP_CLASSES.warn : "border-border bg-card" },
    { key: "free", href: "/shelf", label: R.tileFree, value: c.freeSlots, tone: "border-border bg-card" },
  ];
  return (
    <ul aria-label={R.stripLabel} data-summary-strip className="mx-auto grid w-full max-w-160 grid-cols-3 gap-3 px-4 pt-3">
      {tiles.map((t) => (
        <li key={t.key} className="flex min-w-0">
          <Link
            href={t.href}
            data-strip-tile={t.key}
            className={`sb-press flex min-h-20 w-full min-w-0 flex-col items-center justify-center rounded-card border-2 p-2 text-center ${t.tone}`}
          >
            <b className="text-[1.75rem] leading-[1.2] font-bold">{t.value ?? R.tileUnknown}</b>
            <span className="text-sm leading-[1.4] font-semibold wrap-break-word">{t.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
