// ລາຍການຟີເຈີໃນເມນູ ☰ (ກະເບື້ອງ 8 ອັນ — ຫົວຂໍ້ 6.3 ຂອງ CHATBOT_PLAN) — ຂໍ້ມູນລ້ວນ ບໍ່ມີ React ເພື່ອທົດສອບໄດ້
import { TEXT } from "@/lib/text";

export type FeatureId =
  | "chat"
  | "shelf"
  | "scan"
  | "register"
  | "boxes"
  | "stock"
  | "alerts"
  | "orders";

export type Feature = {
  id: FeatureId;
  href: string;
  label: string;
  // ໜ້ານີ້ (ແລະ ໜ້າລູກ) ກົງກັບຟີເຈີນີ້ບໍ — ໃຊ້ໝາຍ aria-current
  match: (path: string) => boolean;
};

const exactOrChild = (base: string) => (p: string) => p === base || p.startsWith(`${base}/`);

export const FEATURES: readonly Feature[] = [
  { id: "chat", href: "/", label: TEXT.nav.askAi, match: (p) => p === "/" },
  { id: "shelf", href: "/shelf", label: TEXT.nav.shelf, match: (p) => p === "/shelf" },
  { id: "scan", href: "/scan", label: TEXT.nav.scan, match: (p) => p === "/scan" },
  { id: "register", href: "/register", label: TEXT.nav.register, match: (p) => p === "/register" },
  { id: "boxes", href: "/boxes", label: TEXT.nav.boxes, match: exactOrChild("/boxes") },
  { id: "stock", href: "/stock", label: TEXT.nav.stock, match: exactOrChild("/stock") },
  { id: "alerts", href: "/alerts", label: TEXT.nav.alerts, match: (p) => p === "/alerts" },
  { id: "orders", href: "/orders", label: TEXT.nav.orders, match: exactOrChild("/orders") },
];

// ຟີເຈີທີ່ກົງກັບ path (ບໍ່ກົງ = null) — ໃຊ້ໝາຍ aria-current="page" ໃນ sheet
export function featureForPath(path: string | null): FeatureId | null {
  if (path === null) return null;
  return FEATURES.find((f) => f.match(path))?.id ?? null;
}
