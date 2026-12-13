import "server-only";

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
