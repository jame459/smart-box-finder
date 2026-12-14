import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatProviderError } from "@/lib/chat/errors";
import { TOOL_NAMES, type ChatEvent, type ChatMessage } from "@/lib/chat/events";
import { FakeChatModel, FAKE_CARDS, FAKE_SCENARIO_IDS, pickFakeScenario } from "@/lib/chat/fake";
import { getChatModel, resetChatLog, resolveChatModel, type ChatModel } from "@/lib/chat/model";
import { getTool, listTools } from "@/lib/chat/tools";
import { readChatConfig } from "@/lib/env";

vi.mock("server-only", () => ({}));

const ROOT = path.join(__dirname, "..", "..");
const user = (content: string): ChatMessage[] => [{ role: "user", content }];

async function collect(model: ChatModel, history: ChatMessage[]): Promise<ChatEvent[]> {
  const out: ChatEvent[] = [];
  for await (const e of model.run({ history })) out.push(e);
  return out;
}

// ກວດໂຄງ event: meta ກ່ອນ ແລະ ຈົບດ້ວຍ done
function expectWellFormed(events: ChatEvent[], model: ChatModel) {
  expect(events[0]).toEqual({ type: "meta", mode: model.mode, provider: model.provider });
  expect(events.at(-1)).toEqual({ type: "done" });
  expect(events.filter((e) => e.type === "meta")).toHaveLength(1);
  expect(events.filter((e) => e.type === "done")).toHaveLength(1);
}

beforeEach(() => resetChatLog());
afterEach(() => vi.restoreAllMocks());

describe("readChatConfig", () => {
  it("ບໍ່ຕັ້ງ CHAT_PROVIDER → rules (ຄ່າເລີ່ມຕົ້ນ $0)", () => {
    expect(readChatConfig({})).toMatchObject({
      provider: "rules",
      geminiApiKey: null,
      ratePerMin: 5,
      dailyLimit: 100,
      fakeFail: false,
    });
  });
  it("CHAT_PROVIDER=abc → error ຕອນເລີ່ມ (ຂໍ້ຄວາມລາວ ບອກຄ່າທີ່ໃຊ້ໄດ້)", () => {
    expect(() => readChatConfig({ CHAT_PROVIDER: "abc" })).toThrow(/CHAT_PROVIDER="abc".*rules/);
  });
  it("ຕົວເລກຜິດ → error; key ວ່າງ = ບໍ່ມີ", () => {
    expect(() => readChatConfig({ CHAT_RATE_PER_MIN: "x" })).toThrow(/CHAT_RATE_PER_MIN/);
    expect(readChatConfig({ GEMINI_API_KEY: "  " }).geminiApiKey).toBeNull();
    expect(readChatConfig({ FAKE_FAIL: "1" }).fakeFail).toBe(true);
  });
});

describe("ທຸກ provider: meta ເປັນ event ທຳອິດ ແລະ ຈົບດ້ວຍ done", () => {
  it("rules", async () => {
    const { model } = resolveChatModel(readChatConfig({}));
    expect(model).not.toBeNull();
    const events = await collect(model!, user("ສະບາຍດີ"));
    expectWellFormed(events, model!);
    expect(events[0]).toMatchObject({ mode: "rules", provider: "rules" });
  });

  it("fake: ທຸກສະຖານະການ", async () => {
    const model = new FakeChatModel();
    for (const msg of ["hello", "box", "rack", "register", "stock", "out 20", "alert", "order", "tool", "???"]) {
      expectWellFormed(await collect(model, user(msg)), model);
    }
  });

  it("fake: mode ai ທຳທ່າ ແລະ ບໍ່ອ່ານ history ຫວ່າງ (ບໍ່ crash)", async () => {
    const model = new FakeChatModel();
    const events = await collect(model, []);
    expectWellFormed(events, model);
    expect(events[0]).toMatchObject({ mode: "ai", provider: "fake" });
  });

  it("fake + FAKE_FAIL=1: ລົ້ມກ່ອນສົ່ງ event (ໃຫ້ຊັ້ນ fallback ຈັບ)", async () => {
    const { model } = resolveChatModel(readChatConfig({ CHAT_PROVIDER: "fake", FAKE_FAIL: "1" }));
    const it1 = model!.run({ history: user("hello") })[Symbol.asyncIterator]();
    await expect(it1.next()).rejects.toBeInstanceOf(ChatProviderError);
  });
});

describe("resolveChatModel", () => {
  it("off → model null (route ຈະຕອບ 503 ai_off)", () => {
    expect(resolveChatModel(readChatConfig({ CHAT_PROVIDER: "off" }))).toEqual({
      configured: "off",
      model: null,
    });
  });

  it("gemini ບໍ່ມີ key → ໃຊ້ rules + log ລາວ 1 ຄັ້ງ (ເອີ້ນຊ້ຳບໍ່ log ຊ້ຳ)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = readChatConfig({ CHAT_PROVIDER: "gemini" });
    const a = resolveChatModel(config);
    const b = resolveChatModel(config);
    expect(a.model?.provider).toBe("rules");
    expect(a.model?.mode).toBe("rules");
    expect(a.configured).toBe("gemini");
    expect(a.reason).toMatch(/API key/);
    expect(b.model?.provider).toBe("rules");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/ໃຊ້ໂໝດກົດ/);
  });

  it("gemini ມີ key (ຄ່າທົດສອບ) + client ປອມ → provider gemini (mode ai) ແລະ key ບໍ່ຮົ່ວໃນ log/ເຫດຜົນ", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const secret = "test-secret-key-do-not-leak";
    const client = { models: { generateContent: async () => ({}) } };
    const r = resolveChatModel(readChatConfig({ CHAT_PROVIDER: "gemini", GEMINI_API_KEY: secret }), {
      geminiClient: client,
    });
    expect(r.model?.provider).toBe("gemini");
    expect(r.model?.mode).toBe("ai");
    expect(JSON.stringify(r)).not.toContain(secret);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(secret);
  });

  it("anthropic → ໃຊ້ rules + log", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = resolveChatModel(readChatConfig({ CHAT_PROVIDER: "anthropic" }));
    expect(r.model?.provider).toBe("rules");
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("getChatModel ອ່ານ env: ບໍ່ຕັ້ງ → rules; CHAT_PROVIDER=abc → throw", () => {
    vi.stubEnv("CHAT_PROVIDER", "");
    expect(getChatModel().model?.provider).toBe("rules");
    vi.stubEnv("CHAT_PROVIDER", "abc");
    expect(() => getChatModel()).toThrow(/CHAT_PROVIDER/);
    vi.unstubAllEnvs();
  });
});

describe("fake: script ≥ 6 ສະຖານະການ", () => {
  it("ມີ ≥ 6 ສະຖານະການ ແລະ ເລືອກຕາມຄຳສຳຄັນ", () => {
    expect(new Set(FAKE_SCENARIO_IDS).size).toBeGreaterThanOrEqual(6);
    expect(pickFakeScenario("hello").id).toBe("greeting");
    expect(pickFakeScenario("ເບີກ BOX-01 20").id).toBe("movement");
    expect(pickFakeScenario("ສັ່ງຊື້").id).toBe("order");
    expect(pickFakeScenario("ແຈ້ງເຕືອນ").id).toBe("alerts");
    expect(pickFakeScenario("ສະຕັອກ BOX-01").id).toBe("stock");
    expect(pickFakeScenario("ຊັ້ນວາງ").id).toBe("rack");
    expect(pickFakeScenario("ເລື່ອງອື່ນ").id).toBe("other");
  });

  it("ບັດທົດສະນິຍົມຄົບທຸກ kind ຂອງ ChatCard", () => {
    const kinds = new Set(Object.values(FAKE_CARDS).map((c) => c.kind));
    expect(kinds).toEqual(
      new Set(["slot", "box", "rack", "register_draft", "movement_draft", "forecast", "order_draft", "alerts"]),
    );
  });

  it("tool scenario ສົ່ງ tool start/done ກ່ອນ text", async () => {
    const events = await collect(new FakeChatModel(), user("tool"));
    const types = events.map((e) => e.type);
    expect(types.indexOf("tool")).toBeLessThan(types.indexOf("text"));
    expect(events.filter((e) => e.type === "tool").map((e) => (e as { status: string }).status)).toEqual([
      "start",
      "done",
    ]);
  });

  it("ບັດຮ່າງເບີກ: ຂໍ້ຄວາມບອກວ່າຍັງບໍ່ບັນທຶກ (ບໍ່ທຳທ່າບັນທຶກແລ້ວ)", async () => {
    const events = await collect(new FakeChatModel(), user("out 20"));
    const text = events.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta).join("");
    expect(text).toContain("ຍັງບໍ່ບັນທຶກ");
    expect(events.some((e) => e.type === "card" && e.card.kind === "movement_draft")).toBe(true);
  });
});

describe("tool registry (C2: tool 1–6; C13: tool 7–10)", () => {
  it("ມີຊື່ tool 10 ອັນ ແລະ ບໍ່ມີ find/store ຫຼື tool ຂຽນ", () => {
    expect(TOOL_NAMES).toHaveLength(10);
    for (const n of TOOL_NAMES) expect(n).not.toMatch(/^(find|store)$|^(write|delete|update|save|set)_/);
    expect(listTools().map((t) => t.name)).toEqual([
      "get_rack_overview",
      "find_box",
      "get_slot",
      "list_problems",
      "list_boxes",
      "draft_register_box",
      "get_stock",
      "draft_stock_movement",
      "list_alerts",
      "draft_reorder",
    ]);
    expect(getTool("find_box")?.name).toBe("find_box");
    expect(getTool("get_stock")?.name).toBe("get_stock");
  });
});

// ===== ກວດແຫຼ່ງໂຄດ (ກົດ 0 ຂອງແຜນ) =====
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", "certificates", "data", ".git"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const rel = (p: string) => path.relative(ROOT, p).split(path.sep).join("/");

describe("ກວດແຫຼ່ງໂຄດ", () => {
  const files = walk(ROOT);
  const code = files.filter((f) => /\.(ts|tsx)$/.test(f));

  it("ຊື່ agent ມີໄຟລ໌ດຽວ (lib/text.ts)", () => {
    const name = ["Sokhen", "AI"].join(" ");
    const hits = code.filter((f) => readFileSync(f, "utf8").includes(name)).map(rel);
    expect(hits).toEqual(["lib/text.ts"]);
  });

  it("ບໍ່ມີ prefix NEXT_PUBLIC_ ກັບຄ່າລັບ/ຕັ້ງຄ່າ chat", () => {
    const re = new RegExp(["NEXT_PUBLIC_", "(GEMINI|ANTHROPIC|CHAT)"].join(""));
    const hits = files
      .filter((f) => /\.(ts|tsx|mjs|example)$/.test(f) || path.basename(f).startsWith(".env"))
      .filter((f) => re.test(readFileSync(f, "utf8")))
      .map(rel);
    expect(hits).toEqual([]);
  });

  it("lib/chat ບໍ່ອ່ານໄຟລ໌ກົງ (ບໍ່ມີ fs)", () => {
    const hits = code
      .filter((f) => rel(f).startsWith("lib/chat/"))
      .filter((f) => /node:fs|from "fs/.test(readFileSync(f, "utf8")))
      .map(rel);
    expect(hits).toEqual([]);
  });

  it(".env.example ມີທຸກຊື່ຕາມຫົວຂໍ້ 7; GEMINI_API_KEY ວ່າງ; CHAT_PROVIDER=rules", () => {
    const file = path.join(ROOT, ".env.example");
    expect(existsSync(file)).toBe(true);
    const text = readFileSync(file, "utf8");
    for (const name of [
      "CHAT_PROVIDER", "GEMINI_API_KEY", "GEMINI_MODEL", "CHAT_RATE_PER_MIN", "CHAT_DAILY_LIMIT",
      "STOCK_STORAGE", "STOCK_DATA_MODE", "STOCK_DEFAULT_LEAD_DAYS", "STOCK_DEFAULT_SAFETY_DAYS",
      "STOCK_REQUIRE_RECORDER", "BACKUP_KEEP",
    ]) {
      expect(text, name).toMatch(new RegExp(`^${name}=`, "m"));
    }
    expect(text).toMatch(/^GEMINI_API_KEY=\s*(#.*)?$/m);
    expect(text).toMatch(/^CHAT_PROVIDER=rules\b/m);
    expect(text).toMatch(/^STOCK_DATA_MODE=real\b/m);
    // ບໍ່ມີຄ່າລັບຈິງ
    expect(text).not.toMatch(/AIza[0-9A-Za-z_-]{20,}|sk-ant-/);
  });
});
