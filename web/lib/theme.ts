// ຄ່າກ່ຽວກັບທີມສີ (ມືດ / ສະຫວ່າງ)
export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "sbf-theme";
export const DEFAULT_THEME: Theme = "dark";

// ສີ meta theme-color ຕາມທີມ (ຄ່າຄືກັບ --color-bg)
export const THEME_COLORS: Record<Theme, string> = {
  dark: "#0F172A",
  light: "#F8FAFC",
};

// ສະຄຣິບທີ່ແລ່ນໃນ <head> ກ່ອນ paint — ອ່ານທີມທີ່ຈື່ໄວ້ ບໍ່ໃຫ້ກະພິບຂາວ
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m){m.setAttribute("content",t==="light"?${JSON.stringify(
  THEME_COLORS.light,
)}:${JSON.stringify(THEME_COLORS.dark)});}}}catch(e){}})();`;
