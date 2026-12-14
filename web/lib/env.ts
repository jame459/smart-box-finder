import "server-only";
import path from "node:path";

// ອ່ານ/ກວດຄ່າ env ຝັ່ງ server ເທົ່ານັ້ນ (ຄ່າລັບຫ້າມໃຊ້ prefix NEXT_PUBLIC_)
export const BOX_STORAGE_KINDS = ["json"] as const; // supabase / sbf-backend ເພີ່ມພາຍຫຼັງ (F2, F3)
export type BoxStorageKind = (typeof BOX_STORAGE_KINDS)[number];

export type StorageConfig = {
  kind: BoxStorageKind;
  jsonFile: string;
};

// ຜິດ → throw Error ຂໍ້ຄວາມລາວທີ່ຊັດເຈນ (ບໍ່ fallback ເງົາໆ)
export function readStorageConfig(
  env: Record<string, string | undefined> = process.env,
): StorageConfig {
  const kind = (env.BOX_STORAGE?.trim() || "json") as string;
  if (!(BOX_STORAGE_KINDS as readonly string[]).includes(kind)) {
    throw new Error(
      `BOX_STORAGE="${kind}" ບໍ່ຮູ້ຈັກ — ໃຊ້ໄດ້: ${BOX_STORAGE_KINDS.join(", ")}`,
    );
  }
  if (kind === "json" && env.VERCEL === "1") {
    throw new Error(
      "BOX_STORAGE=json ໃຊ້ເທິງ serverless (VERCEL=1) ບໍ່ໄດ້ ເພາະຂຽນໄຟລ໌ບໍ່ໄດ້ຖາວອນ — ໃຫ້ໃຊ້ adapter ຖານຂໍ້ມູນ (ເຊັ່ນ supabase) ແທນ",
    );
  }
  return {
    kind: kind as BoxStorageKind,
    jsonFile: env.BOX_JSON_FILE?.trim() || "./data/boxes.json",
  };
}

// ===== ແຫຼ່ງຂໍ້ມູນຊ່ອງ (T7) =====
export const SLOT_SOURCE_KINDS = ["mock", "auto"] as const;
export type SlotSourceKind = (typeof SLOT_SOURCE_KINDS)[number];

export type SlotConfig = {
  kind: SlotSourceKind;
  // ຄ່າຕໍ່ Sensorclouds — null ເມື່ອຕັ້ງຄ່າບໍ່ຄົບ (ຊ່ອງ 1 ຈະໃຊ້ mock)
  sensorclouds: { baseUrl: string; apiKey: string; deviceId: string } | null;
};

// ຄ່າເລີ່ມຕົ້ນ SLOT_SOURCE=mock (ຍັງບໍ່ມີ key); ຄ່າທີ່ບໍ່ຮູ້ຈັກ / BASE_URL ຜິດຮູບແບບ → throw (ບໍ່ fallback ເງົາໆ)
export function readSlotConfig(
  env: Record<string, string | undefined> = process.env,
): SlotConfig {
  const kind = (env.SLOT_SOURCE?.trim() || "mock") as string;
  if (!(SLOT_SOURCE_KINDS as readonly string[]).includes(kind)) {
    throw new Error(
      `SLOT_SOURCE="${kind}" ບໍ່ຮູ້ຈັກ — ໃຊ້ໄດ້: ${SLOT_SOURCE_KINDS.join(", ")}`,
    );
  }
  const baseUrl = env.SENSORCLOUDS_BASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const apiKey = env.SENSORCLOUDS_API_KEY?.trim() ?? "";
  const deviceId = env.SENSORCLOUDS_SLOT1_DEVICE_ID?.trim() ?? "";
  if (kind === "mock" || !baseUrl || !apiKey || !deviceId) {
    return { kind: kind as SlotSourceKind, sensorclouds: null };
  }
  let protocol: string;
  try {
    protocol = new URL(baseUrl).protocol;
  } catch {
    throw new Error("SENSORCLOUDS_BASE_URL ບໍ່ແມ່ນ URL ທີ່ຖືກຕ້ອງ (ຕ້ອງເປັນ https://<host>/api/v1)");
  }
  if (protocol !== "https:" && protocol !== "http:") {
    throw new Error("SENSORCLOUDS_BASE_URL ຕ້ອງຂຶ້ນຕົ້ນດ້ວຍ https:// (ຫຼື http:// ສຳລັບ API ປອມໃນເຄື່ອງ)");
  }
  return { kind: kind as SlotSourceKind, sensorclouds: { baseUrl, apiKey, deviceId } };
}

// ===== ສະຕັອກ (C8) =====
export const STOCK_STORAGE_KINDS = ["json"] as const;
export const STOCK_DATA_MODES = ["real", "demo"] as const;
export type StockDataMode = (typeof STOCK_DATA_MODES)[number];

export type StockConfig = {
  mode: StockDataMode;
  storage: "json";
  // ໄຟລ໌ເປັນ path ເຕັມ — real = data/*.json, demo = data/demo/*.json (ບໍ່ປົນກັນເດັດຂາດ)
  stockFile: string;
  ordersFile: string;
  // ໄຟລ໌ກ່ອງທີ່ຄວນໃຊ້ຄູ່ກັບໂໝດນີ້ (ໃຊ້ເຕືອນຕອນເລີ່ມ server ເທົ່ານັ້ນ)
  expectedBoxFile: string;
  defaultLeadDays: number;
  defaultSafetyDays: number;
  requireRecorder: boolean;
};

function readIntEnv(
  env: Record<string, string | undefined>,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name}="${raw}" ບໍ່ຖືກ — ຕ້ອງເປັນຈຳນວນເຕັມ ${min}–${max}`);
  }
  return n;
}

// ຄ່າທີ່ບໍ່ຮູ້ຈັກ → throw (ບໍ່ fallback ເງົາໆ) ຄືກັບ BOX_STORAGE / SLOT_SOURCE
// cwd ໃສ່ໄດ້ ເພື່ອທົດສອບໃນໂຟນເດີຊົ່ວຄາວ (ຄ່າເລີ່ມຕົ້ນ = ໂຟນເດີ web ທີ່ແລ່ນ server)
export function readStockConfig(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
): StockConfig {
  const storage = env.STOCK_STORAGE?.trim() || "json";
  if (!(STOCK_STORAGE_KINDS as readonly string[]).includes(storage)) {
    throw new Error(
      `STOCK_STORAGE="${storage}" ບໍ່ຮູ້ຈັກ — ໃຊ້ໄດ້: ${STOCK_STORAGE_KINDS.join(", ")}`,
    );
  }
  if (env.VERCEL === "1") {
    throw new Error(
      "STOCK_STORAGE=json ໃຊ້ເທິງ serverless (VERCEL=1) ບໍ່ໄດ້ ເພາະຂຽນໄຟລ໌ບໍ່ໄດ້ຖາວອນ",
    );
  }
  const mode = env.STOCK_DATA_MODE?.trim() || "real";
  if (!(STOCK_DATA_MODES as readonly string[]).includes(mode)) {
    throw new Error(
      `STOCK_DATA_MODE="${mode}" ບໍ່ຮູ້ຈັກ — ໃຊ້ໄດ້: ${STOCK_DATA_MODES.join(", ")}`,
    );
  }
  const dir = path.resolve(cwd, mode === "demo" ? "data/demo" : "data");
  const recorder = env.STOCK_REQUIRE_RECORDER?.trim().toLowerCase();
  if (recorder && !["true", "false"].includes(recorder)) {
    throw new Error(`STOCK_REQUIRE_RECORDER="${recorder}" ບໍ່ຖືກ — ໃຊ້ true ຫຼື false`);
  }
  return {
    mode: mode as StockDataMode,
    storage: "json",
    stockFile: path.join(dir, "stock.json"),
    ordersFile: path.join(dir, "orders.json"),
    expectedBoxFile: path.join(dir, "boxes.json"),
    defaultLeadDays: readIntEnv(env, "STOCK_DEFAULT_LEAD_DAYS", 3, 1, 365),
    defaultSafetyDays: readIntEnv(env, "STOCK_DEFAULT_SAFETY_DAYS", 2, 0, 365),
    requireRecorder: recorder === "true",
  };
}

// ===== Chat (C1) =====
export const CHAT_PROVIDERS = ["rules", "gemini", "anthropic", "fake", "off"] as const;
export type ChatProviderKind = (typeof CHAT_PROVIDERS)[number];

export type ChatConfig = {
  provider: ChatProviderKind;
  // ຄ່າລັບ — ອ່ານຝັ່ງ server ເທົ່ານັ້ນ; null = ບໍ່ໄດ້ຕັ້ງ
  geminiApiKey: string | null;
  geminiModel: string;
  ratePerMin: number;
  dailyLimit: number;
  fakeFail: boolean;
};

// ຄ່າເລີ່ມຕົ້ນ CHAT_PROVIDER=rules ($0 ບໍ່ອອກເນັດ); ຄ່າທີ່ບໍ່ຮູ້ຈັກ → throw
export function readChatConfig(
  env: Record<string, string | undefined> = process.env,
): ChatConfig {
  const provider = env.CHAT_PROVIDER?.trim() || "rules";
  if (!(CHAT_PROVIDERS as readonly string[]).includes(provider)) {
    throw new Error(
      `CHAT_PROVIDER="${provider}" ບໍ່ຮູ້ຈັກ — ໃຊ້ໄດ້: ${CHAT_PROVIDERS.join(", ")}`,
    );
  }
  return {
    provider: provider as ChatProviderKind,
    geminiApiKey: env.GEMINI_API_KEY?.trim() || null,
    geminiModel: env.GEMINI_MODEL?.trim() || "",
    ratePerMin: readIntEnv(env, "CHAT_RATE_PER_MIN", 5, 1, 10_000),
    dailyLimit: readIntEnv(env, "CHAT_DAILY_LIMIT", 100, 1, 1_000_000),
    fakeFail: env.FAKE_FAIL?.trim() === "1",
  };
}
