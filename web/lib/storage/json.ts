import "server-only";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { findByBoxId } from "@/lib/boxId";
import type { Box } from "@/lib/types";
import type { BoxRepository, CreateBoxResult } from "./types";

type FileShape = { boxes: Box[] };

// adapter ເກັບກ່ອງໃນໄຟລ໌ JSON (ໃຊ້ໃນເຄື່ອງດຽວ/LAN) — ຂຽນແບບ atomic + ຄິວ ກັນຂຽນທັບກັນ
export class JsonBoxRepository implements BoxRepository {
  private readonly file: string;
  // ຄິວ: ທຸກການອ່ານ/ຂຽນຕໍ່ທ້າຍກັນ ເຮັດທີລະອັນ
  private tail: Promise<unknown> = Promise.resolve();

  constructor(file: string) {
    this.file = path.resolve(file);
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.tail.then(task, task);
    // ຄິວຕໍ່ໄປໄດ້ ເຖິງງານກ່ອນໜ້າຈະຜິດພາດ
    this.tail = run.catch(() => undefined);
    return run;
  }

  // ໄຟລ໌ບໍ່ມີ → ວ່າງ; ໄຟລ໌ເສຍ → throw (ບໍ່ຂຽນທັບຈົນຂໍ້ມູນຫາຍ)
  private async read(): Promise<Box[]> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
    if (text.trim() === "") return [];
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`ໄຟລ໌ຂໍ້ມູນກ່ອງເສຍ (JSON ບໍ່ຖືກ): ${this.file}`);
    }
    const boxes = (data as Partial<FileShape> | null)?.boxes;
    if (!Array.isArray(boxes)) {
      throw new Error(`ໄຟລ໌ຂໍ້ມູນກ່ອງຮູບແບບບໍ່ຖືກ: ${this.file}`);
    }
    return boxes as Box[];
  }

  private async write(boxes: Box[]): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify({ boxes } satisfies FileShape, null, 2), "utf8");
    // Windows ບາງຄັ້ງ rename ທັບໄຟລ໌ເດີມລົ້ມຊົ່ວຄາວ (EPERM/EBUSY) → ລອງໃໝ່ສອງສາມເທື່ອ
    for (let attempt = 0; ; attempt++) {
      try {
        await rename(tmp, this.file);
        return;
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if (attempt >= 5 || (code !== "EPERM" && code !== "EBUSY")) {
          await rm(tmp, { force: true });
          throw e;
        }
        await new Promise((r) => setTimeout(r, 20 * (attempt + 1)));
      }
    }
  }

  list(query?: string): Promise<Box[]> {
    return this.enqueue(async () => {
      const boxes = await this.read();
      // ໃໝ່ສຸດກ່ອນ; ເວລາເທົ່າກັນ → ອັນທີ່ເພີ່ມທີຫຼັງຢູ່ກ່ອນ
      const sorted = boxes
        .map((box, index) => ({ box, index }))
        .sort(
          (a, b) =>
            b.box.createdAt.localeCompare(a.box.createdAt) || b.index - a.index,
        )
        .map((x) => x.box);
      const q = query?.normalize("NFC").trim().toLowerCase();
      if (!q) return sorted;
      return sorted.filter(
        (b) =>
          b.code.toLowerCase().includes(q) ||
          b.name.normalize("NFC").toLowerCase().includes(q),
      );
    });
  }

  get(code: string): Promise<Box | null> {
    return this.enqueue(async () => {
      const boxes = await this.read();
      return findByBoxId(boxes, code) ?? null;
    });
  }

  create(input: { code: string; name: string }): Promise<CreateBoxResult> {
    return this.enqueue(async () => {
      const boxes = await this.read();
      // ຊ້ຳແບບບໍ່ສົນຕົວພິມ (BOX-01 = box-01) → ຖືວ່າຊ້ຳ ແລະ ສົ່ງກ່ອງເດີມກັບ
      const existing = findByBoxId(boxes, input.code);
      if (existing) return { ok: false, reason: "duplicate", existing };
      const box: Box = {
        code: input.code,
        name: input.name,
        createdAt: new Date().toISOString(),
      };
      await this.write([...boxes, box]);
      return { ok: true, box };
    });
  }
}
