"use client";

import { useCallback, useSyncExternalStore } from "react";

// ເປີດ/ປິດ panel ສະຫຼຸບຂ້າງ (ໜ້າແຊັດ lg+) — ຈື່ໄວ້ໃນ localStorage ຂອງເຄື່ອງນີ້ (ຄວາມສະດວກສ່ວນຕົວ)
// ຄ່າເລີ່ມຕົ້ນ = ປິດ (ໜ້າແຊັດໂລ່ງ); storage ໃຊ້ບໍ່ໄດ້ (private mode) → ຍັງເປີດ/ປິດໄດ້ໃນໜ້ານີ້
const KEY = "sbf:context-panel";
const EVENT = "sbf:context-panel-change";
let memory = false;

function read(): boolean {
  try {
    const v = window.localStorage.getItem(KEY);
    if (v !== null) memory = v === "1";
  } catch {
    /* storage ໃຊ້ບໍ່ໄດ້ → ໃຊ້ຄ່າໃນໜ່ວຍຄວາມຈຳ */
  }
  return memory;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function usePanelPref(): [boolean, (open: boolean) => void] {
  const open = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((next: boolean) => {
    memory = next;
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      /* ບໍ່ເປັນຫຍັງ */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [open, set];
}
