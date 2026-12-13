import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GROUP_CLASSES, STATUS_META, eyeColorVar } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";
import { SLOT_STATUSES } from "@/lib/types";

const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
// ແຍກ block ທີມມືດ (@theme) ແລະ ທີມສະຫວ່າງ
const darkBlock = css.slice(css.indexOf("@theme"), css.indexOf('[data-theme="light"]'));
const lightBlock = css.slice(
  css.indexOf('[data-theme="light"] {'),
  css.indexOf("html {"),
);

const BASE_TOKENS = [
  "bg", "fg", "card", "muted", "muted-fg", "border", "primary", "on-primary",
  "secondary", "on-secondary", "accent", "on-accent", "destructive",
  "on-destructive", "info", "ring",
];
const GROUPS = ["neutral", "warn", "danger", "info", "ok", "empty", "notinst"];

describe("token ສີ 2 ທີມ", () => {
  const names = [
    ...BASE_TOKENS.map((t) => `--color-${t}`),
    ...GROUPS.flatMap((g) => ["bg", "border", "fg"].map((p) => `--color-st-${g}-${p}`)),
  ];
  it.each(names)("%s ມີຄ່າທັງ dark ແລະ light", (name) => {
    expect(darkBlock).toMatch(new RegExp(`${name}:\\s*#[0-9a-f]{6};`));
    expect(lightBlock).toMatch(new RegExp(`${name}:\\s*#[0-9a-f]{6};`));
  });
});

describe("ສະຖານະຊ່ອງ", () => {
  it("ມີ 15 ສະຖານະ ແລະ ທຸກອັນມີຂໍ້ຄວາມລາວ + ກຸ່ມສີ", () => {
    expect(SLOT_STATUSES).toHaveLength(15);
    for (const s of SLOT_STATUSES) {
      expect(TEXT.status[s].length).toBeGreaterThan(0);
      expect(GROUP_CLASSES[STATUS_META[s].group]).toBeTruthy();
    }
  });
  it("simulation: ຂໍ້ຄວາມລາວ, ກຸ່ມ neutral, ຢູ່ກ່ອນ unknown, ສີຕາ = ສີຂອບ neutral", () => {
    expect(TEXT.status.simulation).toBe("ບອດຢູ່ໂໝດຈຳລອງ");
    expect(STATUS_META.simulation.group).toBe("neutral");
    expect(SLOT_STATUSES.indexOf("simulation")).toBeLessThan(SLOT_STATUSES.indexOf("unknown"));
    expect(eyeColorVar("simulation")).toBe("var(--color-st-neutral-border)");
  });
  it("ກະພິບສະເພາະ wrong ແລະ missing", () => {
    const blinking = SLOT_STATUSES.filter((s) => STATUS_META[s].blink);
    expect(blinking).toEqual(["wrong", "missing"]);
  });
  it("ສີຕາ mascot ໃຊ້ token ບໍ່ມີ hex", () => {
    for (const s of SLOT_STATUSES) expect(eyeColorVar(s)).toMatch(/^var\(--color-/);
    expect(eyeColorVar("happy")).toBe("var(--color-accent)");
    expect(eyeColorVar("neutral")).toBe("var(--color-muted-fg)");
  });
});
