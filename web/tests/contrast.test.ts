import { describe, expect, it } from "vitest";
import { checkContrast, parseTokens as parse, ratio } from "../scripts/contrast-check.mjs";

const parseTokens = () => parse() as { dark: Record<string, string>; light: Record<string, string> };

type Row = { theme: string; name: string; ratio: number; min: number; pass: boolean; missing?: boolean };

// R2: ທຸກຄູ່ token ຕົວອັກສອນ/ພື້ນ ຕ້ອງຜ່ານ WCAG AA ທັງ 2 ທີມ (4.5:1 ຕົວອັກສອນ, 3:1 icon/ຂອບ control)
describe("R2: contrast ຂອງ token (app/globals.css)", () => {
  const rows = checkContrast() as Row[];
  it("ມີຄູ່ກວດຄົບ 2 ທີມ ແລະ ບໍ່ມີ token ຂາດ", () => {
    expect(rows.length).toBeGreaterThanOrEqual(90);
    expect(rows.filter((r) => r.missing)).toEqual([]);
    expect(new Set(rows.map((r) => r.theme))).toEqual(new Set(["dark", "light"]));
  });
  it("ທຸກຄູ່ຜ່ານເກນຂອງຕົນ", () => {
    const bad = rows.filter((r) => !r.pass).map((r) => `${r.theme}: ${r.name} = ${r.ratio} (ຕ້ອງ ≥ ${r.min})`);
    expect(bad).toEqual([]);
  });
  it("ກົດ lime: ບໍ່ເປັນຕົວອັກສອນເທິງພື້ນສະຫວ່າງ — lime ເທິງ card/bg ສະຫວ່າງ ບໍ່ຜ່ານ 4.5 (ຈຶ່ງໃຊ້ເປັນພື້ນ + ຕົວມືດເທົ່ານັ້ນ)", () => {
    const t = parseTokens();
    expect(ratio(t.light.lime, t.light.card)).toBeLessThan(4.5);
    expect(ratio(t.light["on-lime"], t.light.lime)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(t.dark["on-lime"], t.dark.lime)).toBeGreaterThanOrEqual(4.5);
  });
  it("ຄວາມໝາຍສະຖານະຊັດ: ໝົດ (danger) ແດງ, ຄວນສັ່ງ (warn) ສົ້ມ, ພໍ (ok) ຂຽວ — ຄົນລະ hue", () => {
    const t = parseTokens();
    const hue = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      if (d === 0) return 0;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return Math.round(((h * 60) + 360) % 360);
    };
    for (const theme of ["dark", "light"] as const) {
      const danger = hue(t[theme]["st-danger-border"]);
      const warn = hue(t[theme]["st-warn-border"]);
      const ok = hue(t[theme]["st-ok-border"]);
      expect(danger === 0 || danger >= 345 || danger <= 10).toBe(true); // ແດງ
      expect(warn).toBeGreaterThan(10);
      expect(warn).toBeLessThan(40); // ສົ້ມ
      expect(ok).toBeGreaterThan(110);
      expect(ok).toBeLessThan(175); // ຂຽວ (emerald)
    }
  });

  it("R2b ທີມມືດ Midnight Green: primary = lime ຕົວມືດ; ສີ \"ພໍ\" (ຂຽວ emerald) ແຍກຈາກ lime ຊັດ (hue ຕ່າງ ≥ 50° + ພື້ນມືດກວ່າຫຼາຍ)", () => {
    const t = parseTokens();
    expect(t.dark.primary).toBe("#c5e33b");
    expect(t.dark["on-primary"]).toBe("#0b0f1f");
    expect(t.dark.bg).toBe("#08110f");
    const hue = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return ((h * 60) + 360) % 360;
    };
    expect(Math.abs(hue(t.dark["st-ok-border"]) - hue(t.dark.accent))).toBeGreaterThanOrEqual(50);
    // ປ້າຍ "ພໍ": ພື້ນມືດ + ຂອບ emerald ບໍ່ແມ່ນພື້ນ lime
    expect(ratio(t.dark["st-ok-bg"], t.dark.accent)).toBeGreaterThan(8);
  });
  it("R2b ທີມສະຫວ່າງບໍ່ປ່ຽນ (ຄ່າຫຼັກຄືເກົ່າ)", () => {
    const l = parseTokens().light;
    expect(l).toMatchObject({ bg: "#f3f5ff", card: "#ffffff", primary: "#1a56ff", fg: "#0b0f1f", ring: "#0f3fd6", link: "#1a56ff" });
  });
});
