// ແກ້ບັ໊ກຮອບທີ 1 ຂອງ ChatBot (TEST_REPORT ຂໍ້ 1–6)
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getMovements, POST as postMovement } from "@/app/api/stock/movements/route";
import { formatDateTime } from "@/lib/format";
import { config, proxy } from "@/proxy";
import { runOutText, stockStatusView } from "@/lib/stock/display";
import { getBoxRepository } from "@/lib/storage";

vi.mock("server-only", () => ({}));

describe("ຂໍ້ 1 formatDateTime ເປັນ DD/MM/YYYY HH:mm ເວລາວຽງຈັນ", () => {
  it("ປ່ຽນເປັນ UTC+7 ແລະ ບໍ່ມີຊື່ເດືອນອັງກິດ", () => {
    expect(formatDateTime("2026-12-12T07:30:00.000Z")).toBe("12/12/2026 14:30");
    // ຂ້າມເຂດມື້: 20:00Z = 03:00 ຂອງມື້ຕໍ່ໄປ
    expect(formatDateTime("2026-12-31T20:00:00Z")).toBe("01/01/2027 03:00");
    expect(formatDateTime("2026-03-05T00:05:00Z")).toBe("05/03/2026 07:05");
    expect(formatDateTime("2026-12-12T07:30:00Z")).not.toMatch(/[A-Za-z]/);
  });
  it("ຄ່າເສຍ → —", () => {
    expect(formatDateTime("not-a-date")).toBe("—");
  });
});

describe("ຂໍ້ 2 proxy ຄອບຄຸມ /stock ແລະ /api/stock", () => {
  it("matcher ມີ 4 ເສັ້ນທາງ", () => {
    expect(config.matcher).toEqual(
      expect.arrayContaining(["/boxes/:path*", "/api/boxes/:path*", "/stock/:path*", "/api/stock/:path*"]),
    );
  });
  it("URL % ພັງ ຂອງໜ້າ → redirect (ບໍ່ແມ່ນ 500)", () => {
    const res = proxy(new NextRequest("http://localhost/stock/%E0%A0"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/stock/%20");
  });
  it("URL % ພັງ ຂອງ API → 400 JSON", async () => {
    const res = proxy(new NextRequest("http://localhost/api/stock/settings/%E0%A0"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
  });
  it("URL ປົກກະຕິຜ່ານ", () => {
    const res = proxy(new NextRequest("http://localhost/stock/BOX-01"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("ຂໍ້ 3 + 6 ການສະແດງສະຖານະ / ວັນໝົດ", () => {
  it("ok + confidence none → unknown (ບໍ່ແມ່ນ ພໍໃຊ້)", () => {
    expect(stockStatusView({ status: "ok", confidence: "none" })).toBe("unknown");
    expect(stockStatusView({ status: "ok", confidence: "low" })).toBe("ok");
    expect(stockStatusView({ status: "out", confidence: "none" })).toBe("out");
    expect(stockStatusView({ status: "ordered", confidence: "none" })).toBe("ordered");
  });
  it("runOutText: ປົກກະຕິ = DD/MM/YYYY, > 365 ມື້ = > 1 ປີ, ໝົດແລ້ວ/ບໍ່ມີ = null", () => {
    expect(runOutText({ runOutDate: "2026-12-17", daysLeft: 3.4, status: "low" })).toBe("17/12/2026");
    expect(runOutText({ runOutDate: "2027-12-14", daysLeft: 365, status: "ok" })).toBe("14/12/2027");
    expect(runOutText({ runOutDate: "2402-01-01", daysLeft: 365.01, status: "ok" })).toBe("> 1 ປີ");
    expect(runOutText({ runOutDate: "2026-12-14", daysLeft: 0, status: "out" })).toBeNull();
    expect(runOutText({ runOutDate: null, daysLeft: null, status: "ok" })).toBeNull();
  });
});

describe("ຂໍ້ 4 + 5 API movements", () => {
  let dir = "";
  beforeAll(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "sbf-r1fix-"));
    mkdirSync(path.join(dir, "data"), { recursive: true });
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "boxes.json"));
    vi.stubEnv("STOCK_DATA_MODE", "");
    await getBoxRepository().create({ code: "BOX-01", name: "ກະດຸມດຳ" });
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("limit ຜິດ → ຂໍ້ຄວາມເລື່ອງ limit (ບໍ່ແມ່ນ JSON ຜິດ)", async () => {
    for (const bad of ["0", "-1", "501", "abc", "1.5"]) {
      const res = await getMovements(new Request(`http://localhost/api/stock/movements?limit=${bad}`));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.field).toBe("limit");
      expect(body.error).toContain("limit");
      expect(body.error).not.toContain("JSON");
    }
  });

  it("note ທີ່ມີ control char ຖືກລ້າງກ່ອນບັນທຶກ", async () => {
    const res = await postMovement(
      new Request("http://localhost/api/stock/movements", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": "r1fix-key-000001" },
        body: JSON.stringify({
          code: "BOX-01",
          kind: "adjust",
          qty: 10,
          note: "\u0000ນັບ\u0007ເລີ່ມຕົ້ນ‮",
          recordedBy: "\u0000ສົມໃຈ",
        }),
      }),
    );
    expect(res.status).toBe(201);
    const { movement } = await res.json();
    expect(movement.note).toBe("ນັບເລີ່ມຕົ້ນ");
    expect(movement.recordedBy).toBe("ສົມໃຈ");
  });

  it("note ມີແຕ່ control char → ບໍ່ບັນທຶກ note", async () => {
    const res = await postMovement(
      new Request("http://localhost/api/stock/movements", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": "r1fix-key-000002" },
        body: JSON.stringify({ code: "BOX-01", kind: "in", qty: 1, note: "\u0000\u0001" }),
      }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).movement.note).toBeUndefined();
  });
});
