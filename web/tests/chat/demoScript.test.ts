import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as postOrder } from "@/app/api/orders/route";
import { GET as getStock } from "@/app/api/stock/route";
import { POST as postMovement } from "@/app/api/stock/movements/route";
import type { ChatCard, ChatEvent, ChatMessage } from "@/lib/chat/events";
import { rulesModel } from "@/lib/chat/rules";

vi.mock("server-only", () => ({}));

// ===== C19: ທຸກປະໂຫຍກໃນ docs/frontend/DEMO_SCRIPT.md ຕ້ອງເຮັດວຽກກັບຂໍ້ມູນເດໂມຈິງ (seed ຈິງ ໃນໂຟນເດີຊົ່ວຄາວ) =====
// ໂໝດ rules ເທົ່ານັ້ນ (ບໍ່ຍິງ Gemini); ຂັ້ນ "ຢືນຢັນ" ຈຳລອງດ້ວຍການເອີ້ນ REST ດຽວກັບປຸ່ມໃນບັດ
let dir = "";
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "sbf-demo-script-"));
  mkdirSync(path.join(dir, "data"), { recursive: true });
  execFileSync("node", [path.join(process.cwd(), "scripts", "seed-demo-stock.mjs"), "--reset"], {
    cwd: dir,
    stdio: "ignore",
  });
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("STOCK_DATA_MODE", "demo");
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "demo", "boxes.json"));
  vi.stubEnv("STOCK_REQUIRE_RECORDER", "false");
  vi.stubEnv("SLOT_SOURCE", "mock");
  vi.stubEnv("CHAT_PROVIDER", "rules");
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

async function chat(...turns: string[]): Promise<ChatEvent[]> {
  const history: ChatMessage[] = turns.map((content, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content }));
  const out: ChatEvent[] = [];
  for await (const e of rulesModel.run({ history })) out.push(e);
  return out;
}
const textOf = (ev: ChatEvent[]) => ev.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta).join("");
const cardsOf = (ev: ChatEvent[]): ChatCard[] => ev.filter((e) => e.type === "card").map((e) => (e as { card: ChatCard }).card);
const json = (r: Response) => r.json() as Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
const quantityOf = async (code: string) => {
  const b = await json(await getStock(new Request("http://localhost/api/stock") as never));
  return b.items.find((i: { code: string }) => i.code === code)?.quantity as number;
};

describe("DEMO_SCRIPT: 7 ຂັ້ນ ເຮັດວຽກຈິງກັບຂໍ້ມູນເດໂມ", () => {
  it("ຂັ້ນ 1: ສະບາຍດີ → ທັກທາຍ + chips", async () => {
    const ev = await chat("ສະບາຍດີ");
    expect(textOf(ev)).toContain("ສະບາຍດີ");
    expect(ev.find((e) => e.type === "chips")).toBeTruthy();
  });

  it("ຂັ້ນ 2: ກະດຸມດຳຢູ່ໃສ → ບັດກ່ອງ BOX-01 ຢູ່ຊ່ອງ 1 (ຈຳລອງ)", async () => {
    const ev = await chat("ກະດຸມດຳຢູ່ໃສ");
    expect(cardsOf(ev)[0]).toMatchObject({ kind: "box", box: { code: "BOX-01" }, slot: 1, slotSource: "mock" });
    expect(textOf(ev)).toContain("ຊ່ອງ 1");
    expect(textOf(ev)).toContain("ຈຳລອງ");
  });

  it("ຂັ້ນ 3: ເບີກກະດຸມດຳ ໒໐ ອັນ → ຮ່າງ → ຢືນຢັນ (REST) → ຄົງເຫຼືອຫຼຸດ 20", async () => {
    const before = await quantityOf("BOX-01");
    const ev = await chat("ເບີກກະດຸມດຳ ໒໐ ອັນ");
    const card = cardsOf(ev)[0] as Extract<ChatCard, { kind: "movement_draft" }>;
    expect(card).toMatchObject({ kind: "movement_draft", dataMode: "demo", draft: { code: "BOX-01", kind: "out", qty: 20 } });
    expect(await quantityOf("BOX-01")).toBe(before); // ຮ່າງ ບໍ່ບັນທຶກ
    const d = card.draft;
    const res = await postMovement(
      new Request("http://localhost/api/stock/movements", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": "demo-script-move-0001" },
        body: JSON.stringify({ code: d.code, kind: d.kind, qty: d.qty, unit: d.unit, via: "chat" }),
      }),
    );
    expect(res.status).toBe(201);
    expect(await quantityOf("BOX-01")).toBe(before - 20);
  });

  it("ຂັ້ນ 4: ຂອງໃກ້ໝົດມີຫຍັງ → ບັດແຈ້ງເຕືອນ; BOX-01 ເຫຼືອເທົ່າໃດ → ວັນໝົດ+ຄວາມໝັ້ນໃຈ; BOX-11 → ຍັງທຳນາຍບໍ່ໄດ້", async () => {
    const al = await chat("ຂອງໃກ້ໝົດມີຫຍັງ");
    expect(cardsOf(al)[0]).toMatchObject({ kind: "alerts" });
    expect((cardsOf(al)[0] as Extract<ChatCard, { kind: "alerts" }>).alerts.length).toBeGreaterThan(0);
    const ok = textOf(await chat("BOX-01 ຍັງເຫຼືອເທົ່າໃດ"));
    expect(ok).toContain("ໝົດປະມານ");
    expect(ok).toContain("ຄວາມໝັ້ນໃຈ");
    const none = textOf(await chat("BOX-11 ຍັງເຫຼືອເທົ່າໃດ"));
    expect(none).toContain("ຍັງທຳນາຍບໍ່ໄດ້");
    expect(none).not.toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });

  it("ຂັ້ນ 5: ສັ່ງຊື້ BOX-02 → ຮ່າງໃບສັ່ງ (suggestQty) → ຢືນຢັນ (REST) → ສ້າງໃບ", async () => {
    const ev = await chat("ສັ່ງຊື້ BOX-02");
    const card = cardsOf(ev)[0] as Extract<ChatCard, { kind: "order_draft" }>;
    expect(card).toMatchObject({ kind: "order_draft", draft: { items: [{ code: "BOX-02" }] } });
    expect(card.draft.items[0].qty).toBeGreaterThan(0);
    const res = await postOrder(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": "demo-script-order-0001" },
        body: JSON.stringify({ items: card.draft.items.map((i) => ({ code: i.code, qty: i.qty })) }),
      }),
    );
    expect(res.status).toBe(201);
  });

  it("ຂັ້ນ 6 (ບໍ່ມີ key = ໂໝດກົດ): ຄຳຖາມອິດສະຫຼະ → ບອກຕົງໆວ່າບໍ່ເຂົ້າໃຈ + chips (ບໍ່ເດົາ ບໍ່ມີບັດ)", async () => {
    const free = await chat("ອາທິດນີ້ຂອງຫຍັງຈະຂາດກ່ອນ?");
    expect(free[0]).toMatchObject({ type: "meta", mode: "rules" });
    expect(textOf(free)).toContain("ບໍ່ເຂົ້າໃຈ");
    expect(cardsOf(free)).toEqual([]);
    expect(free.find((e) => e.type === "chips")).toBeTruthy();
    expect(free.at(-1)).toEqual({ type: "done" });
  });
});
