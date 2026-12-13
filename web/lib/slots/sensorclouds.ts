import "server-only";
import { deriveSlotStatus, parseSnapshot } from "@/lib/slotStatus";
import type { SlotSource } from "@/lib/slots/types";
import type { SlotSnapshot, SlotView } from "@/lib/types";

// Adapter Sensorclouds REST (ອ່ານໄດ້ຢ່າງດຽວ) — ໃຊ້ອ່ານຊ່ອງ 1
// ⚠ ຮູບແບບ JSON ຂອງ /latest ແລະ /history ຍັງບໍ່ໄດ້ກວດກັບ API ແທ້ (ຍັງບໍ່ມີ key — ວຽກ W1)
//   ຈຶ່ງຂຽນຕົວດຶງແບບຍືດຍຸ່ນ: ຄົ້ນ object ທີ່ມີ kind ໃນ JSON ທີ່ຕອບກັບ (ຊ້ອນໄດ້ ≤ 4 ຊັ້ນ) ແລະ ອ່ານເວລາຈາກ key ທີ່ພົບທົ່ວໄປ
// ຄ່າລັບ (API key) ຢູ່ໃນ header ຝັ່ງ server ເທົ່ານັ້ນ ຫ້າມຢູ່ໃນ response / log / reason

export const SENSORCLOUDS_TIMEOUT_MS = 5_000;
const MAX_DEPTH = 4;
const MAX_NODES = 2_000;
const TIME_KEYS = [
  "timestamp",
  "time",
  "receivedAt",
  "received_at",
  "createdAt",
  "created_at",
  "updatedAt",
  "updated_at",
  "ts",
  "_time",
];

export type SensorcloudsConfig = {
  baseUrl: string; // ບໍ່ມີ / ທ້າຍ
  apiKey: string;
  deviceId: string;
};

// ປະເພດຂໍ້ຜິດພາດ → ໃຊ້ເລືອກຂໍ້ຄວາມເຫດຜົນ (ບໍ່ມີ URL/key ໃນນັ້ນ)
export class SensorcloudsError extends Error {
  constructor(readonly kind: "unreachable" | "bad_response" | "no_slot_record") {
    super(kind);
  }
}

type Candidate = { raw: unknown; at: string | null; index: number };

// ແປງຄ່າເວລາຫຼາຍແບບ (ISO / epoch ms / epoch s) → ISO 8601; ບໍ່ຮູ້ → null
function toIso(value: unknown): string | null {
  if (typeof value === "string") {
    const t = Date.parse(value);
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    const ms = value < 1e12 ? value * 1000 : value;
    return new Date(ms).toISOString();
  }
  return null;
}

function timeOf(node: Record<string, unknown>): string | null {
  for (const key of TIME_KEYS) {
    const iso = toIso(node[key]);
    if (iso) return iso;
  }
  return null;
}

// ຄົ້ນທຸກ object ທີ່ມີ field kind (ຂໍ້ຄວາມ) ໃນ JSON — ຮັບ payload ທີ່ເປັນ string JSON ນຳ
function collect(
  node: unknown,
  inheritedAt: string | null,
  depth: number,
  out: Candidate[],
  counter: { n: number },
): void {
  if (depth > MAX_DEPTH || counter.n++ > MAX_NODES) return;
  if (typeof node === "string") {
    const text = node.trim();
    if (text.startsWith("{") && text.endsWith("}")) {
      try {
        collect(JSON.parse(text), inheritedAt, depth + 1, out, counter);
      } catch {
        // ບໍ່ແມ່ນ JSON — ຂ້າມ
      }
    }
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) collect(item, inheritedAt, depth + 1, out, counter);
    return;
  }
  if (typeof node !== "object" || node === null) return;
  const obj = node as Record<string, unknown>;
  const at = timeOf(obj) ?? inheritedAt;
  if (typeof obj.kind === "string") {
    out.push({ raw: obj, at, index: out.length });
    return;
  }
  for (const value of Object.values(obj)) collect(value, at, depth + 1, out, counter);
}

// ເລືອກ snapshot kind:"slot" ທີ່ໃໝ່ສຸດ (ບໍ່ມີເວລາ → ອັນທ້າຍສຸດ); event / diagnostic ຖືກຂ້າມ
export function pickLatestSlot(
  json: unknown,
): { snapshot: SlotSnapshot; at: string | null } | null {
  const candidates: Candidate[] = [];
  collect(json, null, 0, candidates, { n: 0 });
  let best: { snapshot: SlotSnapshot; at: string | null; index: number } | null = null;
  for (const c of candidates) {
    const parsed = parseSnapshot(c.raw);
    if (!parsed.ok) continue;
    // ມີເວລາຊະນະບໍ່ມີເວລາ; ເວລາໃໝ່ກວ່າຊະນະ; ບໍ່ມີເວລາທັງຄູ່ → ອັນຫຼັງຊະນະ
    const better =
      best === null ||
      (c.at !== null && (best.at === null || c.at >= best.at)) ||
      (c.at === null && best.at === null);
    if (better) best = { snapshot: parsed.snapshot, at: c.at, index: c.index };
  }
  return best ? { snapshot: best.snapshot, at: best.at } : null;
}

export class SensorcloudsSlotSource implements SlotSource {
  constructor(
    private readonly config: SensorcloudsConfig,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs: number = SENSORCLOUDS_TIMEOUT_MS,
  ) {}

  private async getJson(path: string, signal: AbortSignal): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.config.baseUrl}${path}`, {
        headers: { "X-API-Key": this.config.apiKey, Accept: "application/json" },
        cache: "no-store",
        signal,
      });
    } catch (e) {
      // ບັນທຶກສະເພາະຊື່ error (ບໍ່ມີ URL / key)
      console.error("Sensorclouds: ເຊື່ອມຕໍ່ບໍ່ໄດ້", e instanceof Error ? e.name : "error");
      throw new SensorcloudsError("unreachable");
    }
    if (!response.ok) {
      console.error("Sensorclouds: HTTP", response.status);
      throw new SensorcloudsError("unreachable");
    }
    try {
      return await response.json();
    } catch {
      throw new SensorcloudsError("bad_response");
    }
  }

  // latest → ຖ້າບໍ່ແມ່ນ kind:"slot" ໄປ history (-1h) ແລ້ວເລືອກ slot ລ່າສຸດ; ເວລາລວມທັງ 2 ການເອີ້ນ ≤ timeoutMs
  async readSlots(): Promise<{ slots: SlotView[]; stale: boolean }> {
    const signal = AbortSignal.timeout(this.timeoutMs);
    const id = encodeURIComponent(this.config.deviceId);
    const base = `/telemetry/devices/${id}`;

    let found = pickLatestSlot(await this.getJson(`${base}/latest`, signal));
    if (!found) {
      found = pickLatestSlot(await this.getJson(`${base}/history?timeRange=-1h`, signal));
    }
    if (!found) throw new SensorcloudsError("no_slot_record");

    const { snapshot, at } = found;
    const view: SlotView = {
      slot: 1,
      status: deriveSlotStatus(snapshot, { updatedAt: at }),
      snapshot,
      raw: snapshot,
      box: null,
      source: "sensorclouds",
      updatedAt: at,
    };
    return { slots: [view], stale: false };
  }
}
