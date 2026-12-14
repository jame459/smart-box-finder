"use client";

import { useState } from "react";
import { SlotCard } from "@/components/SlotCard";
import { SlotDetailSheet } from "@/components/SlotDetailSheet";
import type { SlotView } from "@/lib/types";

// ບັດຊ່ອງ = ໃຊ້ SlotCard ເດີມ; ກົດ → sheet ລາຍລະອຽດ (ເດີມ)
export function SlotResultCard({ slot }: { slot: SlotView }) {
  const [open, setOpen] = useState(false);
  // ອາຍຸຂໍ້ມູນ ຄິດຄັ້ງດຽວຕອນສະແດງ (ບໍ່ຕ້ອງອັບເດດ — ເປັນບັດຂອງຄຳຕອບ ໜຶ່ງ ໃນຈຸດເວລານັ້ນ)
  const [now] = useState(() => Date.now());
  const ageMs = slot.updatedAt ? Math.max(0, now - Date.parse(slot.updatedAt)) : null;
  return (
    <div data-card="slot" className="w-40 max-w-full">
      <SlotCard slot={slot} ageMs={Number.isNaN(ageMs) ? null : ageMs} onSelect={() => setOpen(true)} />
      <SlotDetailSheet slot={open ? slot : null} ageMs={ageMs} onClose={() => setOpen(false)} />
    </div>
  );
}
