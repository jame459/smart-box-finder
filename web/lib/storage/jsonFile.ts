import "server-only";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// ຕົວຈັດການໄຟລ໌ JSON ທົ່ວໄປ ສຳລັບ adapter ໃໝ່ (ສະຕັອກ, ໃບສັ່ງຊື້)
// - ທຸກການອ່ານ/ຂຽນຕໍ່ເຂົ້າຄິວ ເຮັດທີລະອັນ (ກັນຂຽນທັບກັນ)
// - ຂຽນແບບ atomic (ໄຟລ໌ຊົ່ວຄາວ + rename)
// - ໄຟລ໌ເສຍ/ຮູບແບບບໍ່ຖືກ → throw (ບໍ່ຂຽນທັບ)
export class JsonFileStore<T> {
  readonly file: string;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(
    file: string,
    private readonly blank: () => T,
    private readonly parse: (data: unknown) => T,
  ) {
    this.file = path.resolve(file);
  }

  private enqueue<R>(task: () => Promise<R>): Promise<R> {
    const run = this.tail.then(task, task);
    this.tail = run.catch(() => undefined);
    return run;
  }

  private async read(): Promise<T> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return this.blank();
      throw e;
    }
    if (text.trim() === "") return this.blank();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`ໄຟລ໌ຂໍ້ມູນເສຍ (JSON ບໍ່ຖືກ): ${this.file}`);
    }
    return this.parse(data);
  }

  private async write(value: T): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
    // Windows ບາງຄັ້ງ rename ທັບໄຟລ໌ເດີມລົ້ມຊົ່ວຄາວ (EPERM/EBUSY) → ລອງໃໝ່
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

  // ອ່ານຢ່າງດຽວ
  view<R>(fn: (data: T) => R | Promise<R>): Promise<R> {
    return this.enqueue(async () => fn(await this.read()));
  }

  // ອ່ານ → ແກ້ → ຂຽນ (ໃນຄິວດຽວ); fn ຄືນ next ເພື່ອຂຽນ, ບໍ່ຄືນ next = ບໍ່ຂຽນ
  update<R>(
    fn: (data: T) => { next?: T; result: R } | Promise<{ next?: T; result: R }>,
  ): Promise<R> {
    return this.enqueue(async () => {
      const out = await fn(await this.read());
      if (out.next !== undefined) await this.write(out.next);
      return out.result;
    });
  }
}
