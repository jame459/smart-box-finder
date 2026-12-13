import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/boxes/[code]/route";
import { findSlotForBox } from "@/lib/slotLookup";
import { resetSlotsCache } from "@/lib/slots";
import { getBoxRepository } from "@/lib/storage";
import type { SlotView } from "@/lib/types";

vi.mock("server-only", () => ({}));

let dir = "";
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "sbf-boxcode-"));
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "boxes.json"));
  vi.stubEnv("SLOT_SOURCE", "");
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => resetSlotsCache());

function call(code: string) {
  return GET(new Request(`http://localhost/api/boxes/${encodeURIComponent(code)}`), {
    params: Promise.resolve({ code }),
  } as never);
}

describe("GET /api/boxes/[code] — slot ຈິງຈາກ SlotSource", () => {
  it("ກ່ອງທີ່ box_id ກົງກັບຊ່ອງ (mock BOX-02 = ຊ່ອງ 2 ກຳລັງຊອກ) → slot 2 + ສະຖານະ + source mock", async () => {
    await getBoxRepository().create({ code: "BOX-02", name: "ກະດຸມດຳ" });
    const res = await call("BOX-02");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      box: { code: "BOX-02", name: "ກະດຸມດຳ" },
      slot: 2,
      slotStatus: "finding",
      slotSource: "mock",
    });
  });

  it("ຄົ້ນດ້ວຍຕົວພິມນ້ອຍ (box-02) ພົບກ່ອງ BOX-02 ແລະ ຈັບຄູ່ຊ່ອງ 2 — ລະຫັດໃນ response ຕາມທີ່ລົງທະບຽນ", async () => {
    await getBoxRepository().create({ code: "BOX-02", name: "ກະດຸມດຳ" });
    const body = await (await call("box-02")).json();
    expect(body.box.code).toBe("BOX-02");
    expect(body.slot).toBe(2);
    expect(body.slotReadable).toBe(true);
  });

  it("ກ່ອງລົງທະບຽນແລ້ວ ແຕ່ບໍ່ມີໃນຊັ້ນວາງ → slot null", async () => {
    await getBoxRepository().create({ code: "NOT-ON-SHELF", name: "ຊິບ" });
    const body = await (await call("NOT-ON-SHELF")).json();
    expect(body.slot).toBeNull();
    expect(body.slotStatus).toBeNull();
    expect(body.slotReadable).toBe(true); // ອ່ານຊັ້ນວາງໄດ້ ແຕ່ກ່ອງບໍ່ຢູ່ — ຕ່າງຈາກ "ອ່ານບໍ່ໄດ້"
    expect(body.box.code).toBe("NOT-ON-SHELF");
  });

  it("ບໍ່ມີກ່ອງ → 404; ລະຫັດຜິດ → 400", async () => {
    expect((await call("NOPE-1")).status).toBe(404);
    expect((await call("bad code")).status).toBe(400);
  });

  it("env ຊ່ອງຜິດ → ຍັງຕອບກ່ອງໄດ້ (slot null) ແຕ່ບອກວ່າອ່ານຊັ້ນວາງບໍ່ໄດ້ (slotReadable=false) ບໍ່ແມ່ນ 500", async () => {
    vi.stubEnv("SLOT_SOURCE", "bogus");
    try {
      const res = await call("BOX-02");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.slot).toBeNull();
      expect(body.slotReadable).toBe(false);
    } finally {
      vi.stubEnv("SLOT_SOURCE", "");
    }
  });
});

describe("findSlotForBox", () => {
  const mk = (slot: number, box_id?: string): SlotView =>
    ({
      slot,
      status: "occupied",
      source: "sensorclouds",
      snapshot: box_id ? { box_id } : null,
    }) as unknown as SlotView;
  it("ຕົງຕົວພິມມາກ່ອນ ແລ້ວເລືອກຊ່ອງນ້ອຍສຸດ", () => {
    const slots = [mk(3, "A"), mk(1, "A"), mk(2, "a")];
    expect(findSlotForBox(slots, "A")?.slot).toBe(1);
    expect(findSlotForBox(slots, "a")?.slot).toBe(2);
    expect(findSlotForBox(slots, "B")).toBeNull();
  });
  it("ບໍ່ມີຕົງຕົວພິມ → ຈັບຄູ່ແບບບໍ່ສົນຕົວພິມ (ຊ່ອງນ້ອຍສຸດ)", () => {
    const slots = [mk(3, "Box-01"), mk(2, "BOX-01")];
    expect(findSlotForBox(slots, "box-01")?.slot).toBe(2);
    expect(findSlotForBox(slots, "BOX-02")).toBeNull();
  });
});
