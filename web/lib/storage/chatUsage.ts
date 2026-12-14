import "server-only";
import path from "node:path";
import type { DailyUsage } from "@/lib/chat/limits";
import { dayNumber, dayToIso } from "@/lib/forecast";
import { JsonFileStore } from "@/lib/storage/jsonFile";

type Usage = { date: string; count: number };

function parseUsage(data: unknown): Usage {
  const o = data as Partial<Usage> | null;
  if (
    !o ||
    typeof o.date !== "string" ||
    typeof o.count !== "number" ||
    !Number.isFinite(o.count) ||
    o.count < 0
  ) {
    throw new Error("ໄຟລ໌ chat-usage.json ຮູບແບບບໍ່ຖືກ");
  }
  return { date: o.date, count: o.count };
}

export function chatUsageFile(): string {
  return path.join(process.cwd(), "data", "chat-usage.json");
}

// ນັບຄຳຖາມ AI ຕໍ່ມື້ (ເຂດເວລາວຽງຈັນ) — ຂຽນ atomic ຜ່ານ JsonFileStore
export class JsonDailyUsage implements DailyUsage {
  private readonly store: JsonFileStore<Usage>;

  constructor(
    file: string,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.store = new JsonFileStore<Usage>(file, () => ({ date: "", count: 0 }), parseUsage);
  }

  private today(): string {
    return dayToIso(dayNumber(this.now()));
  }

  consume(limit: number): Promise<boolean> {
    const today = this.today();
    return this.store.update((cur) => {
      const count = cur.date === today ? cur.count : 0;
      if (count >= limit) return { result: false };
      return { next: { date: today, count: count + 1 }, result: true };
    });
  }

  used(): Promise<number> {
    const today = this.today();
    return this.store.view((cur) => (cur.date === today ? cur.count : 0));
  }
}
