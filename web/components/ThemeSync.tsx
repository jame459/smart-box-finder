"use client";

import { useEffect } from "react";
import { THEME_COLORS, THEME_STORAGE_KEY } from "@/lib/theme";

// ປ້ອງກັນຊັ້ນສຸດທ້າຍ: ຖ້າ React ສ້າງ <html> ໃໝ່ (ເຊັ່ນ hydration mismatch) ແລ້ວ data-theme ຖືກຣີເຊັດເປັນຄ່າເລີ່ມຕົ້ນ
// ໃຫ້ອ່ານທີມທີ່ຈື່ໄວ້ໃນ localStorage ມາໃສ່ຄືນຫຼັງ hydrate
export function ThemeSync() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved !== "light" && saved !== "dark") return;
      const root = document.documentElement;
      if (root.getAttribute("data-theme") !== saved) {
        root.setAttribute("data-theme", saved);
        document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute("content", THEME_COLORS[saved]);
      }
    } catch {
      // ອ່ານ localStorage ບໍ່ໄດ້ — ໃຊ້ທີມປັດຈຸບັນຕໍ່
    }
  }, []);
  return null;
}
