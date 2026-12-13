// ຂໍ້ມູນການສະແດງຜົນຂອງແຕ່ລະສະຖານະ (ຕາຕະລາງ 2.3) — ບໍ່ມີ hex ໃຊ້ token ໃນ globals.css
import type { SlotStatus } from "@/lib/types";

// ກຸ່ມສີ ຕົງກັບ token --color-st-<group>-(bg|border|fg)
export type StatusGroup =
  | "neutral"
  | "warn"
  | "danger"
  | "info"
  | "ok"
  | "empty"
  | "notinst";

export type StatusMeta = {
  group: StatusGroup;
  dashed: boolean; // ຂອບເສັ້ນປະ (offline / unknown)
  blink: boolean; // ກະພິບຊ້າ (wrong / missing)
};

export const STATUS_META: Record<SlotStatus, StatusMeta> = {
  offline: { group: "neutral", dashed: true, blink: false },
  starting: { group: "neutral", dashed: false, blink: false },
  sensor_unknown: { group: "warn", dashed: false, blink: false },
  wrong: { group: "danger", dashed: false, blink: true },
  missing: { group: "warn", dashed: false, blink: true },
  finding: { group: "info", dashed: false, blink: false },
  storing: { group: "info", dashed: false, blink: false },
  await_pickup: { group: "warn", dashed: false, blink: false },
  ok: { group: "ok", dashed: false, blink: false },
  unavailable: { group: "neutral", dashed: false, blink: false },
  occupied: { group: "ok", dashed: false, blink: false },
  empty: { group: "empty", dashed: false, blink: false },
  // ບອດຢູ່ໂໝດຈຳລອງ — ກຸ່ມ neutral ເສັ້ນທຶບ (ບໍ່ແມ່ນຂໍ້ຜິດພາດ)
  simulation: { group: "neutral", dashed: false, blink: false },
  unknown: { group: "neutral", dashed: true, blink: false },
  not_installed: { group: "notinst", dashed: false, blink: false },
};

// class ຂອງ Tailwind ຂຽນເຕັມ ເພື່ອໃຫ້ Tailwind ສະແກນເຫັນ
export const GROUP_CLASSES: Record<StatusGroup, string> = {
  neutral: "bg-st-neutral-bg border-st-neutral-border text-st-neutral-fg",
  warn: "bg-st-warn-bg border-st-warn-border text-st-warn-fg",
  danger: "bg-st-danger-bg border-st-danger-border text-st-danger-fg",
  info: "bg-st-info-bg border-st-info-border text-st-info-fg",
  ok: "bg-st-ok-bg border-st-ok-border text-st-ok-fg",
  empty: "bg-st-empty-bg border-st-empty-border text-st-empty-fg",
  notinst: "bg-st-notinst-bg border-st-notinst-border text-st-notinst-fg",
};

export type MascotEye = SlotStatus | "happy" | "neutral";

// ສີຕາ mascot = ສີຂອບຂອງສະຖານະ; happy = accent; neutral = muted-fg
export function eyeColorVar(eye: MascotEye): string {
  if (eye === "happy") return "var(--color-accent)";
  if (eye === "neutral") return "var(--color-muted-fg)";
  return `var(--color-st-${STATUS_META[eye].group}-border)`;
}
