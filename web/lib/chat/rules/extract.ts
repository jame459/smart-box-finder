// ດຶງຂໍ້ມູນຈາກຂໍ້ຄວາມ (ຂັ້ນຕອນ 2 ຂອງ 4.2): ລະຫັດກ່ອງ → ຊື່ກ່ອງ → ເລກຊ່ອງ
// ລະຫັດ/ຊື່ກ່ອງຖືກກວດກັບ BoxRepository ເທົ່ານັ້ນ (ບໍ່ເດົາ) — ຂໍ້ມູນທີ່ໄດ້ມາຈາກ server ສະເໝີ
import { isValidBoxId } from "@/lib/boxId";
import { allLaoWords } from "@/lib/chat/rules/lexicon";
import { normalizeMatch, normalizeText } from "@/lib/chat/rules/normalize";
import { NUMBER_WORD_ANY, NUMBER_WORD_RUN, parseLaoNumber, UNIT_WORDS } from "@/lib/chat/rules/number";
import { cleanText, type ToolContext } from "@/lib/chat/toolkit";
import type { Box } from "@/lib/types";

const MAX_CANDIDATES = 5;
const NAME_MAX = 100;

export type Entities = {
  // ກ່ອງທີ່ລົງທະບຽນແລ້ວ ແລະ ໄດ້ຂໍ້ສະຫຼຸບແນ່ນອນ 1 ກ່ອງ
  box: Box | null;
  // ກົງຫຼາຍກ່ອງ → ຖາມກັບ (ຢ່າງຫຼາຍ 5)
  candidates: Box[];
  // token ທີ່ຄ້າຍລະຫັດກ່ອງ (ຖືກຮູບແບບ) ແຕ່ບໍ່ໄດ້ລົງທະບຽນ — ສະແດງຕາມທີ່ພິມ
  unregisteredCode: string | null;
  // ກ່ອງທີ່ລະຫັດໃກ້ຄຽງກັບ unregisteredCode (ຄຳນຳໜ້າດຽວກັນ + ເລກເທົ່າກັນ ເຊັ່ນ BOX-1 ↔ BOX-01) — ໃຊ້ຖາມກັບ
  near: Box[];
  // ເລກຊ່ອງທີ່ພົບຫຼັງຄຳວ່າ "ຊ່ອງ" (ອາດນອກຊ່ວງ 1–6) ; null = ບໍ່ມີ
  slotNumber: number | null;
  // ຈຳນວນ: ເລກທຳອິດທີ່ບໍ່ແມ່ນສ່ວນຂອງລະຫັດ/ຊື່ກ່ອງ/ເລກຊ່ອງ (ຮອງຮັບທົດສະນິຍົມ "2.5"); null = ບໍ່ມີ
  qty: number | null;
  // ໜ່ວຍທີ່ພິມຕິດຈຳນວນ (ເຊັ່ນ "ອັນ", "ແມັດ") — ໃຊ້ເຕືອນເມື່ອບໍ່ກົງກັບໜ່ວຍຂອງລາຍການ; null = ບໍ່ໄດ້ພິມ
  unit: string | null;
  // ຂໍ້ຄວາມ (ລາຕິນນ້ອຍ, ເລກລາວ→ອາຣາບິກ) ທີ່ຕັດສ່ວນລະຫັດ/ຊື່ກ່ອງອອກແລ້ວ — ໃຊ້ຈັບຄຳສຳຄັນ
  // (ກັນ "ສາຍໄຟ" ທີ່ເປັນຊື່ກ່ອງ ໄປກົງຄຳວ່າ "ໄຟ")
  masked: string;
  // ສ່ວນທີ່ເຫຼືອຫຼັງຕັດຄຳສຳຄັນ/ຄຳເຕີມ/ລະຫັດ — ໃຊ້ເປັນຊື່ຮ່າງລົງທະບຽນ
  residue: string;
};

// token ທີ່ "ຄ້າຍລະຫັດ": ມີຕົວອັກສອນ + (ມີເລກ ຫຼື ຂີດ/ຈຸດ ຢູ່ກາງ) — ຄຳອັງກິດລ້ວນ (box, ok) ບໍ່ນັບ
export function looksLikeCode(token: string): boolean {
  if (!isValidBoxId(token) || token.length < 3) return false;
  if (!/[A-Za-z]/.test(token)) return false;
  // ມີຂີດ/ຈຸດຢູ່ກາງ (BOX-99) ຫຼື ຕົວອັກສອນ+ເລກ ຍາວ ≥ 4 (G123) — "M8" / "M6" (ຂະໜາດນັອດ) ບໍ່ນັບເປັນລະຫັດ
  if (/[A-Za-z0-9][-_.:][A-Za-z0-9]/.test(token)) return true;
  return token.length >= 4 && /\d/.test(token);
}

// ເລກເປັນຄຳ (ຍາວກ່ອນ) — "ຊ່ອງສາມ" = ຊ່ອງ 3
const NUMBER_WORDS: [string, number][] = [
  ["ໜຶ່ງ", 1],
  ["ສອງ", 2],
  ["ສາມ", 3],
  ["ສີ່", 4],
  ["ຫ້າ", 5],
  ["ຫົກ", 6],
  ["ເຈັດ", 7],
  ["ແປດ", 8],
  ["ເກົ້າ", 9],
  ["ສິບ", 10],
];

// ຄຳລົງທ້າຍແບບສຸພາບ (ຕັດສະເພາະທ້າຍຂໍ້ຄວາມ ເພື່ອບໍ່ຕັດກາງຄຳອື່ນ)
const POLITE_ENDINGS = ["ຄ່ະ", "ຄະ", "ເດີ້", "ເດີ", "ແດ່", "ໄດ໋", "ຄັບ", "ຄ້າບ", "ເນາະ", "ນໍ", "ຈ້າ"];

export function stripPolite(text: string): string {
  let s = text.trim();
  for (let guard = 0; guard < 4; guard++) {
    const end = POLITE_ENDINGS.find((p) => s.length > p.length && s.endsWith(p));
    if (!end) break;
    s = s.slice(0, s.length - end.length).trim();
  }
  return s;
}

// ໃຊ້ສ້າງ regex ຂອງເລກຊ່ອງ: ຕົວເລກ ຫຼື ຄຳເລກ
const SLOT_NUMBER_RE = new RegExp(
  `ຊ່ອງ\\s*(?:ທີ\\s*)?(\\d{1,9}|${NUMBER_WORDS.map(([w]) => w).join("|")})`,
);

function stripEdges(token: string): string {
  return token.replace(/^[-_.:]+|[-_.:]+$/g, "");
}

const blank = (s: string, from: number, len: number) =>
  s.slice(0, from) + " ".repeat(len) + s.slice(from + len);

export async function extractEntities(raw: string, ctx: ToolContext): Promise<Entities> {
  const normalized = normalizeText(raw);
  const text = stripPolite(normalized); // ຮັກສາຕົວພິມ (ສຳລັບສະແດງລະຫັດ)
  const lower = text.toLowerCase();
  // ຂໍ້ຄວາມກ່ອນຕັດຄຳລົງທ້າຍ — ໃຊ້ຈັບຊື່ກ່ອງທີ່ລົງທ້າຍຄ້າຍຄຳສຸພາບ ("ສາຍຄັບ")
  const fullLower = normalized.toLowerCase();
  let masked = lower;

  // 1) ລະຫັດກ່ອງ: ທຸກ token ລາຕິນທີ່ຖືກຮູບແບບ → ກວດກັບ repository (ບໍ່ສົນຕົວພິມ)
  const found: Box[] = [];
  let unregisteredCode: string | null = null;
  for (const m of text.matchAll(/[A-Za-z0-9_.:-]+/g)) {
    const token = m[0];
    const variants = [token, stripEdges(token)].filter((v, i, a) => v !== "" && a.indexOf(v) === i);
    let hit: Box | undefined;
    for (const v of variants) {
      if (!isValidBoxId(v)) continue;
      const box = await ctx.boxes.get(v);
      if (box) {
        hit = box;
        break;
      }
    }
    if (hit) {
      if (!found.some((f) => f.code === hit.code)) found.push(hit);
      masked = blank(masked, m.index, token.length);
    } else if (unregisteredCode === null) {
      const cand = variants.find(looksLikeCode);
      if (cand) {
        unregisteredCode = cand;
        masked = blank(masked, m.index, token.length);
      }
    }
  }

  // "box 01" (ເວັ້ນວັກ) → BOX-01
  if (found.length === 0) {
    for (const m of text.matchAll(/([A-Za-z]{2,})\s+(\d{1,4})(?!\d)/g)) {
      const code = `${m[1]}-${m[2]}`;
      const hit = isValidBoxId(code) ? await ctx.boxes.get(code) : undefined;
      if (hit) {
        found.push(hit);
        masked = masked.split(m[0].toLowerCase()).join(" ");
        unregisteredCode = null;
        break;
      }
    }
  }

  let box: Box | null = null;
  let candidates: Box[] = [];
  if (found.length === 1) box = clean(found[0]);
  else if (found.length > 1) candidates = found.slice(0, MAX_CANDIDATES).map(clean);

  // 2) ຊື່ກ່ອງ: ບໍ່ມີລະຫັດ → ຊື່ທີ່ລົງທະບຽນເປັນ substring ຂອງຂໍ້ຄວາມ (ເລືອກອັນຍາວສຸດ)
  {
    const all = (await ctx.boxes.list()).map(clean);
    const named = all
      .map((b) => ({ b, key: normalizeMatch(b.name) }))
      .filter(({ key }) => [...key].length >= 2 && (lower.includes(key) || fullLower.includes(key)));
    // ຕັດຊື່ທີ່ເປັນສ່ວນໜຶ່ງຂອງຊື່ທີ່ຍາວກວ່າ ("ກະດຸມ" ໃນ "ກະດຸມດຳ")
    const top = named.filter(
      ({ key }, i) => !named.some((o, j) => j !== i && o.key.length > key.length && o.key.includes(key)),
    );
    if (found.length > 0) {
      // ມີລະຫັດແລ້ວ ແຕ່ຍັງມີຊື່ຂອງກ່ອງອື່ນໃນປະໂຫຍກ ("ເບີກ ນັອດ M6 10 ແລະ BOX-02 5") → ຫຼາຍກ່ອງ: ຖາມກັບ ບໍ່ເດົາວ່າເລກເປັນຂອງກ່ອງໃດ
      const extra = top.filter((t) => !found.some((f) => f.code === t.b.code));
      if (extra.length > 0) {
        candidates = [...found.map(clean), ...extra.map((t) => t.b)].slice(0, MAX_CANDIDATES);
        box = null;
        for (const t of top) masked = masked.split(t.key).join(" ");
      }
    } else if (top.length === 1) {
      box = top[0].b;
      // ຊື່ກ່ອງອາດມີ token ຄ້າຍລະຫັດ (ເຊັ່ນ "M6") — ເລີ່ມຕັດຈາກຂໍ້ຄວາມຕົ້ນສະບັບໃໝ່
      const source = lower.includes(top[0].key) ? lower : fullLower;
      masked = source.split(top[0].key).join(" ");
      unregisteredCode = null;
    } else if (top.length > 1) {
      candidates = top.slice(0, MAX_CANDIDATES).map((t) => t.b);
      masked = lower;
      for (const t of top) masked = masked.split(t.key).join(" ");
      unregisteredCode = null;
    }
  }

  // 3) ເລກຊ່ອງ: "ຊ່ອງ 3" / "ຊ່ອງທີ 3"
  const slotMatch = SLOT_NUMBER_RE.exec(masked);
  let slotNumber: number | null = null;
  if (slotMatch) {
    const word = NUMBER_WORDS.find(([w]) => w === slotMatch[1]);
    slotNumber = word ? word[1] : Number(slotMatch[1]);
  }

  // 3b) ຈຳນວນ: ເລກຫຼັງຕັດລະຫັດ/ຊື່ກ່ອງ (masked) ແລະ ເລກຊ່ອງ — ບໍ່ຕິດກັບຕົວອັກສອນລາຕິນ/ຂີດ (ກັນເສດຂອງລະຫັດ)
  const forQty = masked.replace(new RegExp(SLOT_NUMBER_RE.source, "g"), " ");
  const UNIT_RE = UNIT_WORDS.join("|");
  // ເລກ (ອາດຕິດລົບ) + ໜ່ວຍ (ທາງເລືອກ); ເລກຄຳລາວ (ສິບ/ຊາວ ...) ໃຊ້ເມື່ອບໍ່ມີເລກອາຣາບິກ
  const numRe = new RegExp(
    `(?:(?<![a-z0-9_.:])(-\\d+(?:\\.\\d+)?)|(?<![a-z0-9_.:-])(\\d+(?:\\.\\d+)?)(?![a-z0-9_:-]))\\s*(${UNIT_RE})?`,
    "u",
  );
  const wordRe = new RegExp(
    `(${NUMBER_WORD_RUN})(?![\\p{Script=Lao}])\\s*(${UNIT_RE})?|(${NUMBER_WORD_RUN})(?=${UNIT_RE})\\s*(${UNIT_RE})`,
    "u",
  );
  let qty: number | null = null;
  let unit: string | null = null;
  let qtySpan: string | null = null;
  const nm = numRe.exec(forQty);
  if (nm) {
    qty = Number(nm[1] ?? nm[2]);
    unit = nm[3] ?? null;
    qtySpan = nm[0];
  } else {
    const wm = wordRe.exec(forQty);
    const parsed = wm ? parseLaoNumber(wm[1] ?? wm[3] ?? "") : null;
    if (wm && parsed !== null) {
      qty = parsed;
      unit = wm[2] ?? wm[4] ?? null;
      qtySpan = wm[0];
    } else {
      // ເລກຄຳຕິດຫຼັງຊື້ກ່ອງ: "ເບີກນັອດສິບອັນ" / "ເບີກກະດຸມດຳຊາວ" — ຕ້ອງຕາມດ້ວຍໜ່ວຍ ຫຼື ທ້າຍຂໍ້ຄວາມ
      const tail = new RegExp(`(${NUMBER_WORD_ANY})(?:\s*(${UNIT_RE})\s*$|\s*$|(?=${UNIT_RE}))\s*(${UNIT_RE})?`, "u").exec(forQty);
      const p2 = tail ? parseLaoNumber(tail[1]) : null;
      if (tail && p2 !== null) {
        qty = p2;
        unit = tail[2] ?? tail[3] ?? null;
        qtySpan = tail[0];
      }
    }
  }

  // 4) ສ່ວນທີ່ເຫຼືອ (ຄຳສຳຄັນ/ຄຳເຕີມ/ເລກ/ຍະຫວ່າງ ຖືກຕັດ)
  // ຕັດ "ຈຳນວນ + ໜ່ວຍ" ອອກກ່ອນ (ບໍ່ໃຫ້ "ອັນ" ຕິດໄປກັບຊື່ກ່ອງທີ່ໃຊ້ຄົ້ນ)
  let rest = qtySpan ? masked.replace(qtySpan, " ") : masked;
  for (const w of allLaoWords()) rest = rest.split(w).join(" ");
  const residue = rest
    .replace(/[^\p{L}\p{M}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

  // 5) ບໍ່ພົບດ້ວຍລະຫັດ/ຊື່ເຕັມ → ລອງຄົ້ນດ້ວຍສ່ວນທີ່ເຫຼືອ (ເຊັ່ນ "ກະດຸມ" ກົງ "ກະດຸມດຳ" ແລະ "ກະດຸມຂາວ")
  if (!box && candidates.length === 0 && unregisteredCode === null && [...residue].length >= 2) {
    const hits = (await ctx.boxes.list(cleanText(residue, NAME_MAX))).map(clean);
    if (hits.length === 1) box = hits[0];
    else if (hits.length > 1) candidates = hits.slice(0, MAX_CANDIDATES);
  }

  // ລະຫັດທີ່ບໍ່ໄດ້ລົງທະບຽນ: ຫາກ່ອງທີ່ໃກ້ຄຽງ (ຄຳນຳໜ້າດຽວກັນ + ເລກເທົ່າກັນ) ເພື່ອຖາມກັບ — ບໍ່ເດົາເອງ
  let near: Box[] = [];
  if (unregisteredCode && !box) {
    const m = /^(.*?)(\d+)$/.exec(unregisteredCode.toLowerCase());
    if (m) {
      const all = (await ctx.boxes.list()).map(clean);
      near = all
        .filter((b) => {
          const o = /^(.*?)(\d+)$/.exec(b.code.toLowerCase());
          return o !== null && o[1] === m[1] && Number(o[2]) === Number(m[2]);
        })
        .slice(0, MAX_CANDIDATES);
    }
  }

  return { box, candidates, unregisteredCode, near, slotNumber, qty, unit, masked, residue };
}

// ຊື່ກ່ອງຖືກລ້າງ control char (ຂໍ້ມູນໃນໄຟລ໌ອາດຖືກແກ້ດ້ວຍມື)
function clean(b: Box): Box {
  return { code: b.code, name: cleanText(b.name, NAME_MAX), createdAt: b.createdAt };
}
