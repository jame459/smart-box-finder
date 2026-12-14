// zod schema ຂອງໄຟລ໌ JSON ສະຕັອກ / ໃບສັ່ງຊື້ — ໄຟລ໌ເສຍ → throw (ບໍ່ຂຽນທັບ ເພື່ອບໍ່ໃຫ້ຂໍ້ມູນຫາຍ)
import { z } from "zod";

// ປ້າຍຂອງໄຟລ໌ເດໂມ — ໃຊ້ກັນເອົາໄຟລ໌ເດໂມມາປົນກັບໂໝດຈິງ (ແລະ ກົງກັນຂ້າມ)
export const fileMetaSchema = z.object({
  dataMode: z.literal("demo"),
  simulated: z.literal(true),
  generatedFor: z.string().optional(),
  note: z.string().optional(),
});
export type FileMeta = z.infer<typeof fileMetaSchema>;

const movementSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  kind: z.enum(["in", "out", "adjust"]),
  qty: z.number().finite().min(0),
  unit: z.string(),
  at: z.string(),
  note: z.string().optional(),
  recordedBy: z.string().optional(),
  via: z.enum(["form", "chat", "order_receive"]),
  orderId: z.string().optional(),
});

const settingsSchema = z.object({
  code: z.string().min(1),
  unit: z.string().min(1),
  leadTimeDays: z.number().int().min(1),
  safetyDays: z.number().int().min(0),
  reviewDays: z.number().int().min(1),
  packSize: z.number().int().min(1),
});

export const stockFileSchema = z.object({
  meta: fileMetaSchema.optional(),
  movements: z.array(movementSchema),
  settings: z.array(settingsSchema).default([]),
  // Idempotency-Key → id ຂອງ movement
  keys: z.record(z.string(), z.string()).default({}),
});
export type StockFile = z.infer<typeof stockFileSchema>;

const orderSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ordered", "received", "cancelled"]),
  createdAt: z.string(),
  receivedAt: z.string().optional(),
  recordedBy: z.string().optional(),
  note: z.string().optional(),
  items: z.array(
    z.object({
      code: z.string().min(1),
      name: z.string(),
      qty: z.number().finite().positive(),
      unit: z.string(),
      receivedQty: z.number().finite().min(0).optional(),
    }),
  ),
});

export const ordersFileSchema = z.object({
  meta: fileMetaSchema.optional(),
  orders: z.array(orderSchema),
  keys: z.record(z.string(), z.string()).default({}),
});
export type OrdersFile = z.infer<typeof ordersFileSchema>;
