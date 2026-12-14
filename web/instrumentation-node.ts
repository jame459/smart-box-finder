// ກວດ env ຕອນ server ເລີ່ມ (ແລ່ນສະເພາະ Node.js runtime — ຖືກເອີ້ນຈາກ instrumentation.ts)
// - production (next start): env ຜິດ → ພິມຂໍ້ຄວາມລາວຊັດເຈນ ແລ້ວປິດ process (exit 1) — server ບໍ່ຮັບ request ຕໍ່ຢ່າງງຽບໆ
// - dev (next dev): ພິມຂໍ້ຄວາມລາວຊັດເຈນ ແຕ່ **ບໍ່ throw** (Next 16 ຈະປິດ dev server ຖ້າ register() throw — ຢືນຢັນຮອບ 3)
//   server ຍັງເປີດຢູ່ ແລະ ທຸກ request ທີ່ອ່ານ env ຈະຕອບ error ເອງ (API ຕອບ 500) ຈົນກວ່າຈະແກ້ .env.local
import path from "node:path";
import { assertChatConfig } from "@/lib/chat/model";
import { readSlotConfig, readStorageConfig } from "@/lib/env";
import { assertStockConfig } from "@/lib/stock";
import { assertStorageConfig } from "@/lib/storage";
import { TEXT } from "@/lib/text";

export function runStartupChecks(): void {
  try {
    assertStorageConfig();
    readSlotConfig();
    const stock = assertStockConfig();
    const chat = assertChatConfig();

    // ພິມໂໝດຂໍ້ມູນສະຕັອກ (ຂໍ້ມູນຈິງ / ເດໂມ) — ເຫັນຊັດຕອນເລີ່ມ
    console.log(
      `[Smart Box] ${stock.mode === "demo" ? TEXT.stock.startup.demo : TEXT.stock.startup.real}`,
    );
    if (stock.mode === "demo") {
      // ເດໂມຕ້ອງໃຊ້ກ່ອງເດໂມຄູ່ກັນ (BOX_JSON_FILE=./data/demo/boxes.json) ບໍ່ດັ່ງນັ້ນກ່ອງຈິງຈະປົນກັບສະຕັອກຈຳລອງ
      const boxFile = path.resolve(readStorageConfig().jsonFile);
      if (boxFile !== stock.expectedBoxFile) {
        console.warn(`[Smart Box] ${TEXT.stock.startup.boxFileMismatch(boxFile, stock.expectedBoxFile)}`);
      }
    } else if (stock.mode === "real" && chat.provider === "gemini") {
      console.warn(`[Smart Box] ${TEXT.chat.log.geminiRealData}`);
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`\n[Smart Box] ຕັ້ງຄ່າ .env.local ຜິດ: ${message}\n`);
    if (process.env.NODE_ENV === "production") process.exit(1);
    console.error(
      "[Smart Box] (dev) server ຍັງເປີດຢູ່ — API ທີ່ໃຊ້ຄ່ານີ້ຈະຕອບ error ຈົນກວ່າຈະແກ້ .env.local\n",
    );
  }
}
