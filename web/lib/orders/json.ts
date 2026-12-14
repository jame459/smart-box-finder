import "server-only";
import { randomUUID } from "node:crypto";
import { JsonFileStore } from "@/lib/storage/jsonFile";
import { assertFileMode, blankMeta } from "@/lib/stock/fileMode";
import { ordersFileSchema, type OrdersFile } from "@/lib/stock/schema";
import type {
  CreateOrderResult,
  Order,
  OrderDraft,
  OrderRepository,
  OrderStatus,
  SetOrderStatusResult,
  StockDataMode,
} from "@/lib/stock/types";

export type JsonOrderOptions = {
  file: string;
  mode: StockDataMode;
  now?: () => Date;
};

// adapter ເກັບໃບສັ່ງຊື້ພາຍໃນໃນໄຟລ໌ JSON (ໃບສັ່ງພາຍໃນ — ບໍ່ໄດ້ສົ່ງຫາຜູ້ສະໜອງ)
export class JsonOrderRepository implements OrderRepository {
  private readonly store: JsonFileStore<OrdersFile>;
  private readonly now: () => Date;

  constructor(opts: JsonOrderOptions) {
    this.now = opts.now ?? (() => new Date());
    this.store = new JsonFileStore<OrdersFile>(
      opts.file,
      () => ({ meta: blankMeta(opts.mode), orders: [], keys: {} }),
      (data) => {
        const parsed = ordersFileSchema.safeParse(data);
        if (!parsed.success) {
          throw new Error(`ໄຟລ໌ໃບສັ່ງຊື້ຮູບແບບບໍ່ຖືກ: ${opts.file}`);
        }
        assertFileMode(opts.file, opts.mode, parsed.data.meta);
        return parsed.data;
      },
    );
  }

  list(status?: OrderStatus): Promise<Order[]> {
    return this.store.view((file) =>
      file.orders
        .map((order, index) => ({ order, index }))
        .filter((x) => status === undefined || x.order.status === status)
        // ໃໝ່ສຸດກ່ອນ; ເວລາເທົ່າກັນ → ອັນທີ່ເພີ່ມທີຫຼັງຢູ່ກ່ອນ
        .sort(
          (a, b) => b.order.createdAt.localeCompare(a.order.createdAt) || b.index - a.index,
        )
        .map((x) => x.order),
    );
  }

  create(
    draft: OrderDraft,
    idempotencyKey: string,
    recordedBy?: string,
  ): Promise<CreateOrderResult> {
    return this.store.update<CreateOrderResult>((file) => {
      const dupId = file.keys[idempotencyKey];
      const existing = dupId ? file.orders.find((o) => o.id === dupId) : undefined;
      if (existing) return { result: { order: existing, created: false } };
      const order: Order = {
        id: randomUUID(),
        status: "ordered",
        createdAt: this.now().toISOString(),
        items: draft.items.map((i) => ({ ...i })),
        ...(draft.note ? { note: draft.note } : {}),
        ...(recordedBy ? { recordedBy } : {}),
      };
      return {
        next: {
          ...file,
          orders: [...file.orders, order],
          keys: { ...file.keys, [idempotencyKey]: order.id },
        },
        result: { order, created: true },
      };
    });
  }

  setStatus(
    id: string,
    status: Exclude<OrderStatus, "ordered">,
    opts?: { receivedQty?: Record<string, number> },
  ): Promise<SetOrderStatusResult> {
    return this.store.update<SetOrderStatusResult>((file) => {
      const current = file.orders.find((o) => o.id === id);
      if (!current) return { result: { ok: false, reason: "not_found" } };
      if (current.status !== "ordered") {
        return { result: { ok: false, reason: "bad_transition" } };
      }
      const order: Order = {
        ...current,
        status,
        ...(status === "received" && opts?.receivedQty
          ? {
              items: current.items.map((i) => ({
                ...i,
                receivedQty: opts.receivedQty?.[i.code.toLowerCase()] ?? 0,
              })),
            }
          : {}),
        ...(status === "received" ? { receivedAt: this.now().toISOString() } : {}),
      };
      return {
        next: { ...file, orders: file.orders.map((o) => (o.id === id ? order : o)) },
        result: { ok: true, order },
      };
    });
  }
}
