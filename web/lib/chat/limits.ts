// ຂີດຈຳກັດຄຳຖາມ (ຫົວຂໍ້ 3.2 / 3.4) — pure ບໍ່ມີ I/O; ເວລາຮັບເຂົ້າເພື່ອ test ດ້ວຍເວລາປອມ

// ນັບຄຳຂໍໃນໜ້າຕ່າງເວລາ ຕໍ່ key (IP)
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // ນັບ 1 ຄັ້ງ; ເກີນ max → ok:false ພ້ອມເວລາທີ່ຕ້ອງລໍ (ບໍ່ນັບຄຳຂໍທີ່ຖືກປະຕິເສດ)
  hit(key: string, max: number): { ok: true } | { ok: false; retryAfterMs: number } {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs);
    if (recent.length >= max) {
      this.hits.set(key, recent);
      return { ok: false, retryAfterMs: Math.max(1, this.windowMs - (t - recent[0])) };
    }
    recent.push(t);
    this.hits.set(key, recent);
    // ກັນ Map ໃຫຍ່ຂຶ້ນເລື້ອຍໆ
    if (this.hits.size > 2000) {
      for (const [k, v] of this.hits) if (v.every((x) => t - x >= this.windowMs)) this.hits.delete(k);
    }
    return { ok: true };
  }
}

// ເພດານການໃຊ້ AI ຕໍ່ວັນ (ເກັບລົງໄຟລ໌ — ເບື້ອງຫຼັງຢູ່ lib/storage/chatUsage.ts)
export interface DailyUsage {
  // ໃຊ້ 1 ຄັ້ງຖ້າຍັງບໍ່ເຖິງເພດານ; true = ໃຊ້ໄດ້
  consume(limit: number): Promise<boolean>;
  // ໃຊ້ໄປແລ້ວເທົ່າໃດໃນມື້ນີ້
  used(): Promise<number>;
}

// ຂໍ້ຄວາມທີ່ຜູ້ໃຊ້ເຫັນໃນ 429: ວິນາທີ (ປັດຂຶ້ນ)
export function retrySeconds(ms: number): number {
  return Math.max(1, Math.ceil(ms / 1000));
}
