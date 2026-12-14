import { ArrowDownToLine, ArrowUpFromLine, Scale, type LucideIcon } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { TEXT } from "@/lib/text";
import type { StockMovement } from "@/lib/stock/types";

const T = TEXT.stock.ui;
const ICONS: Record<StockMovement["kind"], LucideIcon> = {
  in: ArrowDownToLine,
  out: ArrowUpFromLine,
  adjust: Scale,
};

// ປະຫວັດຮັບ/ເບີກ (ໃໝ່ສຸດກ່ອນ) — ອ່ານຢ່າງດຽວ: ບັນທຶກແລ້ວແກ້/ລຶບບໍ່ໄດ້ (ຜິດ → ປັບຍອດ)
export function MovementHistory({
  movements,
  total,
}: {
  movements: StockMovement[];
  total: number;
}) {
  const D = T.detail;
  return (
    <section
      aria-label={D.historyTitle}
      className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-4"
    >
      <h3 className="text-lg leading-[1.4] font-bold">{D.historyTitle}</h3>
      {movements.length === 0 ? (
        <p className="text-muted-fg">{D.historyEmpty}</p>
      ) : (
        <ul>
          {movements.map((m) => {
            const Icon = ICONS[m.kind];
            const sign = m.kind === "in" ? "+" : m.kind === "out" ? "−" : "=";
            return (
              <li
                key={m.id}
                className="flex items-start gap-3 border-b-2 border-muted py-2 last:border-b-0"
              >
                <Icon aria-hidden="true" className="mt-1 size-5 shrink-0 text-muted-fg" />
                <div className="min-w-0 flex-1 leading-[1.4]">
                  <p className="font-semibold">
                    {T.kind[m.kind]} {sign}
                    {m.qty} {m.unit}
                  </p>
                  <p className="text-sm text-muted-fg">
                    {formatDateTime(m.at)} · {T.via[m.via]}
                    {m.recordedBy ? ` · ${D.by} ${m.recordedBy}` : ""}
                  </p>
                  {m.note ? <p className="text-sm wrap-break-word">{m.note}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {total > movements.length ? (
        <p className="text-sm text-muted-fg">{D.historyMore(movements.length, total)}</p>
      ) : null}
    </section>
  );
}
