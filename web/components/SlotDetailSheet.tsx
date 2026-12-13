"use client";

import { Package, Plus } from "lucide-react";
import { SimulatedChip } from "@/components/SimulatedChip";
import { slotBoxLabel } from "@/components/SlotCard";
import { LinkButton } from "@/components/ui/LinkButton";
import { Sheet } from "@/components/ui/Sheet";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatAge } from "@/lib/format";
import { snapshotFlags } from "@/lib/slotStatus";
import { TEXT } from "@/lib/text";
import type { SlotView } from "@/lib/types";

const D = TEXT.rack.detail;

function yesNo(value: boolean): string {
  return value ? D.yes : D.no;
}

type SlotDetailSheetProps = {
  slot: SlotView | null; // null = ປິດ
  ageMs: number | null;
  onClose: () => void;
};

// ລາຍລະອຽດຊ່ອງ (sheet ລຸ່ມຈໍ): ສະຖານະ, ຊື່ກ່ອງ, ແຫຼ່ງຂໍ້ມູນ, ຄ່າດິບຂອງ snapshot, ລິ້ງໄປກ່ອງ
export function SlotDetailSheet({ slot, ageMs, onClose }: SlotDetailSheetProps) {
  const snap = slot?.snapshot ?? null;
  const flags = snapshotFlags(snap);
  const box = slot ? slotBoxLabel(slot) : null;
  const isMock = slot?.source === "mock";

  const rows: [string, string][] = snap
    ? [
        [D.boxId, snap.box_id ?? D.none],
        [D.state, snap.state],
        [D.inventory, snap.inventory],
        [D.distance, snap.distance_cm === null ? D.none : String(snap.distance_cm)],
        [D.sensorValid, String(snap.sensor_valid)],
        [D.operationId, snap.operation_id ?? D.none],
        [D.firmware, snap.firmware || D.none],
      ]
    : [];
  if (flags.droppedEvents > 0) rows.push([D.droppedEvents, String(flags.droppedEvents)]);
  if (snap && flags.deviceSimulation) rows.push([D.deviceSimulation, yesNo(true)]);

  return (
    <Sheet
      open={slot !== null}
      onClose={onClose}
      title={slot ? `${TEXT.rack.slot} ${slot.slot}` : ""}
    >
      {slot ? (
        <div className="flex flex-col gap-3" data-detail-slot={slot.slot}>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={slot.status} label={TEXT.status[slot.status]} />
            {isMock ? (
              <span className="inline-flex min-h-8 items-center rounded-full border-2 border-dashed border-st-info-border bg-st-info-bg px-3 text-st-info-fg">
                <SimulatedChip />
              </span>
            ) : null}
            {flags.deviceSimulation && slot.status !== "simulation" ? (
              <StatusBadge status="simulation" label={TEXT.slot.deviceSimulation} />
            ) : null}
          </div>
          <p className="text-sm leading-[1.7] text-muted-fg">
            {box ? (
              <>
                {box.name} <span className="sb-code">({box.code})</span> ·{" "}
              </>
            ) : null}
            {isMock ? TEXT.rack.sourceMock : TEXT.rack.sourceLive}
            {ageMs !== null ? (
              <>
                {" "}
                · {TEXT.rack.updatedAgo} {formatAge(ageMs)} {TEXT.rack.ago}
              </>
            ) : null}
          </p>
          {slot.reason ? (
            <p className="text-sm leading-[1.7]">
              <span className="font-semibold">{D.reason}:</span> {slot.reason}
            </p>
          ) : null}
          {rows.length > 0 ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm leading-[1.5]">
              {rows.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-fg">{k}</dt>
                  <dd className="sb-code break-all">{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {snap?.box_id && (slot.box || !isMock) ? (
            slot.box ? (
              <LinkButton
                href={`/boxes/${encodeURIComponent(slot.box.code)}`}
                variant="secondary"
                className="w-full"
              >
                <Package aria-hidden="true" className="size-5" />
                {TEXT.rack.viewBox}
              </LinkButton>
            ) : (
              <LinkButton
                href={`/register?code=${encodeURIComponent(snap.box_id)}`}
                variant="secondary"
                className="w-full"
              >
                <Plus aria-hidden="true" className="size-5" />
                {TEXT.rack.registerBox}
              </LinkButton>
            )
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}
