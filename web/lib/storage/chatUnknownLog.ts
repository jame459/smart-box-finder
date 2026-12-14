import "server-only";
import { appendFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { cleanText } from "@/lib/chat/toolkit";

// ເກັບຂໍ້ຄວາມທີ່ rules ບໍ່ເຂົ້າໃຈ (ສະເພາະວັນທີ + ຂໍ້ຄວາມ — ບໍ່ມີ IP/ເວລາລະອຽດ) ໄວ້ຂະຫຍາຍ lexicon
// ຈຳກັດ 1 MB: ເຕັມແລ້ວຢຸດຂຽນ
export const UNKNOWN_LOG_MAX_BYTES = 1_000_000;

export function unknownLogFile(): string {
  return path.join(process.cwd(), "data", "chat-unknown.log");
}

export async function appendUnknownLog(text: string, now: Date = new Date()): Promise<void> {
  const file = unknownLogFile();
  const line = `${now.toISOString().slice(0, 10)}\t${cleanText(text, 200)}\n`;
  try {
    const size = await stat(file).then(
      (s) => s.size,
      () => 0,
    );
    if (size + Buffer.byteLength(line) > UNKNOWN_LOG_MAX_BYTES) return;
    await mkdir(path.dirname(file), { recursive: true });
    await appendFile(file, line, "utf8");
  } catch {
    // ເກັບ log ບໍ່ໄດ້ ບໍ່ກະທົບຄຳຕອບ
  }
}
