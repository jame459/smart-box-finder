"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { SimulatedChip } from "@/components/SimulatedChip";
import { StockStatusBadge } from "@/components/stock/StockStatusBadge";
import { nearOutItems } from "@/lib/glance";
import { MQ_LG, useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { usePanelData } from "@/lib/hooks/usePanelData";
import { countSimulated } from "@/lib/slotSummary";
import { GROUP_CLASSES, STATUS_META } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

const R = TEXT.responsive;
const NEAR_LIMIT = 5;

// panel ຂວາຂອງໜ້າແຊັດ (lg ຂຶ້ນໄປ): "ໃກ້ໝົດ" (→ /stock) + ຊັ້ນວາງຫຍໍ້ (→ /shelf)
// ໃຊ້ API ເດີມ (forecast + slots); ຮີເຟຣດທຸກ 45 ວິ + ທັນທີຫຼັງກົດຢືນຢັນຮ່າງ (ເຫດການ sbf:stock-changed)
// mount ສະເພາະຈໍກວ້າງ → ມືຖື/ແທັບເລັດແນວຕັ້ງບໍ່ມີ request ເພີ່ມ
// ຜູ້ໃຊ້ປິດໄດ້ (ປຸ່ມ X / ປຸ່ມໃນແຖບເທິງ) — ປິດ = ບໍ່ mount (ບໍ່ດຶງຂໍ້ມູນ)
export function ContextPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const wide = useMediaQuery(MQ_LG);
  if (!wide || !open) return null;
  return <PanelBody onClose={onClose} />;
}

function PanelBody({ onClose }: { onClose: () => void }) {
  const data = usePanelData(true, { forecast: true, slots: true });
  const near = data.forecast ? nearOutItems(data.forecast.items, NEAR_LIMIT) : null;
  const slots = data.slots;
  const simulated = slots ? countSimulated(slots) : 0;

  return (
    <aside
      id="context-panel"
      aria-label={R.panelLabel}
      data-context-panel
      className="sb-bar fixed inset-y-0 right-0 z-20 flex w-75 flex-col gap-4 overflow-y-auto border-l border-sep p-4 xl:w-90"
    >
      <section aria-labelledby="panel-near" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={R.panelHide}
            title={R.panelHide}
            className="sb-press -ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-fg"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
          <h2 id="panel-near" className="flex-1 text-base leading-[1.4] font-bold">
            {R.nearOut}
          </h2>
          <Link href="/stock" className="sb-press inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-semibold underline underline-offset-4">
            {R.viewAll} →
          </Link>
        </div>
        {near === null ? (
          <p className="text-sm text-muted-fg">{data.error ? R.loadFailed : "…"}</p>
        ) : near.length === 0 ? (
          <p className="text-sm text-muted-fg">{R.noNear}</p>
        ) : (
          <ul className="flex flex-col rounded-card border-2 border-border bg-card">
            {near.map((i) => (
              <li key={i.code} className="border-b-2 border-muted last:border-b-0">
                <Link
                  href={`/stock/${encodeURIComponent(i.code)}`}
                  className="sb-press flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2"
                >
                  <span className="min-w-0 flex-1 leading-[1.4]">
                    <span className="block text-sm font-semibold wrap-break-word">{i.name}</span>
                    <span className="block text-xs text-muted-fg">
                      <span className="sb-code">{i.code}</span>
                      {i.daysLeft !== null && i.status !== "out" ? ` · ${R.daysLeft(Math.max(0, Math.round(i.daysLeft)))}` : ""}
                    </span>
                  </span>
                  <StockStatusBadge status={i.status} confidence={i.confidence} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data.forecast?.dataMode === "demo" ? <SimulatedChip className="text-muted-fg" /> : null}
      </section>

      <section aria-labelledby="panel-rack" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 id="panel-rack" className="text-base leading-[1.4] font-bold">
            {R.rack}
          </h2>
          <Link href="/shelf" className="sb-press inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-semibold underline underline-offset-4">
            {R.openRack} →
          </Link>
        </div>
        {slots === null ? (
          <p className="text-sm text-muted-fg">{data.error ? R.loadFailed : "…"}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {[...slots].sort((a, b) => a.slot - b.slot).map((s) => {
              const group = GROUP_CLASSES[STATUS_META[s.status].group];
              return (
                <li key={s.slot} className="flex min-w-0">
                  <Link
                    href="/shelf"
                    aria-label={`${R.slotLabel(s.slot)}: ${TEXT.status[s.status]}${s.box ? ` — ${s.box.name}` : ""}`}
                    className={`sb-press flex min-h-16 w-full min-w-0 flex-col justify-center rounded-button border-2 p-2 text-xs leading-[1.3] ${group} ${
                      STATUS_META[s.status].dashed ? "border-dashed" : ""
                    }`}
                  >
                    <b className="text-sm">{s.slot}</b>
                    <span className="truncate">{s.box ? s.box.code : R.slotEmpty}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {simulated > 0 ? <SimulatedChip className="text-muted-fg" /> : null}
      </section>
    </aside>
  );
}
