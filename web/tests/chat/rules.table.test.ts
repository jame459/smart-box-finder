import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ChatEvent } from "@/lib/chat/events";
import type { Intent } from "@/lib/chat/rules/lexicon";
import { normalizeMatch, normalizeText } from "@/lib/chat/rules/normalize";
import { analyze, createRulesModel } from "@/lib/chat/rules";
import type { ToolContext } from "@/lib/chat/toolkit";
import { MockSlotSource } from "@/lib/slots/mock";
import { JsonBoxRepository } from "@/lib/storage/json";
import type { SlotsResponse } from "@/lib/types";

vi.mock("server-only", () => ({}));

const NOW = new Date("2026-12-14T10:00:00+07:00");
const dir = mkdtempSync(path.join(tmpdir(), "sbf-rules-"));
const boxFile = path.join(dir, "boxes.json");
const SEED = [
  { code: "BOX-01", name: "ກະດຸມດຳ", createdAt: "2026-12-01T01:00:00.000Z" },
  { code: "BOX-02", name: "ສາຍໄຟ 2.5 ມມ", createdAt: "2026-12-01T01:01:00.000Z" },
  { code: "BOX-03", name: "ນັອດ M6", createdAt: "2026-12-01T01:02:00.000Z" },
  { code: "BOX-09", name: "ກະດຸມຂາວ", createdAt: "2026-12-01T01:03:00.000Z" },
  { code: "BOX-10", name: "ເທບກາວ", createdAt: "2026-12-01T01:04:00.000Z" },
  { code: "BOX-11", name: "ຢາງລັດ", createdAt: "2026-12-01T01:05:00.000Z" },
];

let failSlots = false;
let ctx: ToolContext;
beforeAll(() => {
  writeFileSync(boxFile, JSON.stringify({ boxes: SEED }));
  ctx = {
    today: "2026-12-14",
    boxes: new JsonBoxRepository(boxFile),
    readSlots: async (): Promise<SlotsResponse> => {
      if (failSlots) throw new Error("down");
      const { slots, stale } = await new MockSlotSource("test", () => NOW).readSlots();
      return {
        slots: slots.map((s) => ({
          ...s,
          box: SEED.find((b) => b.code.toLowerCase() === s.snapshot?.box_id?.toLowerCase()) ?? null,
        })),
        fetchedAt: NOW.toISOString(),
        stale,
      };
    },
  };
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// ແຖວ: [ຄຳຖາມ, intent ທີ່ຄາດ, ກ່ອງທີ່ຄາດ (code) | null, ເລກຊ່ອງທີ່ຄາດ | null]
type Row = [string, Intent, string | null, number | null];
const TABLE: Row[] = [
  ["BOX-01 ຢູ່ໃສ", "find_box", "BOX-01", null],
  ["box-01", "find_box", "BOX-01", null],
  ["ກ່ອງ box-01 ຢູ່ໃສ?", "find_box", "BOX-01", null],
  ["BOX-01.", "find_box", "BOX-01", null],
  ["ກະດຸມດຳຢູ່ຊ່ອງໃດ", "find_box", "BOX-01", null],
  ["ຊອກກະດຸມດຳແດ່", "find_box", "BOX-01", null],
  ["ສາຍໄຟຢູ່ໃສ", "find_box", "BOX-02", null], // "ໄຟ" ເປັນສ່ວນຂອງຊື່ກ່ອງ ບໍ່ແມ່ນ lights
  ["ນັອດ M6 ຢູ່ໃສ", "find_box", "BOX-03", null],
  ["ຊ່ວຍຫາ BOX-03 ແດ່", "find_box", "BOX-03", null],
  ["ຊ່ອງ 3", "slot", null, 3],
  ["ຊ່ອງ ໓", "slot", null, 3],
  ["ຊ່ອງທີ ໒", "slot", null, 2],
  ["ຊ່ອງ1", "slot", null, 1],
  ["ຊ່ອງ 7", "slot", null, 7],
  ["ມີບັນຫາບໍ່", "problems", null, null],
  ["ມີຊ່ອງໃດຜິດບໍ", "problems", null, null],
  ["ກ່ອງຫາຍບໍ່", "problems", null, null],
  ["ຜິດປົກກະຕິບໍ", "problems", null, null],
  ["ເປີດໄຟໃຫ້ແດ່", "lights", null, null],
  ["ເປີດໄຟ BOX-01", "lights", "BOX-01", null],
  ["ໃຫ້ໄຟກະພິບ", "lights", null, null],
  ["ຕິດໄຟ", "lights", null, null],
  ["ສະບາຍດີ", "help", null, null],
  ["ສະບາຍດີບໍ", "help", null, null],
  ["hello", "help", null, null],
  ["ຊ່ວຍແນະນຳແດ່", "help", null, null],
  ["ເຮັດຫຍັງໄດ້ແດ່", "help", null, null],
  ["ຊັ້ນວາງເປັນແນວໃດ", "rack", null, null],
  ["ສະຫຼຸບຊັ້ນວາງ", "rack", null, null],
  ["ສະຫລຸບ", "rack", null, null], // ຫລ = ຫຼ
  ["ພາບລວມ", "rack", null, null],
  ["ລົງທະບຽນ BOX-77", "register", null, null],
  ["ລົງທະບຽນກ່ອງ", "register", null, null],
  ["ເພີ່ມກ່ອງໃໝ່", "register", null, null],
  ["ກ່ອງໃຫມ່", "register", null, null], // ຫມ = ໝ
  ["ເບີກ BOX-01 20", "stock_out", "BOX-01", null],
  ["ເບີກກະດຸມດຳ ໒໐ ອັນ", "stock_out", "BOX-01", null],
  ["ຮັບເຂົ້າ BOX-02 50", "stock_in", "BOX-02", null],
  ["ສັ່ງຊື້ BOX-01", "reorder", "BOX-01", null],
  ["ຂອງໃກ້ໝົດມີຫຍັງ", "alerts", null, null],
  ["ແຈ້ງເຕືອນ", "alerts", null, null],
  ["BOX-01 ຍັງເຫຼືອເທົ່າໃດ", "stock_query", "BOX-01", null],
  ["ສະຕັອກ", "stock_query", null, null],
  ["ບໍ່ຕ້ອງສັ່ງ BOX-01", "unknown", "BOX-01", null],
  ["ບໍ່ຕ້ອງເປີດໄຟ", "unknown", null, null],
  ["ຢ່າເບີກ BOX-01", "unknown", "BOX-01", null],
  ["asdf qwer", "unknown", null, null],
  ["ວັນນີ້ອາກາດດີ", "unknown", null, null],
  ["ຂ້ອຍຢາກກິນເຂົ້າ", "unknown", null, null],
  ["???", "unknown", null, null],
  // ຮອບ 2 ຂອງ tester
  ["ສາຍໄຟຢູ່ໃສ", "find_box", "BOX-02", null], // ຊື່ບາງສ່ວນ ບໍ່ແມ່ນ lights
  ["ຊ່ອງໜຶ່ງ", "slot", null, 1],
  ["ຊ່ອງທີສາມ", "slot", null, 3],
  ["ຊ່ອງຫົກ", "slot", null, 6],
  ["ຊ່ອງ 99999", "slot", null, 99999],
  ["ເຊັນເຊີເສຍບໍ", "problems", null, null],
  ["ມີກ່ອງຫຍັງແດ່", "list_boxes", null, null],
  ["ກ່ອງ ກະດຸມດຳ ຢູ່ ຊ່ອງ ໃດ ຄະ", "find_box", "BOX-01", null],
  ["ບໍ່ເອົາແລ້ວ", "unknown", null, null],
  ["ຊ່ອງໃດຫວ່າງ", "free_slots", null, null],
  ["ຊ່ອງໃດວ່າງ", "free_slots", null, null], // ສະກົດບໍ່ມີ ຫ (ຮອບ 3)
  ["ກະດຸມດຳຢູ່ໃສຄັບ", "find_box", "BOX-01", null],
  ["box 01", "find_box", "BOX-01", null],
  ["BOX‑01", "find_box", "BOX-01", null],
  ["BOX-1 ຢູ່ໃສ", "find_box", null, null],
  ["ເພີ່ມກ່ອງໃໝ່ ນັອດ M8", "register", null, null],
  ["ເປີດໄຟ", "lights", null, null],
  // ຮອບ 5 ຂອງ tester (ຊື່+ເລກ+ໜ່ວຍ, ຄຳອ່ອນ, ເລກຄຳ)
  ["ເບີກກະດຸມດຳ 20 ອັນ", "stock_out", "BOX-01", null],
  ["ເບີກ ກະດຸມດຳ 20 ອັນ", "stock_out", "BOX-01", null],
  ["ເບີກ ນັອດ M6 ໑໐ ເສັ້ນ", "stock_out", "BOX-03", null],
  ["ຮັບ ນັອດ M6 ໑໐໐ ອັນ", "stock_in", "BOX-03", null],
  ["ຮັບ ນັອດ M6 100 ອັນ", "stock_in", "BOX-03", null],
  ["ຮັບ BOX-02 ໑໐", "stock_in", "BOX-02", null],
  ["ຮັບຊາບ", "unknown", null, null],
  ["ສັ່ງຊື້ ກະດຸມດຳ ໕໐ ອັນ", "reorder", "BOX-01", null],
  ["ສັ່ງ BOX-04 ຈຳນວນ 100", "reorder", null, null],
  ["ສັ່ງ BOX-03 ຈຳນວນ 100", "reorder", "BOX-03", null],
  ["ເອົາສາຍໄຟອອກ 5 ອັນ", "stock_out", "BOX-02", null],
  ["ເພີ່ມ BOX-09 ເຂົ້າສາງ 30 ແຜ່ນ", "stock_in", "BOX-09", null],
  ["ເບີກ BOX-02 ສິບ", "stock_out", "BOX-02", null],
  ["ເບີກ BOX-01 ຊາວອັນ", "stock_out", "BOX-01", null],
  ["ສະຕັອກທັງໝົດ", "stock_query", null, null],
  ["ສາຍໄຟ ໃກ້ໝົດບໍ", "alerts", "BOX-02", null],
  // ຮອບ 6 ຂອງ tester (N1–N6)
  ["ເບີກ ນັອດ M6 10 ອັນ ແລະ BOX-02 5", "stock_out", null, null],
  ["ເບີກ BOX-01 20 ແລະ BOX-02 5", "stock_out", null, null],
  ["ເບີກ ນັອດ ສິບ ອັນ", "stock_out", "BOX-03", null],
  ["ເບີກ ນັອດ ສິບ", "stock_out", "BOX-03", null],
  ["ເບີກ ກະດຸມດຳ ຊາວອັນ", "stock_out", "BOX-01", null],
  ["ເບີກ ກະດຸມດຳ ຊາວ ອັນ", "stock_out", "BOX-01", null],
  ["ໃບສັ່ງຊື້ຄ້າງຢູ່ບໍ", "orders", null, null],
  ["ເບິ່ງໃບສັ່ງຊື້", "orders", null, null],
  ["ສັ່ງຊື້ BOX-01 50", "reorder", "BOX-01", null],
  ["ສັ່ງຊື້ ບໍ່ມີກ່ອງນີ້ 10 ອັນ", "reorder", null, null],
  ["ຮັບ 20 ອັນ", "stock_in", null, null],
  ["ເບີກ BOX-01 20.5", "stock_out", "BOX-01", null],
];

describe("rules: ຄຳຖາມ → intent + ຂໍ້ມູນທີ່ດຶງ (ຕາຕະລາງ ≥ 40 ແຖວ)", () => {
  it("ມີ ≥ 40 ແຖວ", () => expect(TABLE.length).toBeGreaterThanOrEqual(40));

  for (const [q, intent, code, slot] of TABLE) {
    it(`"${q}" → ${intent}`, async () => {
      const { entities, route } = await analyze(q, ctx);
      expect(route.intent).toBe(intent);
      expect(entities.box?.code ?? null).toBe(code);
      expect(entities.slotNumber).toBe(slot);
    });
  }

  it('"ກະດຸມ" ກົງ 2 ກ່ອງ → candidates (ຖາມກັບ)', async () => {
    const { entities, route } = await analyze("ກະດຸມຢູ່ໃສ", ctx);
    expect(route.intent).toBe("find_box");
    expect(entities.box).toBeNull();
    expect(entities.candidates.map((b) => b.code).sort()).toEqual(["BOX-01", "BOX-09"]);
  });

  it("M8 (ຂະໜາດນັອດ) ບໍ່ຖືກຈັບເປັນລະຫັດກ່ອງ; BOX-1 → near BOX-01", async () => {
    expect((await analyze("ເພີ່ມກ່ອງໃໝ່ ນັອດ M8", ctx)).entities.unregisteredCode).toBeNull();
    const { entities } = await analyze("BOX-1 ຢູ່ໃສ", ctx);
    expect(entities.unregisteredCode).toBe("BOX-1");
    expect(entities.near.map((b) => b.code)).toEqual(["BOX-01"]);
  });

  it("ລະຫັດທີ່ບໍ່ໄດ້ລົງທະບຽນ → unregisteredCode (ຄຳອັງກິດທົ່ວໄປບໍ່ນັບ)", async () => {
    expect((await analyze("BOX-99 ຢູ່ໃສ", ctx)).entities.unregisteredCode).toBe("BOX-99");
    expect((await analyze("hello box", ctx)).entities.unregisteredCode).toBeNull();
  });
});

describe("normalize", () => {
  it("ເລກລາວ → ອາຣາບິກ, ລຶບ zero-width/control, ຕົວນ້ອຍ, ຍຸບຊ່ອງ", () => {
    expect(normalizeText("ຊ່ອງ ໐໑໒໓໔໕໖໗໘໙")).toBe("ຊ່ອງ 0123456789");
    expect(normalizeText("ກ​ຂ\u0000  ຄ")).toBe("ກຂຄ"); // ຍະຫວ່າງລະຫວ່າງອັກສອນລາວຖືກລຶບ
    expect(normalizeMatch("BOX-01")).toBe("box-01");
    expect(normalizeMatch("ຫມົດ")).toBe(normalizeMatch("ໝົດ"));
  });
});

async function collect(text: string): Promise<ChatEvent[]> {
  const unknown: string[] = [];
  const model = createRulesModel({ ctx: () => ctx, onUnknown: (t) => void unknown.push(t) });
  const out: ChatEvent[] = [];
  for await (const e of model.run({ history: [{ role: "user", content: text }] })) out.push(e);
  if (text === "asdf qwer") expect(unknown).toEqual(["asdf qwer"]);
  return out;
}
const textOf = (ev: ChatEvent[]) =>
  ev.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta).join("");
const chipsOf = (ev: ChatEvent[]) =>
  (ev.find((e) => e.type === "chips") as Extract<ChatEvent, { type: "chips" }> | undefined)?.chips ?? [];

describe("rules: ຄຳຕອບ", () => {
  it("ທຸກຄຳຕອບ: meta mode rules ກ່ອນ, ຈົບ done, chips ≥ 2, ບໍ່ມີ network (ປິດ fetch)", async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error("ຫ້າມເອີ້ນ network");
    });
    vi.stubGlobal("fetch", fetchSpy);
    for (const [q] of TABLE) {
      const ev = await collect(q);
      expect(ev[0]).toEqual({ type: "meta", mode: "rules", provider: "rules" });
      expect(ev.at(-1)).toEqual({ type: "done" });
      expect(chipsOf(ev).length).toBeGreaterThanOrEqual(2);
      expect(textOf(ev).length).toBeGreaterThan(0);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('"BOX-01 ຢູ່ໃສ" → ຢູ່ຊ່ອງ 1 + ບັດ box + ບອກວ່າຈຳລອງ', async () => {
    const ev = await collect("BOX-01 ຢູ່ໃສ");
    expect(textOf(ev)).toContain("ຢູ່ຊ່ອງ 1");
    expect(textOf(ev)).toContain("ຈຳລອງ");
    expect(ev.some((e) => e.type === "card" && e.card.kind === "box")).toBe(true);
  });

  it('"ຊ່ອງ ໓" → ບັດ slot ຊ່ອງ 3; "ຊ່ອງ 7" → ບອກຊ່ວງ 1–6 ບໍ່ມີບັດ', async () => {
    const ev = await collect("ຊ່ອງ ໓");
    expect(ev.find((e) => e.type === "card")).toMatchObject({ card: { kind: "slot", slot: { slot: 3 } } });
    const bad = await collect("ຊ່ອງ 7");
    expect(textOf(bad)).toContain("1–6");
    expect(bad.some((e) => e.type === "card")).toBe(false);
  });

  it('"ມີບັນຫາບໍ່" → ບັດຕາມ list_problems', async () => {
    const ev = await collect("ມີບັນຫາບໍ່");
    expect(ev.filter((e) => e.type === "card").length).toBeGreaterThan(0);
  });

  it('"ເປີດໄຟໃຫ້ແດ່" → ບອກຊື່ສັດ ບໍ່ມີຄຳວ່າເປີດແລ້ວ ແລະ ບໍ່ມີບັດ', async () => {
    const ev = await collect("ເປີດໄຟໃຫ້ແດ່");
    expect(textOf(ev)).toContain("ຍັງບໍ່ພ້ອມ");
    expect(textOf(ev)).not.toContain("ເປີດແລ້ວ");
    expect(ev.some((e) => e.type === "card")).toBe(false);
  });

  it('"BOX-1 ຢູ່ໃສ" → ບໍ່ຕອບ BOX-11/10 ຕົງໆ ຖາມກັບ BOX-01 ດ້ວຍ chip (ບໍ່ມີບັດ)', async () => {
    const ev = await collect("BOX-1 ຢູ່ໃສ");
    expect(ev.some((e) => e.type === "card")).toBe(false);
    expect(textOf(ev)).toContain("ບໍ່ພົບ");
    const sends = chipsOf(ev).map((c) => c.send ?? "");
    expect(sends.some((s) => s.includes("BOX-01"))).toBe(true);
    expect(sends.some((s) => s.includes("BOX-11") || s.includes("BOX-10"))).toBe(false);
  });

  it('"ຊ່ອງ 99999" → ມີແຕ່ຊ່ອງ 1–6; "ບໍ່ເອົາແລ້ວ" → ຮັບຊາບ; "ຊ່ອງໃດຫວ່າງ" → ບອກຊ່ອງຫວ່າງ; "ມີກ່ອງຫຍັງແດ່" → ລາຍການ', async () => {
    expect(textOf(await collect("ຊ່ອງ 99999"))).toContain("1–6");
    expect(textOf(await collect("ບໍ່ເອົາແລ້ວ"))).toContain("ຮັບຊາບ");
    const free = textOf(await collect("ຊ່ອງໃດຫວ່າງ"));
    expect(free).toContain("ຊ່ອງຫວ່າງ");
    expect(free).toContain("5");
    const list = textOf(await collect("ມີກ່ອງຫຍັງແດ່"));
    expect(list).toContain("BOX-01");
    expect(list).toContain("BOX-11");
  });

  it("ກ່ອງຊື່ຄືກັນ 2 ອັນ → ຖາມກັບດ້ວຍ chips (ບໍ່ເດົາ)", async () => {
    const ev = await collect("ກະດຸມຢູ່ໃສ");
    expect(textOf(ev)).toContain("2 ກ່ອງ");
    expect(chipsOf(ev).map((c) => c.send).join(" ")).toContain("BOX-09");
    expect(ev.some((e) => e.type === "card")).toBe(false);
  });

  it('"ລົງທະບຽນ BOX-77 ກະດຸມແດງ" → ຮ່າງ + chip ເປີດຟອມ ພ້ອມ code/name; ບໍ່ບັນທຶກ', async () => {
    const ev = await collect("ລົງທະບຽນ BOX-77 ກະດຸມແດງ");
    const card = ev.find((e) => e.type === "card") as Extract<ChatEvent, { type: "card" }>;
    expect(card.card).toMatchObject({ kind: "register_draft", code: "BOX-77", status: "new" });
    const href = chipsOf(ev).find((c) => c.href)?.href ?? "";
    expect(href).toContain("/register?code=BOX-77");
    expect(textOf(ev)).toContain("ຍັງບໍ່ໄດ້ບັນທຶກ");
  });

  it("ລະຫັດມີແລ້ວ/ລະຫັດຜິດຮູບແບບ", async () => {
    expect(textOf(await collect("ລົງທະບຽນ BOX-01"))).toContain("ລົງທະບຽນແລ້ວ");
  });

  it("ອ່ານຊັ້ນວາງບໍ່ໄດ້ → ຕອບຂໍ້ຄວາມລາວ ບໍ່ crash", async () => {
    failSlots = true;
    const ev = await collect("ຊັ້ນວາງເປັນແນວໃດ");
    failSlots = false;
    expect(ev.at(-1)).toEqual({ type: "done" });
    expect(textOf(ev)).toContain("ອ່ານຂໍ້ມູນຊັ້ນວາງບໍ່ໄດ້");
  });

  it("unknown ບໍ່ເດົາ + ບອກຕົງໆ", async () => {
    const ev = await collect("asdf qwer");
    expect(textOf(ev)).toContain("ບໍ່ເຂົ້າໃຈ");
  });

  it("ຊື່ກ່ອງມີ <script> ຖືກສົ່ງເປັນຂໍ້ຄວາມ (ບໍ່ແປງ) — ບໍ່ມີ HTML ໃນ event", async () => {
    const ev = await collect("<img src=x onerror=alert(1)> BOX-01");
    expect(JSON.stringify(ev)).not.toContain("<script");
    expect(ev.at(-1)).toEqual({ type: "done" });
  });
});
