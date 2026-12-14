// ສ້າງຂໍ້ມູນເດໂມ (ຈຳລອງ) ປະຫວັດສະຕັອກ 30 ມື້ — ຫົວຂໍ້ 5.5 ຂອງ docs/frontend/CHATBOT_PLAN.md
//   npm run seed:demo-stock   → ຂຽນທັບ 3 ໄຟລ໌ໃນ data/demo/ (boxes, stock, orders)
//   npm run demo:reset        → ລຶບ 3 ໄຟລ໌ເດໂມ ແລ້ວສ້າງໃໝ່ (ໃຊ້ກ່ອນທຸກຮອບ present / ຊ້ອມ)
// ກົດຄວາມປອດໄພ: ຂຽນສະເພາະໂຟນເດີທີ່ຊື່ລົງທ້າຍ data/demo — path ອື່ນ → ປະຕິເສດ; ບໍ່ແຕະ data/boxes.json, data/stock.json ຈິງ
// ຜົນຄືເກົ່າທຸກ byte ໃນມື້ດຽວກັນ (seed ຄົງທີ່ + ວັນທີອ້າງອີງ = ວັນທີແລ່ນ)
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// ໜ່ວຍເລີ່ມຕົ້ນ/ຄ່າເລີ່ມຕົ້ນຂອງລະບົບ (ກົງກັບ lib/text.ts + .env.example)
const DEFAULT_LEAD = 3;
const DEFAULT_SAFETY = 2;
const DEFAULT_REVIEW = 7;
const HISTORY_DAYS = 30;
const WINDOW_DAYS = 28; // ກົງກັບ window ຂອງສູດໃນ 5.4
const RECORDERS = ["ພະນັກງານສາງ A", "ພະນັກງານສາງ B"];
const SIM = "ຂໍ້ມູນຈຳລອງ";

// 1 ກ່ອງ = 1 ສິນຄ້າ. cover = ຄົງເຫຼືອປັດຈຸບັນ ເປັນຈຳນວນມື້ທີ່ໃຊ້ໄດ້ (ຄົງເຫຼືອ ÷ ຄ່າສະເລ່ຍ/ມື້)
//   ROP = avg × (lead 3 + safety 2) = avg × 5 → cover > 5 = ok, ≤ 5 = low, 0 = out
// ຊື່ສິນຄ້າເປັນລາວທີ່ເປັນໄປໄດ້ໃນໂຮງງານຫຍິບ — ຄົນລາວຄວນກວດ (CQ11)
export const DEMO_ITEMS = [
  { code: "BOX-01", name: "ກະດຸມດຳ ຂະໜາດ 12 ມມ", unit: "ອັນ", avg: 42, cover: 20, pack: 100 },
  { code: "BOX-02", name: "ສາຍໄຟ 2.5 ມມ", unit: "ແມັດ", avg: 25, cover: 3.5, pack: 50 }, // low
  { code: "BOX-03", name: "ນັອດ M6", unit: "ອັນ", avg: 60, cover: 14, pack: 100 },
  { code: "BOX-04", name: "ເທບກາວໃສ", unit: "ມ້ວນ", avg: 6, cover: 0, pack: 6, restock: false }, // out
  { code: "BOX-05", name: "ຊິບ YKK 5 ມມ", unit: "ເສັ້ນ", avg: 18, cover: 2.5, pack: 20, ordered: true }, // ordered
  { code: "BOX-06", name: "ດ້າຍຫຍິບ ສີຂາວ", unit: "ມ້ວນ", avg: 10, cover: 9, pack: 10 },
  { code: "BOX-07", name: "ເຂັມຈັກຫຍິບ", unit: "ອັນ", avg: 15, cover: 4, pack: 25 }, // low
  { code: "BOX-08", name: "ຖົງມືຜ້າ", unit: "ຄູ່", avg: 8, cover: 25, pack: 12 },
  { code: "BOX-09", name: "ປ້າຍຜ້າ", unit: "ແຜ່ນ", avg: 30, cover: 12, pack: 100 },
  { code: "BOX-10", name: "ແຖບຢາງຢືດ", unit: "ແມັດ", avg: 20, cover: 10, pack: 50 },
  // ສິນຄ້າໃໝ່ 3 ມື້ → ຂໍ້ມູນບໍ່ພໍທຳນາຍ (confidence none)
  { code: "BOX-11", name: "ສະຕິກເກີຕິດຫີບ", unit: "ມ້ວນ", avg: 5, cover: 8, pack: 10, days: 3 },
];

// ຕົວສຸ່ມແບບຄົງທີ່ (mulberry32) — ຜົນຄືເກົ່າສະເໝີ
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n, w = 2) => String(n).padStart(w, "0");

// ວັນທີອ້າງອີງ (ເວລາທ້ອງຖິ່ນ) + offset ມື້ + ຊົ່ວໂມງ:ນາທີ → ISO
function at(today, offsetDays, hour, minute) {
  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + offsetDays,
    hour,
    minute,
    0,
    0,
  ).toISOString();
}

function weekday(today, offsetDays) {
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays).getDay();
}

// ມື້ເຮັດວຽກຫຼາຍ ມື້ພັກໜ້ອຍ: ອາທິດ = ພັກ, ເສົາ = ເຄິ່ງມື້
const DAY_FACTOR = [0, 1, 1, 1, 1, 1, 0.5];

// ສ້າງ movements ຂອງ 1 ລາຍການ (ຄິດຍ້ອນຫຼັງຈາກຄົງເຫຼືອປັດຈຸບັນ ເພື່ອບໍ່ໃຫ້ຕິດລົບກາງທາງ)
function buildItemMovements(today, item, index) {
  const rng = makeRng(1000 + index * 77);
  const days = item.days ?? HISTORY_DAYS;
  const start = -days; // offset ຂອງມື້ທຳອິດ (ມື້ນີ້ = 0)
  const window = Math.min(days, WINDOW_DAYS);

  // ຮອບສັ່ງຕາມມື້: ເບີກ 2 ຄັ້ງ/ມື້ (60% / 40%)
  /** @type {{offset:number, kind:'in'|'out', qty:number, h:number, m:number}[]} */
  const events = [];
  let windowOut = 0;
  const phase = Math.floor(rng() * 9);
  // ສິນຄ້າໃໝ່: ເບີກ 2 ມື້ (ບໍ່ແມ່ນວັນອາທິດ) ໃນ 3 ມື້ຜ່ານມາ → outDays = 2 (< 3)
  const newItemOutDays = item.days
    ? [-1, -2, -3].filter((o) => weekday(today, o) !== 0).slice(0, 2)
    : [];
  for (let o = start; o <= -1; o++) {
    let total;
    if (item.days) {
      total = newItemOutDays.includes(o) ? Math.round(item.avg * (0.8 + rng() * 0.4)) : 0;
    } else {
      const factor = DAY_FACTOR[weekday(today, o)];
      total = Math.round(item.avg * factor * (0.6 + rng() * 0.8));
    }
    if (o >= -window) windowOut += total;
    if (item.restock !== false && !item.days && (o - start + phase) % 9 === 0 && o > start) {
      events.push({ offset: o, kind: "in", qty: Math.round(item.avg * 7), h: 8, m: 15 });
    }
    if (total > 0) {
      const first = Math.round(total * 0.6);
      events.push({ offset: o, kind: "out", qty: first, h: 9, m: 30 });
      if (total - first > 0) events.push({ offset: o, kind: "out", qty: total - first, h: 14, m: 30 });
    }
  }

  const avg = windowOut / window;
  const target = item.cover === 0 ? 0 : Math.round(avg * item.cover);

  // ຍ້ອນຫຼັງ: ຄົງເຫຼືອກ່ອນແຕ່ລະເຫດການ = ຫຼັງ + out / − in (in ຖືກຈຳກັດບໍ່ໃຫ້ຄົງເຫຼືອກ່ອນຕິດລົບ)
  let balance = target;
  const kept = [];
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === "out") {
      balance += e.qty;
      kept.push(e);
    } else {
      const q = Math.min(e.qty, balance);
      if (q > 0) {
        balance -= q;
        kept.push({ ...e, qty: q });
      }
    }
  }
  kept.reverse();

  const out = [];
  out.push({
    code: item.code,
    kind: "adjust",
    qty: balance,
    unit: item.unit,
    at: at(today, start, 7, 0),
    note: `ນັບສະຕັອກເລີ່ມຕົ້ນ (${SIM})`,
    via: "form",
  });
  kept.forEach((e, i) => {
    const who = RECORDERS[Math.floor(rng() * RECORDERS.length)];
    out.push({
      code: item.code,
      kind: e.kind,
      qty: e.qty,
      unit: item.unit,
      at: at(today, e.offset, e.h, e.m),
      ...(e.kind === "in" ? { note: "ຮັບຂອງເຂົ້າສາງ" } : {}),
      recordedBy: who,
      via: e.kind === "out" && i % 5 === 4 ? "chat" : "form",
    });
  });
  return { movements: out, avg, target };
}

/**
 * ສ້າງຂໍ້ມູນເດໂມທັງຊຸດ (ຟັງຊັນລ້ວນ — ບໍ່ຂຽນໄຟລ໌)
 * @param {Date} today ວັນທີອ້າງອີງ (ເວລາທ້ອງຖິ່ນ) — ຄ່າເລີ່ມຕົ້ນ = ມື້ນີ້
 */
export function buildDemoData(today = new Date()) {
  const meta = {
    dataMode: "demo",
    simulated: true,
    generatedFor: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
    note: "ຂໍ້ມູນຈຳລອງສຳລັບເດໂມ — ບໍ່ແມ່ນຂໍ້ມູນຈິງ",
  };

  const all = [];
  const settings = [];
  const boxes = [];
  const stats = {};
  DEMO_ITEMS.forEach((item, index) => {
    const { movements, avg } = buildItemMovements(today, item, index);
    stats[item.code] = { avg };
    all.push(...movements.map((m, seq) => ({ ...m, _order: index * 100_000 + seq })));
    settings.push({
      code: item.code,
      unit: item.unit,
      leadTimeDays: DEFAULT_LEAD,
      safetyDays: DEFAULT_SAFETY,
      reviewDays: DEFAULT_REVIEW,
      packSize: item.pack,
    });
    boxes.push({
      code: item.code,
      name: item.name,
      createdAt: item.days ? at(today, -item.days, 6, 50) : at(today, -(HISTORY_DAYS + 1), 8, 0),
    });
  });

  // ລຽງຕາມເວລາ (ເທົ່າກັນ → ຕາມລຳດັບເດີມ) ແລ້ວໃສ່ id ຕາມລຳດັບ
  all.sort((a, b) => a.at.localeCompare(b.at) || a._order - b._order);
  const movements = all.map((m, i) => {
    const { _order, ...rest } = m;
    void _order;
    return { id: `mv_demo_${pad(i + 1, 4)}`, ...rest };
  });

  // ໃບສັ່ງຊື້ 1 ໃບ ສະຖານະ ordered (ລໍຮັບ) ຂອງລາຍການທີ່ໃກ້ໝົດ
  const orderedItem = DEMO_ITEMS.find((i) => i.ordered);
  const orders = [];
  if (orderedItem) {
    const balance = movements
      .filter((m) => m.code === orderedItem.code)
      .reduce((b, m) => (m.kind === "adjust" ? m.qty : m.kind === "in" ? b + m.qty : b - m.qty), 0);
    const need = stats[orderedItem.code].avg * (DEFAULT_LEAD + DEFAULT_REVIEW + DEFAULT_SAFETY) - balance;
    const qty = Math.max(orderedItem.pack, Math.ceil(need / orderedItem.pack) * orderedItem.pack);
    orders.push({
      id: "ord_demo_001",
      status: "ordered",
      createdAt: at(today, -1, 15, 0),
      items: [{ code: orderedItem.code, name: orderedItem.name, qty, unit: orderedItem.unit }],
      note: `ໃບສັ່ງຕົວຢ່າງ (${SIM})`,
      recordedBy: RECORDERS[0],
    });
  }

  return {
    boxes: { boxes },
    stock: { meta, movements, settings, keys: {} },
    orders: { meta, orders, keys: {} },
  };
}

// ປະຕິເສດທຸກ path ທີ່ບໍ່ແມ່ນ .../data/demo — ກັນຂຽນທັບຂໍ້ມູນຈິງ
export function assertDemoDir(dir) {
  const resolved = path.resolve(dir);
  if (path.basename(resolved) !== "demo" || path.basename(path.dirname(resolved)) !== "data") {
    throw new Error(`ປະຕິເສດ: ຂຽນໄດ້ສະເພາະໂຟນເດີ data/demo ເທົ່ານັ້ນ (ໄດ້ຮັບ: ${resolved})`);
  }
  return resolved;
}

export const DEMO_FILES = ["boxes.json", "stock.json", "orders.json"];

function writeAtomic(file, value) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
  renameSync(tmp, file);
}

/**
 * ຂຽນຂໍ້ມູນເດໂມລົງໂຟນເດີ (ຕ້ອງເປັນ data/demo)
 * @param {{dir: string, reset?: boolean, today?: Date}} opts
 */
export function seedDemo({ dir, reset = false, today = new Date() }) {
  const target = assertDemoDir(dir);
  mkdirSync(target, { recursive: true });
  if (reset) {
    // ລຶບສະເພາະ 3 ໄຟລ໌ເດໂມ (ບໍ່ລຶບທັງໂຟນເດີ)
    for (const f of DEMO_FILES) {
      const p = path.join(target, f);
      if (existsSync(p)) rmSync(p);
    }
  }
  const data = buildDemoData(today);
  writeAtomic(path.join(target, "boxes.json"), data.boxes);
  writeAtomic(path.join(target, "stock.json"), data.stock);
  writeAtomic(path.join(target, "orders.json"), data.orders);
  return { target, data };
}

function main() {
  const args = process.argv.slice(2);
  const dirIndex = args.indexOf("--dir");
  const dir = dirIndex >= 0 ? args[dirIndex + 1] : path.join(process.cwd(), "data", "demo");
  try {
    const { target, data } = seedDemo({ dir, reset: args.includes("--reset") });
    console.log(`ສ້າງຂໍ້ມູນເດໂມ (ຈຳລອງ) ແລ້ວ: ${target}`);
    console.log(
      `  ກ່ອງ ${data.boxes.boxes.length} · ປະຫວັດ ${data.stock.movements.length} ລາຍການ · ໃບສັ່ງຊື້ ${data.orders.orders.length} ໃບ`,
    );
    console.log("ໃຊ້ໂໝດເດໂມ: STOCK_DATA_MODE=demo ແລະ BOX_JSON_FILE=./data/demo/boxes.json ໃນ .env.local ແລ້ວ restart server");
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}

