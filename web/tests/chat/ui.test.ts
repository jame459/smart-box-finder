import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ChatEvent } from "@/lib/chat/events";
import { readNdjson } from "@/lib/chat/stream";
import { applyEvent, assistantMessage, toRequestMessages, userMessage } from "@/lib/chat/ui";

function bodyOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) {
      for (const s of chunks) c.enqueue(enc.encode(s));
      c.close();
    },
  });
}

describe("applyEvent", () => {
  it("meta → text ຫຼາຍຕອນ → card → chips → done", () => {
    const events: ChatEvent[] = [
      { type: "meta", mode: "rules", provider: "rules" },
      { type: "text", delta: "ກ" },
      { type: "text", delta: "ຂ" },
      { type: "tool", name: "find_box", status: "start" },
      { type: "register_draft" } as never,
    ].slice(0, 4) as ChatEvent[];
    let m = assistantMessage("a");
    for (const e of events) m = applyEvent(m, e);
    expect(m).toMatchObject({ mode: "rules", text: "ກຂ", tool: "find_box", status: "streaming" });
    m = applyEvent(m, { type: "tool", name: "find_box", status: "done" });
    m = applyEvent(m, { type: "chips", chips: [{ label: "x", send: "x" }] });
    m = applyEvent(m, { type: "notice", code: "ai_fallback", message: "n" });
    m = applyEvent(m, { type: "done" });
    expect(m).toMatchObject({ tool: null, status: "done", notice: "n" });
    expect(m.chips).toHaveLength(1);
  });

  it("error → status error + ຂໍ້ຄວາມ; ບັດຈຳກັດ 6", () => {
    let m = assistantMessage("a");
    for (let i = 0; i < 9; i++) {
      m = applyEvent(m, {
        type: "card",
        card: { kind: "register_draft", code: `B${i}`, status: "new" },
      });
    }
    expect(m.cards).toHaveLength(6);
    m = applyEvent(m, { type: "error", code: "rate_limited", message: "ຊ້າລົງແດ່" });
    expect(m).toMatchObject({ status: "error", error: "ຊ້າລົງແດ່" });
  });

  it("toRequestMessages ຕັດຂໍ້ຄວາມວ່າງ/error", () => {
    const ok = { ...assistantMessage("a"), text: "ຕອບ", status: "done" as const };
    const err = { ...assistantMessage("b"), status: "error" as const };
    expect(toRequestMessages([userMessage("u", "ຖາມ"), ok, err])).toEqual([
      { role: "user", content: "ຖາມ" },
      { role: "assistant", content: "ຕອບ" },
    ]);
  });
});

describe("readNdjson", () => {
  it("chunk ຕັດກາງແຖວ + ແຖວເສຍຖືກຂ້າມ + ແຖວສຸດທ້າຍບໍ່ມີ \\n", async () => {
    const line1 = JSON.stringify({ type: "meta", mode: "rules", provider: "rules" });
    const line2 = JSON.stringify({ type: "text", delta: "ສະບາຍດີ" });
    const out: ChatEvent[] = [];
    for await (const e of readNdjson(
      bodyOf([line1.slice(0, 10), `${line1.slice(10)}\n{bad json}\n`, `{"type":"zzz"}\n${line2}`]),
    )) {
      out.push(e);
    }
    expect(out.map((e) => e.type)).toEqual(["meta", "text"]);
  });
});

describe("ກົດຂອງ components/chat", () => {
  const root = path.join(__dirname, "..", "..");
  const files: string[] = [];
  (function walk(d: string) {
    for (const n of readdirSync(d)) {
      const p = path.join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(n)) files.push(p);
    }
  })(path.join(root, "components", "chat"));

  it("ບໍ່ມີ hex ສີ ແລະ ບໍ່ມີ dangerouslySetInnerHTML", () => {
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(src, f).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it("ບໍ່ມີຂໍ້ຄວາມລາວຂອງຄຳຕອບໃນ lib/chat/rules (ຢູ່ lib/text.ts ເທົ່ານັ້ນ) — ຍົກເວັ້ນ lexicon", () => {
    const dir = path.join(root, "lib", "chat", "rules");
    for (const n of readdirSync(dir)) {
      // lexicon/extract/router ມີຄຳສຳຄັນສຳລັບຈັບຄູ່ (ບໍ່ແມ່ນຄຳຕອບ) — ກວດສະເພາະໄຟລ໌ທີ່ສ້າງຄຳຕອບ
      if (n !== "respond.ts" && n !== "index.ts") continue;
      const code = readFileSync(path.join(dir, n), "utf8")
        .split("\n")
        .filter((l) => !l.trim().startsWith("//"))
        .join("\n")
        .replace(/\/\/.*$/gm, "");
      expect(code, n).not.toMatch(/[຀-໿]/);
    }
  });
});
