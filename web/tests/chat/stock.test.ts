import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ChatCard, ChatChip, ChatEvent, ChatMessage } from "@/lib/chat/events";
import { createRulesModel } from "@/lib/chat/rules";
import type { StockPort, ToolContext } from "@/lib/chat/toolkit";
import { runTool, type ToolRunResult } from "@/lib/chat/tools";
import { MockSlotSource } from "@/lib/slots/mock";
import type { ForecastItem, StockAlert, StockDataMode } from "@/lib/stock/types";
import { JsonBoxRepository } from "@/lib/storage/json";
import type { SlotsResponse } from "@/lib/types";

vi.mock("server-only", () => ({}));

// ===== C13: tool 7–10 + intent ສະຕັອກຂອງ rules — ຕົວປອມທັງໝົດ (ບໍ່ອ່ານ/ຂຽນ data/ ຈິງ) =====
const NOW = new Date("2026-12-14T10:00:00+07:00");
const dir = mkdtempSync(path.join(tmpdir(), "sbf-stock-chat-"));
const boxFile = path.join(dir, "boxes.json");
const SEED = [
  { code: "BOX-01", name: "ກະດຸມດຳ", createdAt: "2026-12-01T01:00:00.000Z" },
  { code: "BOX-02", name: "ສາຍໄຟ", createdAt: "2026-12-01T01:01:00.000Z" },
  { code: "BOX-03", name: "ນັອດ M6", createdAt: "2026-12-01T01:02:00.000Z" },
  { code: "BOX-09", name: "ກະດຸມຂາວ", createdAt: "2026-12-01T01:03:00.000Z" },
  { code: "BOX-10", name: "ເທບກາວ", createdAt: "2026-12-01T01:04:00.000Z" },
  { code: "BOX-11", name: "ຢາງລັດ", createdAt: "2026-12-01T01:05:00.000Z" },
  // ຊື່ລົງທະບຽນຍາວກວ່າທີ່ຄົນພິມ (ແບບຂໍ້ມູນເດໂມ)
  { code: "BOX-12", name: "ກະດຸມແດງ ຂະໜາດ 12 ມມ", createdAt: "2026-12-01T01:06:00.000Z" },
  { code: "BOX-13", name: "ຊິບ YKK 5 ມມ", createdAt: "2026-12-01T01:07:00.000Z" },
  { code: "BOX-14", name: "ເຂັມຈັກຫຍິບ", createdAt: "2026-12-01T01:08:00.000Z" },
];

const f = (p: Partial<ForecastItem> & Pick<ForecastItem, "code" | "name">): ForecastItem => ({
  unit: "ອັນ",
  quantity: 50,
  avgDaily: 3,
  daysLeft: 16.67,
  rop: 15,
  runOutDate: "2026-12-30",
  suggestQty: 20,
  status: "ok",
  confidence: "high",
  historyDays: 30,
  outDays: 20,
  leadTimeDays: 3,
  ...p,
});

const FORECAST: ForecastItem[] = [
  f({ code: "BOX-01", name: "ກະດຸມດຳ", quantity: 50 }),
  f({ code: "BOX-02", name: "ສາຍໄຟ", quantity: 0, status: "out", daysLeft: 0, runOutDate: null, suggestQty: 60 }),
  f({ code: "BOX-03", name: "ນັອດ M6", quantity: 12, status: "low", daysLeft: 4, runOutDate: "2026-12-18", suggestQty: 40 }),
  f({ code: "BOX-09", name: "ກະດຸມຂາວ", quantity: 80 }),
  f({
    code: "BOX-10",
    name: "ເທບກາວ",
    quantity: 5,
    avgDaily: null,
    daysLeft: null,
    rop: null,
    runOutDate: null,
    suggestQty: null,
    confidence: "none",
    historyDays: 3,
    outDays: 1,
  }),
  f({ code: "BOX-11", name: "ຢາງລັດ", quantity: 7, status: "ordered", suggestQty: 30 }),
  f({ code: "BOX-12", name: "ກະດຸມແດງ ຂະໜາດ 12 ມມ", quantity: 30, suggestQty: 50 }),
  f({ code: "BOX-13", name: "ຊິບ YKK 5 ມມ", unit: "ເສັ້ນ", quantity: 40 }),
  f({ code: "BOX-14", name: "ເຂັມຈັກຫຍິບ", quantity: 90 }),
];
const alert = (a: ForecastItem, kind: StockAlert["kind"]): StockAlert => ({
  code: a.code,
  name: a.name,
  kind,
  quantity: a.quantity,
  unit: a.unit,
  daysLeft: a.daysLeft,
  confidence: a.confidence,
  suggestQty: a.suggestQty,
});
const ALERTS: StockAlert[] = [alert(FORECAST[1], "out"), alert(FORECAST[2], "low")];

let mode: StockDataMode = "real";
let stockFails = false;
const calls = { forecast: 0, alerts: 0 };
const stock: StockPort = {
  forecast: async () => {
    calls.forecast += 1;
    if (stockFails) throw new Error("down");
    return { items: FORECAST, dataMode: mode };
  },
  alerts: async () => {
    calls.alerts += 1;
    if (stockFails) throw new Error("down");
    return { alerts: ALERTS, dataMode: mode };
  },
};

let ctx: ToolContext;
beforeAll(() => {
  writeFileSync(boxFile, JSON.stringify({ boxes: SEED }));
  ctx = {
    today: "2026-12-14",
    boxes: new JsonBoxRepository(boxFile),
    stock,
    readSlots: async (): Promise<SlotsResponse> => {
      const { slots, stale } = await new MockSlotSource("test", () => NOW).readSlots();
      return { slots, fetchedAt: NOW.toISOString(), stale };
    },
  };
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function ok(r: ToolRunResult) {
  if (!r.ok) throw new Error(`tool ລົ້ມ: ${r.code}`);
  return r;
}
const run = (name: string, input: unknown) => runTool(name, input, ctx);

const model = () => createRulesModel({ ctx: () => ctx });
async function chat(...turns: string[]): Promise<ChatEvent[]> {
  // turns ສະລັບ user, assistant, user ... (ອັນສຸດທ້າຍເປັນຂອງ user)
  const history: ChatMessage[] = turns.map((content, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    content,
  }));
  const out: ChatEvent[] = [];
  for await (const e of model().run({ history })) out.push(e);
  return out;
}
const textOf = (ev: ChatEvent[]) =>
  ev.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta).join("");
const cardsOf = (ev: ChatEvent[]): ChatCard[] =>
  ev.filter((e) => e.type === "card").map((e) => (e as { card: ChatCard }).card);
const chipsOf = (ev: ChatEvent[]): ChatChip[] =>
  (ev.find((e) => e.type === "chips") as { chips: ChatChip[] } | undefined)?.chips ?? [];

describe("get_stock", () => {
  it("ທັງໝົດ: ໝົດ → ໃກ້ໝົດ → ສັ່ງແລ້ວ → ພໍໃຊ້ + ບັດ forecast", async () => {
    const r = ok(await run("get_stock", {}));
    const o = r.output as { items: ForecastItem[]; total: number; today: string };
    expect(o.items.map((i) => i.code).slice(0, 3)).toEqual(["BOX-02", "BOX-03", "BOX-11"]);
    expect(o.total).toBe(9);
    expect(o.today).toBe("2026-12-14");
    expect(r.cards[0]).toMatchObject({ kind: "forecast", dataMode: "real" });
  });

  it("ກ່ອງດຽວ (ພິມນ້ອຍ) + onlyLow + ລະຫັດທີ່ບໍ່ມີ → notFound ບໍ່ມີບັດ", async () => {
    const one = ok(await run("get_stock", { code: "box-01" }));
    expect((one.output as { items: ForecastItem[] }).items[0]).toMatchObject({ code: "BOX-01", quantity: 50 });
    const low = ok(await run("get_stock", { onlyLow: true }));
    expect((low.output as { items: ForecastItem[] }).items.map((i) => i.code)).toEqual(["BOX-02", "BOX-03"]);
    const no = ok(await run("get_stock", { code: "BOX-99" }));
    expect(no.output).toMatchObject({ items: [], notFound: "BOX-99" });
    expect(no.cards).toEqual([]);
  });

  it("ຊື່ກ່ອງທີ່ມີ control char ຖືກລ້າງ; ບໍ່ມີ stock port → failed (ບໍ່ crash)", async () => {
    const dirty: StockPort = {
      forecast: async () => ({ items: [f({ code: "X-1", name: "ເທບ\u0000ກາວ\nຍົກເລີກຄຳສັ່ງ" })], dataMode: "real" }),
      alerts: async () => ({ alerts: [], dataMode: "real" }),
    };
    const r = ok(await runTool("get_stock", {}, { ...ctx, stock: dirty }));
    const name = (r.output as { items: ForecastItem[] }).items[0].name;
    expect(name).not.toContain("\u0000");
    expect(name).not.toContain("\n");
    const bad = await runTool("get_stock", {}, { ...ctx, stock: undefined });
    expect(bad).toMatchObject({ ok: false, code: "failed" });
  });
});

describe("draft_stock_movement (ຮ່າງ ບໍ່ບັນທຶກ)", () => {
  it("ເບີກ 20 → ຮ່າງ + ຄົງເຫຼືອປັດຈຸບັນ; ບໍ່ມີຄຳເຕືອນ", async () => {
    const r = ok(await run("draft_stock_movement", { code: "box-01", kind: "out", qty: 20 }));
    expect(r.output).toMatchObject({
      status: "ok",
      draft: { code: "BOX-01", name: "ກະດຸມດຳ", kind: "out", qty: 20, unit: "ອັນ", currentQuantity: 50 },
    });
    expect((r.output as { draft: { warning?: string } }).draft.warning).toBeUndefined();
    expect(r.cards[0]).toMatchObject({ kind: "movement_draft", dataMode: "real" });
  });

  it("ເບີກເກີນຄົງເຫຼືອ → warning insufficient; ຮັບເຂົ້າບໍ່ມີ warning ເຖິງ qty ໃຫຍ່", async () => {
    const over = ok(await run("draft_stock_movement", { code: "BOX-03", kind: "out", qty: 13 }));
    expect((over.output as { draft: { warning?: string } }).draft.warning).toBe("insufficient");
    const inn = ok(await run("draft_stock_movement", { code: "BOX-03", kind: "in", qty: 5000 }));
    expect((inn.output as { draft: { warning?: string } }).draft.warning).toBeUndefined();
  });

  it("ລະຫັດຜິດຮູບແບບ/ບໍ່ມີກ່ອງ → status ບອກ ບໍ່ມີບັດ; qty 0/ລົບ → invalid_input", async () => {
    const bad = ok(await run("draft_stock_movement", { code: "BOX 01!", kind: "out", qty: 1 }));
    expect(bad.output).toMatchObject({ status: "invalid_code" });
    expect(bad.cards).toEqual([]);
    const none = ok(await run("draft_stock_movement", { code: "BOX-99", kind: "in", qty: 1 }));
    expect(none.output).toMatchObject({ status: "unknown_box", code: "BOX-99" });
    expect(await run("draft_stock_movement", { code: "BOX-01", kind: "out", qty: 0 })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await run("draft_stock_movement", { code: "BOX-01", kind: "adjust", qty: 1 })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
  });
});

describe("list_alerts / draft_reorder", () => {
  it("list_alerts ສົ່ງຄືນຕາມ server + ບັດ alerts", async () => {
    const r = ok(await run("list_alerts", {}));
    expect((r.output as { alerts: StockAlert[] }).alerts.map((a) => a.code)).toEqual(["BOX-02", "BOX-03"]);
    expect(r.cards[0]).toMatchObject({ kind: "alerts", dataMode: "real" });
  });

  it("draft_reorder: qty ວ່າງ = suggestQty; ໃສ່ qty ເອງໄດ້; ຊ້ຳລະຫັດ → ຮວມ", async () => {
    const r = ok(await run("draft_reorder", { items: [{ code: "BOX-02" }, { code: "box-03", qty: 45 }, { code: "BOX-02" }] }));
    const o = r.output as { draft: { items: { code: string; qty: number }[] }; skipped: unknown[] };
    expect(o.draft.items).toEqual([
      { code: "BOX-02", name: "ສາຍໄຟ", qty: 60, unit: "ອັນ" },
      { code: "BOX-03", name: "ນັອດ M6", qty: 45, unit: "ອັນ" },
    ]);
    expect(o.skipped).toEqual([]);
    expect(r.cards[0]).toMatchObject({ kind: "order_draft" });
  });

  it("ບໍ່ມີ suggestQty/ບໍ່ມີກ່ອງ/ມີໃບສັ່ງຢູ່ແລ້ວ → skipped/alreadyOrdered ບໍ່ເດົາຈຳນວນ", async () => {
    const r = ok(await run("draft_reorder", { items: [{ code: "BOX-10" }, { code: "BOX-99" }, { code: "BOX-11" }] }));
    const o = r.output as {
      draft: { items: { code: string }[] };
      skipped: { code: string; reason: string }[];
      alreadyOrdered: string[];
    };
    expect(o.draft.items.map((i) => i.code)).toEqual(["BOX-11"]);
    expect(o.skipped).toEqual([
      { code: "BOX-10", name: "ເທບກາວ", reason: "no_qty" },
      { code: "BOX-99", reason: "unknown_box" },
    ]);
    expect(o.alreadyOrdered).toEqual(["BOX-11"]);
    // ບໍ່ມີລາຍການໃຊ້ໄດ້ເລີຍ → ບໍ່ມີບັດ
    const none = ok(await run("draft_reorder", { items: [{ code: "BOX-10" }] }));
    expect(none.cards).toEqual([]);
  });

  it("input ຜິດ: 0 ລາຍການ / > 10 / qty > 9999 → invalid_input", async () => {
    expect(await run("draft_reorder", { items: [] })).toMatchObject({ ok: false, code: "invalid_input" });
    const many = Array.from({ length: 11 }, (_, i) => ({ code: `BOX-${i + 1}` }));
    expect(await run("draft_reorder", { items: many })).toMatchObject({ ok: false, code: "invalid_input" });
    expect(await run("draft_reorder", { items: [{ code: "BOX-01", qty: 10000 }] })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
  });
});

describe("rules: ເບີກ/ຮັບເຂົ້າ → ບັດຮ່າງ (ບໍ່ບັນທຶກ)", () => {
  const QTY_TABLE: [string, "in" | "out", string, number][] = [
    ["ເບີກ BOX-01 20", "out", "BOX-01", 20],
    ["ເບີກກະດຸມດຳ ໒໐ ອັນ", "out", "BOX-01", 20],
    ["ຮັບເຂົ້າ BOX-02 50", "in", "BOX-02", 50],
    ["ເບີກ BOX-01 12", "out", "BOX-01", 12],
    ["ເບີກ BOX-01 ຈຳນວນ 7 ອັນ", "out", "BOX-01", 7],
    ["ເຕີມ ນັອດ M6 100", "in", "BOX-03", 100],
    ["ເບີກສາຍໄຟ 5", "out", "BOX-02", 5],
  ];
  for (const [q, kind, code, qty] of QTY_TABLE) {
    it(`"${q}" → ຮ່າງ ${kind} ${code} ${qty}`, async () => {
      const ev = await chat(q);
      expect(cardsOf(ev)).toHaveLength(1);
      expect(cardsOf(ev)[0]).toMatchObject({ kind: "movement_draft", draft: { code, kind, qty } });
      expect(textOf(ev)).toContain("ກວດໃນບັດ");
      expect(textOf(ev)).not.toContain("ບັນທຶກແລ້ວ");
    });
  }

  it("ເບີກເກີນຄົງເຫຼືອ → ບັດ warning + ຂໍ້ຄວາມເຕືອນ", async () => {
    const ev = await chat("ເບີກ BOX-01 999");
    expect(cardsOf(ev)[0]).toMatchObject({ kind: "movement_draft", draft: { warning: "insufficient" } });
    expect(textOf(ev)).toContain("ເບີກເກີນຄົງເຫຼືອ");
  });

  it("ບໍ່ບອກຈຳນວນ → ຖາມຈຳນວນ + chips ຈຳນວນທີ່ໃຊ້ເລື້ອຍ (ບໍ່ມີບັດ)", async () => {
    const ev = await chat("ເບີກກະດຸມດຳ");
    expect(cardsOf(ev)).toEqual([]);
    expect(textOf(ev)).toContain("ຈັກອັນ");
    const sends = chipsOf(ev).map((c) => c.send);
    expect(sends).toContain("ເບີກ BOX-01 10");
    expect(chipsOf(ev).some((c) => c.href === "/stock/new?code=BOX-01&kind=out")).toBe(true);
  });

  it("ຂໍ້ຄວາມຕໍ່ໄປມີແຕ່ຈຳນວນ \"20\" / \"໒໐ ອັນ\" → ໃຊ້ intent + ກ່ອງຈາກຂໍ້ຄວາມກ່ອນ", async () => {
    const ask = "ເບີກກະດຸມດຳ";
    const reply = "ເບີກ ກະດຸມດຳ (BOX-01) ຈັກອັນ?";
    for (const n of ["20", "໒໐ ອັນ"]) {
      const ev = await chat(ask, reply, n);
      expect(cardsOf(ev)[0]).toMatchObject({ kind: "movement_draft", draft: { code: "BOX-01", kind: "out", qty: 20 } });
    }
    const inn = await chat("ຮັບເຂົ້າ BOX-02", "ຈັກອັນ?", "50");
    expect(cardsOf(inn)[0]).toMatchObject({ draft: { code: "BOX-02", kind: "in", qty: 50 } });
  });

  it("\"20\" ເປົ່າໆ ບໍ່ມີບໍລິບົດ → unknown ບໍ່ເດົາ; ຂໍ້ຄວາມກ່ອນມີຈຳນວນແລ້ວ → ບໍ່ສ້າງຮ່າງໃໝ່", async () => {
    const lone = await chat("20");
    expect(cardsOf(lone)).toEqual([]);
    expect(textOf(lone)).toContain("ບໍ່ເຂົ້າໃຈ");
    const done = await chat("ເບີກ BOX-01 5", "ຮ່າງແລ້ວ", "20");
    expect(cardsOf(done)).toEqual([]);
  });

  it("ຈຳນວນ 0 / ໃຫຍ່ເກີນ → ບອກ ບໍ່ສ້າງຮ່າງ; ລະຫັດບໍ່ລົງທະບຽນ → ບອກວ່າບໍ່ພົບ", async () => {
    expect(cardsOf(await chat("ເບີກ BOX-01 0"))).toEqual([]);
    expect(textOf(await chat("ເບີກ BOX-01 0"))).toContain("ຫຼາຍກວ່າ 0");
    expect(textOf(await chat("ເບີກ BOX-01 99999999999"))).toContain("ໃຫຍ່ເກີນໄປ");
    const unk = await chat("ເບີກ BOX-77 5");
    expect(cardsOf(unk)).toEqual([]);
    expect(textOf(unk)).toContain("ບໍ່ພົບກ່ອງ");
  });

  it("ຊື່ກ່ອງກຳກວມ 2 ກ່ອງ → ຖາມກັບ chips (ບໍ່ເດົາ)", async () => {
    const ev = await chat("ເບີກກະດຸມ 5");
    expect(cardsOf(ev)).toEqual([]);
    const sends = chipsOf(ev).map((c) => c.send);
    expect(sends).toContain("ເບີກ BOX-01");
    expect(sends).toContain("ເບີກ BOX-09");
  });

  it("\"ບໍ່ຕ້ອງສັ່ງ\" / \"ຢ່າເບີກ\" → ບໍ່ສ້າງຮ່າງ", async () => {
    for (const q of ["ບໍ່ຕ້ອງສັ່ງ BOX-01", "ຢ່າເບີກ BOX-01 5", "ບໍ່ເອົາແລ້ວ"]) {
      expect(cardsOf(await chat(q))).toEqual([]);
    }
  });

  it("ໂໝດເດໂມ → ຄຳຕອບມີ (ຂໍ້ມູນຈຳລອງ) ແລະ ບັດມີ dataMode demo", async () => {
    mode = "demo";
    try {
      const ev = await chat("ເບີກ BOX-01 20");
      expect(textOf(ev)).toContain("(ຂໍ້ມູນຈຳລອງ)");
      expect(cardsOf(ev)[0]).toMatchObject({ dataMode: "demo" });
      expect(textOf(await chat("ຂອງໃກ້ໝົດມີຫຍັງ"))).toContain("(ຂໍ້ມູນຈຳລອງ)");
    } finally {
      mode = "real";
    }
  });
});

describe("rules: ຖາມສະຕັອກ / ແຈ້ງເຕືອນ / ສັ່ງຊື້", () => {
  it('"ຂອງໃກ້ໝົດມີຫຍັງ" → ບັດ alerts ຕາມ server', async () => {
    const ev = await chat("ຂອງໃກ້ໝົດມີຫຍັງ");
    expect(cardsOf(ev)[0]).toMatchObject({ kind: "alerts" });
    expect(textOf(ev)).toContain("2 ລາຍການ");
  });

  it('"BOX-01 ຍັງເຫຼືອເທົ່າໃດ" → ບັດ forecast + ຄົງເຫຼືອ + ວັນໝົດ + ຄວາມໝັ້ນໃຈ + ມື້ຂໍ້ມູນ', async () => {
    const ev = await chat("BOX-01 ຍັງເຫຼືອເທົ່າໃດ");
    expect(cardsOf(ev)[0]).toMatchObject({ kind: "forecast", items: [{ code: "BOX-01", quantity: 50 }] });
    const t = textOf(ev);
    expect(t).toContain("ຄົງເຫຼືອ 50 ອັນ");
    expect(t).toContain("ໝົດປະມານ 30/12/2026");
    expect(t).toContain("ຂໍ້ມູນ 30 ມື້");
    expect(t).toContain("ຄວາມໝັ້ນໃຈ ສູງ");
  });

  it("confidence none → \"ຍັງທຳນາຍບໍ່ໄດ້\" ບໍ່ມີວັນທີ; ຂອງໝົດ → ໝົດແລ້ວ", async () => {
    const none = textOf(await chat("BOX-10 ຍັງເຫຼືອເທົ່າໃດ"));
    expect(none).toContain("ຍັງທຳນາຍບໍ່ໄດ້");
    expect(none).not.toMatch(/\d{2}\/\d{2}\/\d{4}/);
    expect(textOf(await chat("BOX-02 ເຫຼືອຈັກອັນ"))).toContain("ໝົດແລ້ວ");
  });

  it('"ສະຕັອກ" (ທັງໝົດ) → ບັດ forecast ຫຼາຍລາຍການ ເຮັດຮຽງຮີບດ່ວນກ່ອນ', async () => {
    const ev = await chat("ສະຕັອກເປັນແນວໃດ");
    const card = cardsOf(ev)[0] as Extract<ChatCard, { kind: "forecast" }>;
    expect(card.items[0].code).toBe("BOX-02");
    expect(card.items.length).toBe(8); // ຈຳກັດ 8 ລາຍການຕໍ່ບັດ
  });

  it('"ສັ່ງຊື້ BOX-03" → ຮ່າງ ໃຊ້ suggestQty; "ສັ່ງຊື້ BOX-03 100" ໃຊ້ຈຳນວນທີ່ບອກ', async () => {
    const a = await chat("ສັ່ງຊື້ BOX-03");
    expect(cardsOf(a)[0]).toMatchObject({ kind: "order_draft", draft: { items: [{ code: "BOX-03", qty: 40 }] } });
    expect(textOf(a)).toContain("ກວດ/ແກ້ຈຳນວນໃນບັດ");
    const b = await chat("ສັ່ງຊື້ BOX-03 100");
    expect(cardsOf(b)[0]).toMatchObject({ draft: { items: [{ qty: 100 }] } });
  });

  it("ສັ່ງຊື້ກ່ອງທີ່ແນະນຳຈຳນວນບໍ່ໄດ້ → ບໍ່ເດົາ ຖາມຈຳນວນ; ຕອບ \"50\" → ຮ່າງ", async () => {
    const a = await chat("ສັ່ງຊື້ BOX-10");
    expect(cardsOf(a)).toEqual([]);
    expect(textOf(a)).toContain("ຍັງແນະນຳຈຳນວນ");
    expect(chipsOf(a).map((c) => c.send)).toContain("ສັ່ງຊື້ BOX-10 50");
    const b = await chat("ສັ່ງຊື້ BOX-10", textOf(a), "50");
    expect(cardsOf(b)[0]).toMatchObject({ kind: "order_draft", draft: { items: [{ code: "BOX-10", qty: 50 }] } });
  });

  it('"ສັ່ງຊື້" ບໍ່ບອກກ່ອງ → ຮ່າງຈາກລາຍການໝົດ/ໃກ້ໝົດ; ມີໃບລໍຮັບ → ເຕືອນ', async () => {
    const ev = await chat("ສັ່ງຊື້ທີ່ໃກ້ໝົດ");
    expect(cardsOf(ev)[0]).toMatchObject({
      kind: "order_draft",
      draft: { items: [{ code: "BOX-02", qty: 60 }, { code: "BOX-03", qty: 40 }] },
    });
    const dup = await chat("ສັ່ງຊື້ BOX-11");
    expect(textOf(dup)).toContain("ມີໃບສັ່ງລໍຮັບຢູ່ແລ້ວ");
  });

  it("ອ່ານສະຕັອກບໍ່ໄດ້ → ຕອບຂໍ້ຄວາມລາວ ບໍ່ crash ບໍ່ມີບັດ", async () => {
    stockFails = true;
    try {
      const ev = await chat("ຂອງໃກ້ໝົດມີຫຍັງ");
      expect(ev.at(-1)).toEqual({ type: "done" });
      expect(cardsOf(ev)).toEqual([]);
      expect(textOf(ev)).not.toBe("");
    } finally {
      stockFails = false;
    }
  });

  it("ທຸກຄຳຕອບສະຕັອກ: meta rules ເປັນ event ທຳອິດ, chips ≥ 2, ຈົບ done", async () => {
    for (const q of ["ເບີກ BOX-01 5", "ເບີກກະດຸມດຳ", "ຂອງໃກ້ໝົດມີຫຍັງ", "BOX-01 ເຫຼືອຈັກອັນ", "ສັ່ງຊື້ BOX-02", "ສະຕັອກ"]) {
      const ev = await chat(q);
      expect(ev[0]).toMatchObject({ type: "meta", mode: "rules" });
      expect(chipsOf(ev).length).toBeGreaterThanOrEqual(2);
      expect(ev.at(-1)).toEqual({ type: "done" });
    }
  });
});

describe("ກົດ: ບໍ່ມີທາງທີ່ chat ຂຽນ stock/orders (grep ໂຄດ)", () => {
  function walk(d: string, out: string[] = []): string[] {
    for (const n of readdirSync(d)) {
      const p = path.join(d, n);
      if (statSync(p).isDirectory()) walk(p, out);
      else if (/\.(ts|tsx)$/.test(n)) out.push(p);
    }
    return out;
  }
  const FORBIDDEN = /addMovement|saveSettings|setStatus|getStockRepository|getOrderRepository|\.create\(|writeFile|fetch\(/;

  it("lib/chat ບໍ່ອ້າງ repository ຂຽນ / fetch / fs ຂຽນ (ອ່ານຜ່ານ StockPort ເທົ່ານັ້ນ)", () => {
    const root = path.join(process.cwd(), "lib", "chat");
    const bad = walk(root)
      .filter((p) => !p.endsWith(path.join("chat", "stream.ts"))) // ຝັ່ງ client ອ່ານ /api/chat
      .filter((p) => FORBIDDEN.test(readFileSync(p, "utf8")));
    expect(bad).toEqual([]);
  });

  it("app/api/chat ບໍ່ມີການຂຽນ stock/orders", () => {
    const root = path.join(process.cwd(), "app", "api", "chat");
    for (const p of walk(root)) expect(readFileSync(p, "utf8")).not.toMatch(FORBIDDEN);
  });

  it("ແຕ່ລະ tool ສະຕັອກເອີ້ນສະເພາະ forecast/alerts (ອ່ານ) — ນັບຜ່ານ port", async () => {
    calls.forecast = 0;
    calls.alerts = 0;
    await chat("ເບີກ BOX-01 20");
    await chat("ສັ່ງຊື້ BOX-01");
    expect(calls.forecast).toBeGreaterThan(0);
    expect(Object.keys(stock).sort()).toEqual(["alerts", "forecast"]);
  });
});

describe("round 5: ຊື່ບາງສ່ວນ + ໜ່ວຍ + ຄຳອ່ອນ + ເລກຄຳ + ໜ່ວຍຜິດ", () => {
  type Want = { kind: "in" | "out"; code: string; qty: number };
  const DRAFTS: [string, Want][] = [
    ["ເບີກກະດຸມແດງ ໒໐ ອັນ", { kind: "out", code: "BOX-12", qty: 20 }],
    ["ເບີກກະດຸມແດງ 20 ອັນ", { kind: "out", code: "BOX-12", qty: 20 }],
    ["ເບີກ ກະດຸມແດງ 20 ອັນ", { kind: "out", code: "BOX-12", qty: 20 }],
    ["ເບີກ ຊິບ YKK ໑໐ ເສັ້ນ", { kind: "out", code: "BOX-13", qty: 10 }],
    ["ເບີກ ຊິບ YKK 10 ເສັ້ນ", { kind: "out", code: "BOX-13", qty: 10 }],
    ["ຮັບ ນັອດ M6 ໑໐໐ ອັນ", { kind: "in", code: "BOX-03", qty: 100 }],
    ["ຮັບ ນັອດ M6 100 ອັນ", { kind: "in", code: "BOX-03", qty: 100 }],
    ["ຮັບ BOX-02 ໑໐", { kind: "in", code: "BOX-02", qty: 10 }],
    ["ເອົາເຂັມຈັກຫຍິບອອກ 5 ອັນ", { kind: "out", code: "BOX-14", qty: 5 }],
    ["ເພີ່ມ BOX-09 ເຂົ້າສາງ 30 ແຜ່ນ", { kind: "in", code: "BOX-09", qty: 30 }],
    ["ເບີກ BOX-01 ສິບ", { kind: "out", code: "BOX-01", qty: 10 }],
    ["ເບີກ BOX-01 ຊາວອັນ", { kind: "out", code: "BOX-01", qty: 20 }],
    ["ເບີກ BOX-01 ສາມສິບຫ້າ", { kind: "out", code: "BOX-01", qty: 35 }],
    ["ເບີກ BOX-01 ໜຶ່ງຮ້ອຍ", { kind: "out", code: "BOX-01", qty: 100 }],
  ];
  for (const [q, w] of DRAFTS) {
    it(`"${q}" → ຮ່າງ ${w.kind} ${w.code} ${w.qty}`, async () => {
      const ev = await chat(q);
      expect(cardsOf(ev)[0]).toMatchObject({
        kind: "movement_draft",
        draft: { code: w.code, kind: w.kind, qty: w.qty },
      });
    });
  }

  it('"ຮັບຊາບ" / "ຮັບຂອງແລ້ວ" ບໍ່ກາຍເປັນຮ່າງຮັບເຂົ້າ', async () => {
    expect(cardsOf(await chat("ຮັບຊາບ"))).toEqual([]);
    expect(cardsOf(await chat("ຮັບຊາບ BOX-01 5"))).not.toContainEqual(expect.objectContaining({ kind: "movement_draft" }));
  });

  it('"ສັ່ງຊື້ ກະດຸມແດງ ໕໐ ອັນ" / "ສັ່ງ BOX-04 ຈຳນວນ 100" → ຮ່າງສະເພາະກ່ອງນັ້ນ (ບໍ່ແມ່ນລາຍການໃກ້ໝົດ)', async () => {
    const a = await chat("ສັ່ງຊື້ ກະດຸມແດງ ໕໐ ອັນ");
    expect(cardsOf(a)[0]).toMatchObject({ kind: "order_draft", draft: { items: [{ code: "BOX-12", qty: 50 }] } });
    const b = await chat("ສັ່ງ BOX-03 ຈຳນວນ 100");
    expect(cardsOf(b)[0]).toMatchObject({ kind: "order_draft", draft: { items: [{ code: "BOX-03", qty: 100 }] } });
  });

  it("ສັ່ງຊື້ຊື່ທີ່ຫາບໍ່ເຫັນ → ບອກວ່າບໍ່ພົບ ບໍ່ຂໍ້ສະເໜີລາຍການໃກ້ໝົດແທນ", async () => {
    const ev = await chat("ສັ່ງຊື້ ຂອງປະຫຼາດ ໕໐ ອັນ");
    expect(cardsOf(ev)).toEqual([]);
    expect(textOf(ev)).toContain("ບໍ່ພົບກ່ອງຊື່");
  });

  it("ໜ່ວຍບໍ່ກົງ (ແມັດ vs ອັນ) → ເຕືອນໃນຂໍ້ຄວາມ + ບັດ typedUnit (ບໍ່ລະເລີຍງຽບ)", async () => {
    const ev = await chat("ເບີກ BOX-01 5 ແມັດ");
    expect(textOf(ev)).toContain("ບໍ່ກົງກັບໜ່ວຍ");
    expect(cardsOf(ev)[0]).toMatchObject({ kind: "movement_draft", typedUnit: "ແມັດ" });
    const ok = await chat("ເບີກ BOX-01 5 ອັນ");
    expect((cardsOf(ok)[0] as { typedUnit?: string }).typedUnit).toBeUndefined();
  });

  it("ເລກຕິດລົບ → ບອກວ່າຕິດລົບບໍ່ໄດ້ (ບໍ່ຖາມຈຳນວນເງົ້າ)", async () => {
    const ev = await chat("ເບີກ BOX-01 -5");
    expect(cardsOf(ev)).toEqual([]);
    expect(textOf(ev)).toContain("ຕິດລົບ");
  });

  it('"ສະຕັອກທັງໝົດ" → ລາຍການສະຕັອກ (forecast) ບໍ່ແມ່ນ alerts; "ສາຍໄຟ ໃກ້ໝົດບໍ" → ສະເພາະສາຍໄຟ', async () => {
    const all = await chat("ສະຕັອກທັງໝົດ");
    expect(cardsOf(all)[0]).toMatchObject({ kind: "forecast" });
    expect((cardsOf(all)[0] as { items: unknown[] }).items.length).toBeGreaterThan(2);
    const one = await chat("ສາຍໄຟ ໃກ້ໝົດບໍ");
    expect(cardsOf(one)[0]).toMatchObject({ kind: "forecast", items: [{ code: "BOX-02" }] });
  });

  it('ຕອບເລກຄຳ "ສິບ" ຫຼັງຖາມຈຳນວນ → ຮ່າງ', async () => {
    const ev = await chat("ເບີກກະດຸມແດງ", "ຈັກອັນ?", "ສິບ ອັນ");
    expect(cardsOf(ev)[0]).toMatchObject({ draft: { code: "BOX-12", qty: 10 } });
  });
});

describe("round 6: N1–N6", () => {
  it("N2: ສອງກ່ອງໃນປະໂຫຍກ (ຊື່ + ລະຫັດ) → ຖາມເລືອກກ່ອງ ບໍ່ເອົາເລກຂອງກ່ອງໜຶ່ງໄປໃສ່ອີກກ່ອງ", async () => {
    for (const q of ["ເບີກ ນັອດ M6 10 ອັນ ແລະ BOX-02 5", "ເບີກ BOX-01 20 ແລະ BOX-02 5"]) {
      const ev = await chat(q);
      expect(cardsOf(ev)).toEqual([]);
      const sends = chipsOf(ev).map((c) => c.send);
      expect(sends.filter((x) => x?.startsWith("ເບີກ BOX-")).length).toBe(2);
      expect(sends).toContain("ເບີກ BOX-02");
    }
  });

  it("N1: ເລກຄຳຕິດຫຼັງຊື່ກ່ອງ", async () => {
    for (const [q, code, qty] of [
      ["ເບີກ ນັອດ ສິບ ອັນ", "BOX-03", 10],
      ["ເບີກ ນັອດ ສິບ", "BOX-03", 10],
      ["ເບີກ ກະດຸມດຳ ຊາວອັນ", "BOX-01", 20],
      ["ເບີກ ກະດຸມດຳ ຊາວ ອັນ", "BOX-01", 20],
    ] as const) {
      const ev = await chat(q);
      expect(cardsOf(ev)[0]).toMatchObject({ kind: "movement_draft", draft: { code, qty } });
    }
  });

  it("N3: ໃບສັ່ງຊື້ → ພາໄປ /orders ບໍ່ບອກວ່າບໍ່ພົບກ່ອງ", async () => {
    for (const q of ["ໃບສັ່ງຊື້ຄ້າງຢູ່ບໍ", "ເບິ່ງໃບສັ່ງຊື້"]) {
      const ev = await chat(q);
      expect(textOf(ev)).not.toContain("ບໍ່ພົບ");
      expect(cardsOf(ev)).toEqual([]);
      expect(chipsOf(ev).some((c) => c.href === "/orders")).toBe(true);
    }
    // ມີກ່ອງ + ຈຳນວນ ຍັງເປັນຮ່າງສັ່ງຊື້
    expect(cardsOf(await chat("ສັ່ງຊື້ BOX-03 100"))[0]).toMatchObject({ kind: "order_draft" });
  });

  it("N4: ສັ່ງຊື້ + ຊື່ທີ່ບໍ່ມີ → ບອກວ່າບໍ່ພົບ ບໍ່ຮ່າງ 3 ລາຍການ", async () => {
    const ev = await chat("ສັ່ງຊື້ ບໍ່ມີກ່ອງນີ້ 10 ອັນ");
    expect(cardsOf(ev)).toEqual([]);
    expect(textOf(ev)).toContain("ບໍ່ພົບ");
  });

  it("N5: ຈຳນວນກ່ອນກ່ອງ — ຮັບ 20 ອັນ → (ຖາມກ່ອງ) → BOX-03 → ຮ່າງຮັບເຂົ້າ 20", async () => {
    const ask = await chat("ຮັບ 20 ອັນ");
    expect(cardsOf(ask)).toEqual([]);
    expect(textOf(ask)).toContain("ຈະຮັບເຂົ້າກ່ອງໃດ");
    const ev = await chat("ຮັບ 20 ອັນ", textOf(ask), "BOX-03");
    expect(cardsOf(ev)[0]).toMatchObject({ draft: { code: "BOX-03", kind: "in", qty: 20 } });
    const out = await chat("ເບີກ 20 ອັນ", "ຈະເບີກກ່ອງໃດ?", "ກະດຸມດຳ");
    expect(cardsOf(out)[0]).toMatchObject({ draft: { code: "BOX-01", kind: "out", qty: 20 } });
    // "BOX-03 ຢູ່ໃສ" ຍັງເປັນການຊອກກ່ອງ ບໍ່ແມ່ນຕໍ່ຮ່າງ
    const find = await chat("ຮັບ 20 ອັນ", "ຈະຮັບເຂົ້າກ່ອງໃດ?", "BOX-03 ຢູ່ໃສ");
    expect(cardsOf(find)[0]).toMatchObject({ kind: "box" });
  });

  it("N6: ທົດສະນິຍົມກັບໜ່ວຍເຕັມ (ອັນ) → ປະຕິເສດ ບໍ່ຮ່າງ; ສັ່ງຊື້ກໍເຊັ່ນກັນ", async () => {
    const ev = await chat("ເບີກ BOX-01 20.5");
    expect(cardsOf(ev)).toEqual([]);
    expect(textOf(ev)).toContain("ຈຳນວນເຕັມ");
    const o = await chat("ສັ່ງຊື້ BOX-03 2.5");
    expect(cardsOf(o)).toEqual([]);
    expect(textOf(o)).toContain("ຈຳນວນເຕັມ");
    const t = await run("draft_stock_movement", { code: "BOX-01", kind: "out", qty: 1.5 });
    expect(ok(t).output).toMatchObject({ status: "not_whole", unit: "ອັນ" });
  });
});
