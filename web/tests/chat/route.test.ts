import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/route";
import { GET as getStatus } from "@/app/api/chat/status/route";
import type { ChatEvent } from "@/lib/chat/events";
import { resetChatRuntime } from "@/lib/chat/runtime";
import { MAX_HISTORY, parseChatRequest } from "@/lib/chat/schema";
import { UNKNOWN_LOG_MAX_BYTES } from "@/lib/storage/chatUnknownLog";

vi.mock("server-only", () => ({}));

let dir = "";
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "sbf-chatroute-"));
  mkdirSync(path.join(dir, "data"), { recursive: true });
  writeFileSync(
    path.join(dir, "data", "boxes.json"),
    JSON.stringify({
      boxes: [{ code: "BOX-01", name: "ກະດຸມດຳ", createdAt: "2026-12-01T01:00:00.000Z" }],
    }),
  );
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "boxes.json"));
  vi.stubEnv("SLOT_SOURCE", "mock");
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  vi.stubEnv("CHAT_PROVIDER", "");
  vi.stubEnv("FAKE_FAIL", "");
  resetChatRuntime();
});

const post = (body: unknown, opts: { type?: string | null; raw?: string; ip?: string } = {}) => {
  const headers = new Headers({ "x-forwarded-for": opts.ip ?? "10.0.0.1" });
  if (opts.type !== null) headers.set("content-type", opts.type ?? "application/json");
  return POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers,
      body: opts.raw ?? JSON.stringify(body),
    }),
  );
};
const msgs = (...c: string[]) => ({ messages: c.map((content) => ({ role: "user", content })) });

async function events(res: Response): Promise<ChatEvent[]> {
  const text = await res.text();
  return text
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l) as ChatEvent);
}

describe("POST /api/chat (rules)", () => {
  it("200 application/x-ndjson ທຸກແຖວ parse ໄດ້ meta → … → done", async () => {
    const res = await post(msgs("BOX-01 ຢູ່ໃສ"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    const ev = await events(res);
    expect(ev[0]).toEqual({ type: "meta", mode: "rules", provider: "rules" });
    expect(ev.at(-1)).toEqual({ type: "done" });
    expect(ev.some((e) => e.type === "card")).toBe(true);
  });

  it("ບໍ່ແມ່ນ JSON → 415; JSON ເສຍ → 400", async () => {
    expect((await post(null, { type: "text/plain", raw: "hi" })).status).toBe(415);
    expect((await post(null, { type: null, raw: "{}" })).status).toBe(415);
    const bad = await post(null, { raw: "{not json" });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBeTruthy();
  });

  it("ວ່າງ / role system|tool / ອັນສຸດທ້າຍບໍ່ແມ່ນ user / > 1000 ຕົວ → 400 ລາວ", async () => {
    const cases = [
      { messages: [] },
      {},
      msgs(""),
      msgs("   "),
      { messages: [{ role: "system", content: "x" }] },
      { messages: [{ role: "tool", content: "x" }] },
      { messages: [{ role: "user", content: "x" }, { role: "assistant", content: "y" }] },
      { messages: [{ role: "user", content: 5 }] },
      msgs("ກ".repeat(1001)),
    ];
    for (const c of cases) {
      const res = await post(c);
      expect(res.status, JSON.stringify(c).slice(0, 60)).toBe(400);
      expect((await res.json()).code).toBe("bad_request");
    }
    expect((await post(msgs("ກ".repeat(1000)))).status).toBe(200);
  });

  it("body ໃຫຍ່ເກີນ → 413", async () => {
    expect((await post(null, { raw: JSON.stringify(msgs("x".repeat(70_000))) })).status).toBe(413);
  });

  it("13 ຂໍ້ຄວາມ → ໃຊ້ 12", () => {
    const messages = Array.from({ length: 13 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: `m${i}`,
    }));
    const r = parseChatRequest(JSON.stringify({ messages }));
    expect(r.ok && r.history).toHaveLength(MAX_HISTORY);
    expect(r.ok && r.history[0].content).toBe("m1");
    expect(r.ok && r.history.at(-1)?.content).toBe("m12");
  });

  it("ອັກສອນຄວບຄຸມຖືກລ້າງ; ຂໍ້ຄວາມ script ບໍ່ crash", async () => {
    const r = parseChatRequest(JSON.stringify(msgs("a\u0000b")));
    expect(r.ok && r.history[0].content).toBe("ab");
    const ev = await events(await post(msgs("<script>alert(1)</script>")));
    expect(ev.at(-1)).toEqual({ type: "done" });
  });

  it("spam rules > 60/ນາທີ/IP → 429 ລາວ + Retry-After", async () => {
    for (let i = 0; i < 60; i++) expect((await post(msgs("hello"), { ip: "7.7.7.7" })).status).toBe(200);
    const res = await post(msgs("hello"), { ip: "7.7.7.7" });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await res.json()).code).toBe("rate_limited");
    expect((await post(msgs("hello"), { ip: "7.7.7.8" })).status).toBe(200);
  });

  it("intent unknown → ບັນທຶກຂໍ້ຄວາມ (ບໍ່ມີ IP) ລົງ data/chat-unknown.log; ຈຳກັດ 1 MB", async () => {
    const file = path.join(dir, "data", "chat-unknown.log");
    await events(await post(msgs("asdf qwer"), { ip: "5.5.5.5" }));
    const log = readFileSync(file, "utf8");
    expect(log.trimEnd().split("\n").at(-1)).toMatch(/^\d{4}-\d{2}-\d{2}\tasdf qwer$/);
    expect(log).not.toContain("5.5.5.5");
    // ຕັ້ງໃຫ້ເຕັມ → ບໍ່ຂຽນເພີ່ມ
    writeFileSync(file, "x".repeat(UNKNOWN_LOG_MAX_BYTES));
    await events(await post(msgs("zxcv asdf"), { ip: "5.5.5.5" }));
    expect(readFileSync(file, "utf8")).toHaveLength(UNKNOWN_LOG_MAX_BYTES);
    rmSync(file);
  });
});

describe("POST /api/chat (fake / off) + status", () => {
  it("fake + FAKE_FAIL=1 → 200 notice ai_fallback + mode rules", async () => {
    vi.stubEnv("CHAT_PROVIDER", "fake");
    vi.stubEnv("FAKE_FAIL", "1");
    const ev = await events(await post(msgs("BOX-01 ຢູ່ໃສ"), { ip: "6.6.6.6" }));
    expect(ev[0]).toMatchObject({ type: "meta", mode: "rules" });
    expect(ev.find((e) => e.type === "notice")).toMatchObject({ code: "ai_fallback" });
    expect(ev.at(-1)).toEqual({ type: "done" });
    // ເພດານລາຍວັນຖືກນັບ → ໄຟລ໌ chat-usage.json ໃນໂຟນເດີຊົ່ວຄາວ (ບໍ່ແມ່ນ data/ ຈິງ)
    expect(existsSync(path.join(dir, "data", "chat-usage.json"))).toBe(true);
  });

  it("fake ປົກກະຕິ → mode ai", async () => {
    vi.stubEnv("CHAT_PROVIDER", "fake");
    const ev = await events(await post(msgs("hello"), { ip: "6.6.6.7" }));
    expect(ev[0]).toEqual({ type: "meta", mode: "ai", provider: "fake" });
  });

  it("off → 503 ai_off + status available:false", async () => {
    vi.stubEnv("CHAT_PROVIDER", "off");
    const res = await post(msgs("hello"));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "ai_off" });
    const st = await (await getStatus()).json();
    expect(st).toMatchObject({ provider: "off", available: false, aiAvailable: false });
  });

  it("status (rules): provider/mode/aiAvailable/reason ບໍ່ມີ key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "secret-key-123");
    const res = await getStatus();
    expect(res.status).toBe(200);
    const st = await res.json();
    expect(st).toEqual({
      provider: "rules",
      mode: "rules",
      available: true,
      aiAvailable: false,
      reason: null,
    });
    expect(JSON.stringify(st)).not.toContain("secret-key");
    vi.unstubAllEnvs();
    vi.stubEnv("BOX_JSON_FILE", path.join(dir, "data", "boxes.json"));
    vi.stubEnv("SLOT_SOURCE", "mock");
  });
});
