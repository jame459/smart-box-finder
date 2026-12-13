"use client";

import { useSyncExternalStore } from "react";

// ຟັງເຫດການ online / offline ຂອງ browser
function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const getSnapshot = () => navigator.onLine;
// ຝັ່ງ server ບໍ່ຮູ້ → ຖືວ່າອອນລາຍ (ກັນ hydration mismatch; ຖ້າຈິງໆອອບລາຍ client ຈະອັບເດດທັນທີຫຼັງ hydrate)
const getServerSnapshot = () => true;

// ອຸປະກອນມີເນັດບໍ (navigator.onLine) — ຄ່າ true ບໍ່ໄດ້ຮັບປະກັນວ່າ server ຕໍ່ໄດ້ ຈຶ່ງຍັງຕ້ອງຈັດການ fetch ລົ້ມຢູ່
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
