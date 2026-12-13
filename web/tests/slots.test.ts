import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readSlotConfig } from "@/lib/env";
import { getSlots, resetSlotsCache } from "@/lib/slots";
import { pickLatestSlot } from "@/lib/slots/sensorclouds";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

// server-only ໂຍນ error ເມື່ອ import ນອກ server — ໃນ test ປ່ຽນເປັນຫວ່າງ
vi.mock("server-only", () => ({}));

const FIXTURE_DIR = path.join(__dirname, "fixtures");
function fixture(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(FIXTURE_DIR, `${name}.json`), "utf8"));
}

// ===== API Sensorclouds ປອມ (ໃນເຄື່ອງ) =====
const TEST_KEY = "test-secret-key-do-not-leak";
type FakeBehavior = {
  latest: () => unknown;
  history: () => unknown;
  hang?: boolean;
};
let behavior: FakeBehavior;
let calls: { path: string; key: string | undefined }[] = [];
let server: http.Server;
let baseUrl = "";

beforeAll(async () => {
  server = http.createServer((req, res) => {
    calls.push({ path: req.url ?? "", key: req.headers["x-api-key"] as string | undefined });
    if (behavior.hang) return; // ບໍ່ຕອບ (ທົດສອບ timeout)
    const url = req.url ?? "";
    const body = url.includes("/latest")
      ? behavior.latest()
      : url.includes("/history")
        ? behavior.history()
        : null;
    if (body === null) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const tmpDirs: string[] = [];
beforeAll(() => {
  const dir = mkdtempSync(path.join(tmpdir(), "sbf-slots-"));
  tmpDirs.push(dir);
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "boxes.json"));
});
afterAll(() => {
  tmpDirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
  vi.unstubAllEnvs();
});

function autoEnv() {
  vi.stubEnv("SLOT_SOURCE", "auto");
  vi.stubEnv("SENSORCLOUDS_BASE_URL", baseUrl);
  vi.stubEnv("SENSORCLOUDS_API_KEY", TEST_KEY);
  vi.stubEnv("SENSORCLOUDS_SLOT1_DEVICE_ID", "dev-1");
}

beforeEach(() => {
  resetSlotsCache();
  calls = [];
  behavior = { latest: () => ({}), history: () => ({}) };
  vi.stubEnv("SLOT_SOURCE", "");
  vi.stubEnv("SENSORCLOUDS_BASE_URL", "");
  vi.stubEnv("SENSORCLOUDS_API_KEY", "");
  vi.stubEnv("SENSORCLOUDS_SLOT1_DEVICE_ID", "");
});
afterEach(() => {
  // ລ້າງສະເພາະຄ່າ Sensorclouds (ຮັກສາ BOX_JSON_FILE)
});

describe("readSlotConfig", () => {
  it("ຄ່າເລີ່ມຕົ້ນ = mock, ບໍ່ມີ sensorclouds", () => {
    expect(readSlotConfig({})).toEqual({ kind: "mock", sensorclouds: null });
  });
  it("auto ແຕ່ຕັ້ງຄ່າບໍ່ຄົບ → sensorclouds null", () => {
    expect(readSlotConfig({ SLOT_SOURCE: "auto", SENSORCLOUDS_BASE_URL: "https://x/api/v1" }).sensorclouds).toBeNull();
  });
  it("auto + ຄົບ → ມີຄ່າ (ຕັດ / ທ້າຍ)", () => {
    const c = readSlotConfig({
      SLOT_SOURCE: "auto",
      SENSORCLOUDS_BASE_URL: "https://x/api/v1/",
      SENSORCLOUDS_API_KEY: "k",
      SENSORCLOUDS_SLOT1_DEVICE_ID: "d",
    });
    expect(c.sensorclouds).toEqual({ baseUrl: "https://x/api/v1", apiKey: "k", deviceId: "d" });
  });
  it("SLOT_SOURCE ແປກ / BASE_URL ຜິດຮູບແບບ → error ຊັດເຈນ", () => {
    expect(() => readSlotConfig({ SLOT_SOURCE: "abc" })).toThrow(/SLOT_SOURCE="abc"/);
    expect(() =>
      readSlotConfig({
        SLOT_SOURCE: "auto",
        SENSORCLOUDS_BASE_URL: "ບໍ່ແມ່ນ url",
        SENSORCLOUDS_API_KEY: "k",
        SENSORCLOUDS_SLOT1_DEVICE_ID: "d",
      }),
    ).toThrow(/SENSORCLOUDS_BASE_URL/);
  });
});

describe("getSlots: mock (ຄ່າເລີ່ມຕົ້ນ)", () => {
  it("ຕອບ 6 ຊ່ອງ ທັງໝົດ source=mock + reason ລາວ", async () => {
    const r = await getSlots();
    expect(r.slots.map((s) => s.slot)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.slots.every((s) => s.source === "mock")).toBe(true);
    expect(r.slots.every((s) => typeof s.reason === "string" && s.reason.length > 0)).toBe(true);
    expect(r.slots[0].reason).toBe(TEXT.slots.mockMode);
    expect(r.slots[1].reason).toBe(TEXT.slots.noHardware);
    expect(r.stale).toBe(false);
    expect(Number.isNaN(Date.parse(r.fetchedAt))).toBe(false);
  });

  it("ສະຖານະຫຼາກຫຼາຍ ແລະ ຄ່າຄົງທີ່ (ບໍ່ສຸ່ມ)", async () => {
    const a = await getSlots();
    resetSlotsCache();
    const b = await getSlots();
    const statuses = a.slots.map((s) => s.status);
    expect(statuses).toEqual(["wrong", "finding", "occupied", "occupied", "empty", "missing"]);
    expect(b.slots.map((s) => s.status)).toEqual(statuses);
  });

  it("SLOT_SOURCE=auto ແຕ່ບໍ່ມີ env → ທັງ 6 mock + reason ບໍ່ໄດ້ຕັ້ງຄ່າ", async () => {
    vi.stubEnv("SLOT_SOURCE", "auto");
    const r = await getSlots();
    expect(r.slots.every((s) => s.source === "mock")).toBe(true);
    expect(r.slots[0].reason).toBe(TEXT.slots.notConfigured);
    expect(calls).toHaveLength(0);
  });

  it("ຈັບຄູ່ box_id ກັບກ່ອງທີ່ລົງທະບຽນ", async () => {
    await getBoxRepository().create({ code: "BOX-01", name: "ກະດຸມດຳ" });
    const r = await getSlots();
    expect(r.slots[0].box?.name).toBe("ກະດຸມດຳ");
    expect(r.slots[1].box).toBeNull(); // BOX-02 ຍັງບໍ່ລົງທະບຽນ
    expect(r.slots[4].box).toBeNull(); // ຊ່ອງ 5 ບໍ່ມີ box_id
  });
});

describe("getSlots: sensorclouds (API ປອມ)", () => {
  it("latest = snapshot → ຊ່ອງ 1 source=sensorclouds ສະຖານະຖືກ; ຊ່ອງ 2–6 ຍັງ mock", async () => {
    autoEnv();
    behavior.latest = () => ({ data: { ...fixture("snapshot-wrong"), timestamp: new Date().toISOString() } });
    const r = await getSlots();
    expect(r.slots[0].source).toBe("sensorclouds");
    expect(r.slots[0].status).toBe("wrong");
    expect(r.slots[0].reason).toBeUndefined();
    expect(r.slots.slice(1).every((s) => s.source === "mock")).toBe(true);
    expect(r.stale).toBe(false);
    expect(calls.map((c) => c.path)).toEqual(["/api/v1/telemetry/devices/dev-1/latest"]);
  });

  it("latest = event → ໄປ history ແລ້ວໄດ້ slot", async () => {
    autoEnv();
    behavior.latest = () => ({ payload: fixture("event-removed"), time: new Date().toISOString() });
    behavior.history = () => ({
      items: [
        { timestamp: new Date(Date.now() - 20_000).toISOString(), payload: fixture("snapshot-idle-registered") },
        { timestamp: new Date(Date.now() - 10_000).toISOString(), payload: fixture("event-placed") },
        { timestamp: new Date(Date.now() - 5_000).toISOString(), payload: JSON.stringify(fixture("snapshot-find")) },
      ],
    });
    const r = await getSlots();
    expect(r.slots[0].source).toBe("sensorclouds");
    expect(r.slots[0].status).toBe("finding"); // slot ລ່າສຸດ (ຂ້າມ event)
    expect(calls.map((c) => c.path)).toEqual([
      "/api/v1/telemetry/devices/dev-1/latest",
      "/api/v1/telemetry/devices/dev-1/history?timeRange=-1h",
    ]);
  });

  it("latest = diagnostic ແລະ history ບໍ່ມີ slot → mock + reason ລາວ + stale", async () => {
    autoEnv();
    behavior.latest = () => fixture("diagnostic");
    behavior.history = () => [fixture("event-removed"), fixture("diagnostic")];
    const r = await getSlots();
    expect(r.slots[0].source).toBe("mock");
    expect(r.slots[0].reason).toContain(TEXT.slots.noSlotRecord);
    expect(r.stale).toBe(true);
    expect(r.slots).toHaveLength(6);
  });

  it("snapshot ເກົ່າ > 90 ວິ → offline", async () => {
    autoEnv();
    behavior.latest = () => ({
      ...fixture("snapshot-ok"),
      timestamp: new Date(Date.now() - 120_000).toISOString(),
    });
    const r = await getSlots();
    expect(r.slots[0].source).toBe("sensorclouds");
    expect(r.slots[0].status).toBe("offline");
  });

  it("HTTP 401 / JSON ເສຍ → 200 mock (ບໍ່ throw)", async () => {
    autoEnv();
    behavior.latest = () => null; // 404
    const r = await getSlots();
    expect(r.slots[0].source).toBe("mock");
    expect(r.slots[0].reason).toContain(TEXT.slots.unreachable);
    expect(r.stale).toBe(true);
  });

  it("BASE_URL ຕໍ່ບໍ່ໄດ້ → mock ພາຍໃນ 7 ວິ", async () => {
    autoEnv();
    vi.stubEnv("SENSORCLOUDS_BASE_URL", "http://127.0.0.1:1/api/v1");
    const t0 = Date.now();
    const r = await getSlots();
    expect(Date.now() - t0).toBeLessThan(7000);
    expect(r.slots[0].source).toBe("mock");
    expect(r.slots).toHaveLength(6);
  });

  it("server ຄ້າງບໍ່ຕອບ → timeout 5 ວິ ແລ້ວ mock (≤ 7 ວິ)", async () => {
    autoEnv();
    behavior.hang = true;
    const t0 = Date.now();
    const r = await getSlots();
    const took = Date.now() - t0;
    behavior.hang = false;
    expect(took).toBeLessThan(7000);
    expect(took).toBeGreaterThanOrEqual(4500);
    expect(r.slots[0].source).toBe("mock");
    expect(r.stale).toBe(true);
  }, 15_000);

  it("20 request ພາຍໃນ 5 ວິ → API ປອມຖືກເອີ້ນ ≤ 2 ຄັ້ງ", async () => {
    autoEnv();
    behavior.latest = () => fixture("snapshot-ok");
    await Promise.all(Array.from({ length: 10 }, () => getSlots()));
    for (let i = 0; i < 10; i++) await getSlots();
    expect(calls.length).toBeLessThanOrEqual(2);
  });

  it("ສົ່ງ key ໃນ header X-API-Key ແຕ່ key ບໍ່ຢູ່ໃນ response", async () => {
    autoEnv();
    behavior.latest = () => fixture("snapshot-ok");
    const r = await getSlots();
    expect(calls[0].key).toBe(TEST_KEY);
    const text = JSON.stringify(r);
    expect(text).not.toContain(TEST_KEY);
    expect(text).not.toContain("127.0.0.1");
  });
});

describe("pickLatestSlot (ຮູບແບບ JSON ຍືດຍຸ່ນ)", () => {
  it("ຮັບ snapshot ຊ້ອນໃນ data/payload/array ແລະ string JSON; ອ່ານເວລາ epoch ໄດ້", () => {
    const snap = fixture("snapshot-ok");
    const shapes: unknown[] = [
      snap,
      { data: snap },
      { data: { payload: snap } },
      [{ payload: JSON.stringify(snap) }],
      { items: [{ ts: 1_700_000_000, payload: snap }] },
    ];
    for (const s of shapes) {
      expect(pickLatestSlot(s)?.snapshot.state).toBe("OK");
    }
    expect(pickLatestSlot({ items: [{ ts: 1_700_000_000, payload: snap }] })?.at).toBe(
      new Date(1_700_000_000_000).toISOString(),
    );
  });
  it("ບໍ່ມີ slot / ຂໍ້ມູນແປກ → null (ບໍ່ throw)", () => {
    for (const s of [null, undefined, 5, "x", [], {}, { kind: "event" }, [fixture("diagnostic")]]) {
      expect(pickLatestSlot(s)).toBeNull();
    }
  });
});
