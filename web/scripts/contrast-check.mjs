// ກວດ contrast ຂອງ token ໃນ app/globals.css (WCAG 2.x): ຕົວອັກສອນປົກກະຕິ ≥ 4.5:1, ຕົວໃຫຍ່/icon/ຂອບ control ≥ 3:1
// ໃຊ້: node scripts/contrast-check.mjs  (ພິມຕາຕະລາງ; exit 1 ຖ້າມີຄູ່ທີ່ບໍ່ຜ່ານ)  — ແລະ tests/contrast.test.ts ໃຊ້ checkContrast()
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CSS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "app", "globals.css");

function block(css, startRe) {
  const m = startRe.exec(css);
  if (!m) throw new Error(`ບໍ່ພົບ block ${startRe}`);
  const from = m.index + m[0].length;
  const end = css.indexOf("\n}", from);
  return css.slice(from, end);
}

function vars(text) {
  const out = {};
  for (const m of text.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toLowerCase();
  return out;
}

export function parseTokens(css = readFileSync(CSS, "utf8")) {
  const dark = vars(block(css, /@theme static \{/));
  const light = { ...dark, ...vars(block(css, /\[data-theme="light"\] \{/)) };
  return { dark, light };
}

const lin = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const GROUPS = ["neutral", "warn", "danger", "info", "ok", "empty", "notinst"];

// [ຊື່, fg token, bg token, ຕ່ຳສຸດ]  — token ຂຶ້ນຕົ້ນດ້ວຍ # = ຄ່າຄົງທີ່
function pairs() {
  const p = [
    // ຕົວອັກສອນ (4.5)
    ["ຕົວອັກສອນ/ພື້ນ", "fg", "bg", 4.5],
    ["ຕົວອັກສອນ/ບັດ", "fg", "card", 4.5],
    ["ຕົວອັກສອນ/muted", "fg", "muted", 4.5],
    ["ຕົວຈາງ/ພື້ນ", "muted-fg", "bg", 4.5],
    ["ຕົວຈາງ/ບັດ", "muted-fg", "card", 4.5],
    ["ຕົວຈາງ/muted", "muted-fg", "muted", 4.5],
    ["ຕົວຈາງ/ພື້ນ page", "muted-fg", "page", 4.5],
    ["ຕົວຂາວ/primary (ປຸ່ມ, ບັບເບິນຜູ້ໃຊ້)", "on-primary", "primary", 4.5],
    ["ຕົວຂາວ/primary2 (ປາຍ gradient)", "on-primary", "primary2", 4.5],
    ["ຕົວ/secondary", "on-secondary", "secondary", 4.5],
    ["ຕົວ/accent", "on-accent", "accent", 4.5],
    ["ຕົວ/destructive", "on-destructive", "destructive", 4.5],
    ["ລິ້ງ/ພື້ນ", "link", "bg", 4.5],
    ["ລິ້ງ/ບັດ", "link", "card", 4.5],
    ["ຕົວມືດ/lime (ປ້າຍ ຮ່າງ)", "on-lime", "lime", 4.5],
    ["ຕົວມືດ/butter (icon ບັດຮ່າງ)", "on-butter", "butter", 4.5],
    ["ຕົວ/ບັບເບິນ AI", "on-ai", "ai", 4.5],
    ["ຕົວ/ຫົວແຊັດ", "hdr-fg", "hdr", 4.5],
    ["ຕົວຍ່ອຍ/ຫົວແຊັດ", "hdr-sub", "hdr", 4.5],
    // ວັດຖຸ/ຂອບ control (3)
    ["ຂອບ control/ພື້ນ", "border", "bg", 3],
    ["ຂອບ control/ບັດ", "border", "card", 3],
    ["focus ring/ພື້ນ", "ring", "bg", 3],
    ["focus ring/ບັດ", "ring", "card", 3],
    ["primary (ປຸ່ມ)/ພື້ນ", "primary", "bg", 3],
    ["primary (ປຸ່ມ)/ບັດ", "primary", "card", 3],
    ["accent (ຕາ mascot)/ບັດ", "accent", "card", 3],
    ["destructive/ພື້ນ", "destructive", "bg", 3],
  ];
  for (const g of GROUPS) {
    p.push([`ສະຖານະ ${g}: ຕົວ/ພື້ນ`, `st-${g}-fg`, `st-${g}-bg`, 4.5]);
    p.push([`ສະຖານະ ${g}: ຂອບ/ພື້ນຂອງມັນ`, `st-${g}-border`, `st-${g}-bg`, 3]);
    p.push([`ສະຖານະ ${g}: ພື້ນບັດ ເທິງ page`, `st-${g}-fg`, "bg", 4.5]);
  }
  return p;
}

export function checkContrast() {
  const t = parseTokens();
  const rows = [];
  for (const theme of ["dark", "light"]) {
    for (const [name, fg, bg, min] of pairs()) {
      const a = t[theme][fg];
      const b = t[theme][bg];
      if (!a || !b) {
        rows.push({ theme, name, fg, bg, ratio: 0, min, pass: false, missing: true });
        continue;
      }
      const r = ratio(a, b);
      rows.push({ theme, name, fg: `${fg} ${a}`, bg: `${bg} ${b}`, ratio: Math.round(r * 100) / 100, min, pass: r >= min });
    }
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const rows = checkContrast();
  for (const r of rows) {
    console.log(`${r.pass ? "ຜ່ານ" : "ບໍ່ຜ່ານ"}\t${r.theme}\t${r.ratio}\t(≥${r.min})\t${r.name}\t${r.fg}  /  ${r.bg}`);
  }
  const bad = rows.filter((r) => !r.pass);
  console.log(`\nລວມ ${rows.length} ຄູ່ · ບໍ່ຜ່ານ ${bad.length}`);
  process.exit(bad.length ? 1 : 0);
}
