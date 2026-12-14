"use client";

import Link from "next/link";
import { FEATURE_ICONS as ICONS } from "@/components/featureIcons";
import { FEATURES, featureForPath } from "@/lib/features";
import { TEXT } from "@/lib/text";

type FeatureTilesProps = {
  // path ປັດຈຸບັນ ເພື່ອໝາຍ aria-current (null = ບໍ່ໝາຍ)
  currentPath: string | null;
  // ກົດກະເບື້ອງ (ເຊັ່ນ ປິດ sheet)
  onNavigate?: () => void;
  // ເຊື່ອງກະເບື້ອງ "ຖາມ AI" (ໃຊ້ໃນໜ້າຫຼັກຕອນ chat ໃຊ້ບໍ່ໄດ້ — ເຫຼືອ 7 ຟີເຈີ)
  hideChat?: boolean;
};

// ກະເບື້ອງຟີເຈີ 2 ຖັນ ≥ 72 px — ໃຊ້ໃນ sheet ເມນູ ແລະ ໜ້າຫຼັກຕອນ chat ໃຊ້ບໍ່ໄດ້ (6.5)
export function FeatureTiles({ currentPath, onNavigate, hideChat = false }: FeatureTilesProps) {
  const active = featureForPath(currentPath);
  return (
    <ul aria-label={TEXT.menu.tilesLabel} className="grid grid-cols-2 gap-2">
      {FEATURES.filter((f) => !(hideChat && f.id === "chat")).map((f) => {
        const Icon = ICONS[f.id];
        const current = active === f.id;
        return (
          <li key={f.id} className="flex min-w-0">
            <Link
              href={f.href}
              onClick={onNavigate}
              aria-current={current ? "page" : undefined}
              data-feature={f.id}
              className={`sb-press flex min-h-18 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-card border-2 p-2 text-center text-base leading-[1.4] font-semibold wrap-break-word ${
                current ? "border-fg bg-muted" : "border-border bg-card"
              }`}
            >
              <Icon aria-hidden="true" className="size-6 shrink-0" />
              <span className={current ? "underline underline-offset-4" : ""}>{f.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
