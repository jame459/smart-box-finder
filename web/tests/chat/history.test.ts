import { describe, expect, it } from "vitest";
import {
  createHistoryStore,
  HISTORY_KEY,
  MAX_STORED_MESSAGES,
  parseHistory,
  serializeHistory,
  type HistoryStorage,
} from "@/lib/chat/history";
import { assistantMessage, userMessage, type UiMessage } from "@/lib/chat/ui";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const s: HistoryStorage & { data: Map<string, string> } = {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
  return s;
}

const done = (id: string, text: string): UiMessage => ({ ...assistantMessage(id), text, status: "done" });

describe("ປະຫວັດແຊັດ (sessionStorage)", () => {
  it("serialize ຕັດອັນທີ່ກຳລັງ stream ແລະ ເກັບ ≤ 50 ຂໍ້ຄວາມຫຼ້າສຸດ", () => {
    const many = Array.from({ length: 60 }, (_, i) => userMessage(`u${i}`, `q${i}`));
    const out = parseHistory(serializeHistory([...many, assistantMessage("a-streaming")]));
    expect(out).toHaveLength(MAX_STORED_MESSAGES);
    expect(out.at(-1)?.id).toBe("u59");
    expect(out.some((m) => m.status === "streaming")).toBe(false);
  });

  it("parse: ຂໍ້ມູນເສຍ/ບໍ່ແມ່ນ array → []; ແຖວທີ່ຮູບແບບຜິດຖືກຂ້າມ ບໍ່ crash", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{not json")).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    const mixed = JSON.stringify([userMessage("u1", "ສະບາຍດີ"), { id: 5 }, null, "x"]);
    expect(parseHistory(mixed).map((m) => m.id)).toEqual(["u1"]);
  });

  it("parse: ບັດທີ່ບໍ່ຮູ້ຈັກ kind ຖືກຕັດ; status streaming ຖືວ່າຈົບ", () => {
    const m = {
      ...done("a1", "ຕອບ"),
      status: "streaming",
      cards: [{ kind: "rack" }, { kind: "evil" }, "x"],
    };
    const [out] = parseHistory(JSON.stringify([m]));
    expect(out.status).toBe("done");
    expect(out.cards.map((c) => c.kind)).toEqual(["rack"]);
  });

  it("store: ອ່ານຈາກ storage ຄັ້ງທຳອິດ, update ຂຽນຄືນ, ແຈ້ງ listener, reset ລ້າງ", () => {
    const storage = fakeStorage({ [HISTORY_KEY]: serializeHistory([userMessage("u1", "ກ່ອນ")]) });
    const store = createHistoryStore(() => storage);
    expect(store.getSnapshot().map((m) => m.id)).toEqual(["u1"]);
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.update((m) => [...m, done("a1", "ຫຼັງ")]);
    expect(calls).toBe(1);
    expect(parseHistory(storage.data.get(HISTORY_KEY)).map((m) => m.id)).toEqual(["u1", "a1"]);
    store.reset();
    expect(store.getSnapshot()).toEqual([]);
    expect(storage.data.has(HISTORY_KEY)).toBe(false);
    expect(calls).toBe(2);
    off();
    store.update((m) => [...m, userMessage("u2", "x")]);
    expect(calls).toBe(2);
  });

  it("store: persist=false ບໍ່ຂຽນ storage ຕອນ stream; ຂໍ້ຄວາມທີ່ຍັງ stream ບໍ່ຖືກເກັບ", () => {
    const storage = fakeStorage();
    const store = createHistoryStore(() => storage);
    store.update((m) => [...m, userMessage("u1", "q"), assistantMessage("a1")], true);
    expect(parseHistory(storage.data.get(HISTORY_KEY)).map((m) => m.id)).toEqual(["u1"]);
    store.update((all) => all.map((m) => (m.id === "a1" ? { ...m, text: "ກຳລັງຕອບ" } : m)), false);
    expect(parseHistory(storage.data.get(HISTORY_KEY)).map((m) => m.id)).toEqual(["u1"]);
    store.update((all) => all.map((m) => (m.id === "a1" ? { ...m, status: "done" as const } : m)), false);
    store.persist();
    expect(parseHistory(storage.data.get(HISTORY_KEY)).map((m) => m.id)).toEqual(["u1", "a1"]);
  });

  it("store: ບໍ່ມີ storage (ໂໝດສ່ວນຕົວ/throw) ຍັງໃຊ້ໃນໜ່ວຍຄວາມຈຳໄດ້ ບໍ່ crash", () => {
    const broken: HistoryStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    for (const make of [() => null, () => broken]) {
      const store = createHistoryStore(make);
      expect(store.getSnapshot()).toEqual([]);
      store.update((m) => [...m, userMessage("u1", "q")]);
      expect(store.getSnapshot()).toHaveLength(1);
      store.reset();
      expect(store.getSnapshot()).toEqual([]);
    }
  });

  it("server snapshot ຄົງທີ່ (ກັນ hydration mismatch)", () => {
    const store = createHistoryStore(() => null);
    expect(store.getServerSnapshot()).toBe(store.getServerSnapshot());
  });
});
