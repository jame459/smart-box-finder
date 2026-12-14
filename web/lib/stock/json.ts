import "server-only";
import { randomUUID } from "node:crypto";
import { sameBoxId } from "@/lib/boxId";
import { JsonFileStore } from "@/lib/storage/jsonFile";
import type { BoxRepository } from "@/lib/storage/types";
import { computeBalance, movementsOf } from "@/lib/stock/balance";
import { assertFileMode, blankMeta } from "@/lib/stock/fileMode";
import { DEFAULT_PACK_SIZE, DEFAULT_REVIEW_DAYS } from "@/lib/stock/limits";
import { stockFileSchema, type StockFile } from "@/lib/stock/schema";
import { TEXT } from "@/lib/text";
import type {
  AddMovementResult,
  NewMovement,
  StockDataMode,
  StockMovement,
  StockRepository,
  StockSettings,
} from "@/lib/stock/types";

export type JsonStockOptions = {
  file: string;
  mode: StockDataMode;
  boxes: Pick<BoxRepository, "get">;
  defaults: { leadTimeDays: number; safetyDays: number };
  now?: () => Date; // ໃສ່ເວລາປອມໃນ test
};

// adapter ເກັບສະຕັອກໃນໄຟລ໌ JSON (real = data/stock.json, demo = data/demo/stock.json)
export class JsonStockRepository implements StockRepository {
  private readonly store: JsonFileStore<StockFile>;
  private readonly now: () => Date;

  constructor(private readonly opts: JsonStockOptions) {
    this.now = opts.now ?? (() => new Date());
    this.store = new JsonFileStore<StockFile>(
      opts.file,
      () => ({ meta: blankMeta(opts.mode), movements: [], settings: [], keys: {} }),
      (data) => {
        const parsed = stockFileSchema.safeParse(data);
        if (!parsed.success) {
          throw new Error(`ໄຟລ໌ສະຕັອກຮູບແບບບໍ່ຖືກ: ${opts.file}`);
        }
        assertFileMode(opts.file, opts.mode, parsed.data.meta);
        return parsed.data;
      },
    );
  }

  private defaultSettings(code: string): StockSettings {
    return {
      code,
      unit: TEXT.stock.defaultUnit,
      leadTimeDays: this.opts.defaults.leadTimeDays,
      safetyDays: this.opts.defaults.safetyDays,
      reviewDays: DEFAULT_REVIEW_DAYS,
      packSize: DEFAULT_PACK_SIZE,
    };
  }

  private settingsFor(file: StockFile, code: string): StockSettings {
    return file.settings.find((s) => sameBoxId(s.code, code)) ?? this.defaultSettings(code);
  }

  listMovements(code?: string): Promise<StockMovement[]> {
    return this.store.view((file) =>
      code === undefined ? [...file.movements] : movementsOf(file.movements, code),
    );
  }

  async addMovement(input: NewMovement, idempotencyKey: string): Promise<AddMovementResult> {
    // ກ່ອງຕ້ອງລົງທະບຽນແລ້ວ — ໃຊ້ລະຫັດຕາມທີ່ລົງທະບຽນ (ພິມນ້ອຍ → ເຂົ້າກ່ອງເດີມ)
    const box = await this.opts.boxes.get(input.code);
    return this.store.update<AddMovementResult>((file) => {
      const dupId = file.keys[idempotencyKey];
      if (dupId !== undefined) {
        const existing = file.movements.find((m) => m.id === dupId);
        if (existing) {
          return { result: { ok: false, reason: "duplicate_key", existing } };
        }
      }
      if (!box) return { result: { ok: false, reason: "unknown_box" } };

      const settings = this.settingsFor(file, box.code);
      const unit = input.unit ?? settings.unit;
      if (input.kind === "out") {
        const available = computeBalance(movementsOf(file.movements, box.code));
        if (input.qty > available) {
          return { result: { ok: false, reason: "insufficient", available, unit } };
        }
      }
      const movement: StockMovement = {
        id: randomUUID(),
        code: box.code,
        kind: input.kind,
        qty: input.qty,
        unit,
        at: this.now().toISOString(),
        via: input.via,
        ...(input.note ? { note: input.note } : {}),
        ...(input.recordedBy ? { recordedBy: input.recordedBy } : {}),
        ...(input.orderId ? { orderId: input.orderId } : {}),
      };
      const movements = [...file.movements, movement];
      return {
        next: { ...file, movements, keys: { ...file.keys, [idempotencyKey]: movement.id } },
        result: {
          ok: true,
          movement,
          balance: computeBalance(movementsOf(movements, box.code)),
        },
      };
    });
  }

  getSettings(code: string): Promise<StockSettings> {
    return this.store.view((file) => this.settingsFor(file, code));
  }

  listSettings(codes: string[]): Promise<StockSettings[]> {
    return this.store.view((file) => codes.map((c) => this.settingsFor(file, c)));
  }

  saveSettings(s: StockSettings): Promise<StockSettings> {
    return this.store.update((file) => {
      const rest = file.settings.filter((x) => !sameBoxId(x.code, s.code));
      return { next: { ...file, settings: [...rest, s] }, result: s };
    });
  }
}
