// cache ຜົນ poll ໃນ localStorage — ໃຊ້ສະແດງຂໍ້ມູນລ່າສຸດເມື່ອເຊີບເວີຕໍ່ບໍ່ໄດ້ / ອຸປະກອນອອບລາຍ (ແຜນຫົວຂໍ້ 2.7)
// ບໍ່ຜູກກັບ React ເພື່ອທົດສອບໄດ້; storage ແທນດ້ວຍຕົວປອມໄດ້

export type CacheStorage = Pick<Storage, "getItem" | "setItem">;

export type CachedPoll<T> = {
  data: T;
  receivedAt: number; // ເວລາ (ms, ໂມງເຄື່ອງນີ້) ທີ່ໄດ້ຮັບຂໍ້ມູນນີ້
};

// localStorage ອາດໃຊ້ບໍ່ໄດ້ (ໂໝດສ່ວນຕົວ, ເຕັມ, ຖືກປິດ) → ຄືນ null ແລ້ວທຸກຢ່າງຍັງເຮັດວຽກໂດຍບໍ່ມີ cache
function defaultStorage(): CacheStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function savePollCache<T>(
  key: string,
  data: T,
  receivedAt: number,
  storage: CacheStorage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify({ data, receivedAt } satisfies CachedPoll<T>));
  } catch {
    // ເຕັມ/ຖືກບລັອກ — ບໍ່ເປັນຫຍັງ ພຽງບໍ່ມີ cache
  }
}

// ອ່ານ cache ແລະ ກວດຮູບຮ່າງ: ເສຍ / ບໍ່ກົງ / ເວລາແປກ → null (ບໍ່ throw)
export function loadPollCache<T>(
  key: string,
  validate: (json: unknown) => json is T,
  storage: CacheStorage | null = defaultStorage(),
): CachedPoll<T> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: unknown; receivedAt?: unknown } | null;
    if (!parsed || typeof parsed.receivedAt !== "number" || !Number.isFinite(parsed.receivedAt)) {
      return null;
    }
    if (!validate(parsed.data)) return null;
    return { data: parsed.data, receivedAt: parsed.receivedAt };
  } catch {
    return null;
  }
}
