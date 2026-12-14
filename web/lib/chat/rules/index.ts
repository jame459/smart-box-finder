import "server-only";
import type { ChatEvent, ChatMessage } from "@/lib/chat/events";
import type { ChatModel } from "@/lib/chat/model";
import { extractEntities, type Entities } from "@/lib/chat/rules/extract";
import { hasKeyword, LEXICON } from "@/lib/chat/rules/lexicon";
import { normalizeText } from "@/lib/chat/rules/normalize";
import { NUMBER_WORD_RUN, parseLaoNumber, UNIT_WORDS } from "@/lib/chat/rules/number";
import { respond } from "@/lib/chat/rules/respond";
import { routeMessage, type Route } from "@/lib/chat/rules/router";
import type { ToolContext } from "@/lib/chat/toolkit";
import { createToolContext } from "@/lib/chat/tools";
import { appendUnknownLog } from "@/lib/storage/chatUnknownLog";
import { TEXT } from "@/lib/text";

export { extractEntities } from "@/lib/chat/rules/extract";
export { routeMessage } from "@/lib/chat/rules/router";

export type RulesDeps = {
  ctx: () => ToolContext;
  onUnknown?: (text: string) => void | Promise<void>;
};

// ວິເຄາະ 1 ຂໍ້ຄວາມ (ໃຊ້ໃນ test ຕາຕະລາງ): ດຶງຂໍ້ມູນ + ຈັບ intent
export async function analyze(text: string, ctx: ToolContext) {
  const entities = await extractEntities(text, ctx);
  return { entities, route: routeMessage(entities) };
}

// ຂໍ້ຄວາມທີ່ມີແຕ່ຈຳນວນ (ອາດມີໜ່ວຍ ເຊັ່ນ "20", "20 ອັນ") — ໃຊ້ຕອບຄຳຖາມ "ຈັກອັນ?" ຂອງຂໍ້ຄວາມກ່ອນໜ້າ
const BARE_QTY = /^(\d+(?:\.\d+)?)\s*\p{Script=Lao}{0,8}$/u;
const FOLLOW_UP_INTENTS: readonly Route["intent"][] = ["stock_in", "stock_out", "reorder"];

const BARE_WORD = new RegExp("^(" + NUMBER_WORD_RUN + ")" + String.fromCharCode(92) + "s*(?:" + UNIT_WORDS.join("|") + ")?$", "u");

export function parseBareQty(text: string): number | null {
  const t = normalizeText(text);
  const m = BARE_QTY.exec(t);
  if (m) return Number(m[1]);
  const w = BARE_WORD.exec(t);
  return w ? parseLaoNumber(w[1]) : null;
}

// ຂໍ້ຄວາມສຸດທ້າຍມີແຕ່ຈຳນວນ + ຂໍ້ຄວາມຜູ້ໃຊ້ກ່ອນໜ້າເປັນ ເບີກ/ຮັບເຂົ້າ/ສັ່ງຊື້ ທີ່ມີກ່ອງແຕ່ຍັງບໍ່ມີຈຳນວນ
// → ໃຊ້ intent + ກ່ອງຈາກຂໍ້ຄວາມກ່ອນນັ້ນ (ກົດງ່າຍ ກວດໄດ້; ບໍ່ເກັບ state ໃນ server)
export async function resolveFollowUp(
  history: ChatMessage[],
  ctx: ToolContext,
): Promise<{ route: Route; entities: Entities } | null> {
  const users = history.filter((m) => m.role === "user");
  const lastText = users.at(-1)?.content ?? "";
  const qty = parseBareQty(lastText);
  const prev = users.at(-2)?.content;
  if (prev === undefined) return null;
  if (qty === null) {
    // ลำดับ "ຈຳນວນກ່ອນກ່ອງ": ຂໍ້ຄວາມກ່ອນມີ intent + ຈຳນວນ ແຕ່ບໍ່ມີກ່ອງ → ຕອບກັບດ້ວຍລະຫັດ/ຊື່ກ່ອງຢ່າງດຽວ
    const now = await analyze(lastText, ctx);
    if (!now.entities.box || now.entities.qty !== null || now.entities.residue !== "") return null;
    if (hasKeyword(now.entities.masked, LEXICON.find_box)) return null;
    const before = await analyze(prev, ctx);
    if (!FOLLOW_UP_INTENTS.includes(before.route.intent) || before.route.negated) return null;
    if (before.entities.box || before.entities.candidates.length > 0) return null;
    if (before.entities.qty === null || before.entities.unregisteredCode) return null;
    return { route: before.route, entities: { ...before.entities, box: now.entities.box } };
  }
  const before = await analyze(prev, ctx);
  if (!FOLLOW_UP_INTENTS.includes(before.route.intent) || before.route.negated) return null;
  if (!before.entities.box || before.entities.qty !== null) return null;
  return { route: before.route, entities: { ...before.entities, qty } };
}

// provider rules — ບໍ່ອອກເນັດ ບໍ່ໃຊ້ LLM; ຕອບຈາກຂໍ້ຄວາມລ່າສຸດຂອງຜູ້ໃຊ້
export function createRulesModel(deps: RulesDeps): ChatModel {
  return {
    mode: "rules",
    provider: "rules",
    async *run(input: { history: ChatMessage[]; signal?: AbortSignal }): AsyncGenerator<ChatEvent> {
      const last = [...input.history].reverse().find((m) => m.role === "user")?.content ?? "";
      const ctx = deps.ctx();
      const follow = await resolveFollowUp(input.history, ctx);
      const { entities, route } = follow ?? (await analyze(last, ctx));
      yield* respond(route, entities, last, {
        ctx,
        agentName: TEXT.chat.agentName,
        onUnknown: deps.onUnknown,
      });
    },
  };
}

// ຕົວຈິງຂອງ server: ctx ໃໝ່ທຸກຄຳຂໍ + ເກັບຂໍ້ຄວາມ unknown ລົງ data/chat-unknown.log
export const rulesModel: ChatModel = createRulesModel({
  ctx: () => createToolContext(),
  onUnknown: (text) => appendUnknownLog(text),
});
