import { SimulatedChip } from "@/components/SimulatedChip";
import { ConfidenceBadge } from "@/components/stock/ConfidenceBadge";
import { StockStatusBadge } from "@/components/stock/StockStatusBadge";
import { LinkButton } from "@/components/ui/LinkButton";
import type { ChatCard } from "@/lib/chat/events";
import { runOutText } from "@/lib/stock/display";
import { GROUP_CLASSES } from "@/lib/statusMeta";
import { TEXT } from "@/lib/text";

const C = TEXT.chat.ui.card;
const T = TEXT.stock.ui;
const shell = "flex flex-col gap-2 rounded-card border-2 border-border bg-card p-3";

// ບັດສະຕັອກ (ອ່ານຢ່າງດຽວ) — ໃຊ້ປ້າຍສະຖານະ/ຄວາມໝັ້ນໃຈເດີມ; ຕົວເລກມາຈາກ tool ຂອງ server
export function ForecastCard({ card }: { card: Extract<ChatCard, { kind: "forecast" }> }) {
  return (
    <section data-card="forecast" aria-label={C.forecastTitle} className={shell}>
      {card.dataMode === "demo" ? <SimulatedChip className="text-muted-fg" /> : null}
      {card.items.map((f) => {
        const out = runOutText(f);
        return (
          <div key={f.code} className="flex flex-col gap-1 border-t-2 border-border pt-2 first:border-0 first:pt-0">
            <p className="leading-[1.4]">
              <span className="block text-lg font-bold wrap-break-word">{f.name}</span>
              <span className="sb-code text-sm text-muted-fg">{f.code}</span>
            </p>
            <p className="text-[28px] leading-[1.2] font-bold">
              {f.quantity}
              <span className="ml-2 text-base font-semibold text-muted-fg">{f.unit}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <StockStatusBadge status={f.status} confidence={f.confidence} />
              <ConfidenceBadge confidence={f.confidence} historyDays={f.historyDays} />
            </div>
            {out ? <p className="text-sm text-muted-fg">{T.runOutShort(out)}</p> : null}
            <LinkButton
              href={`/stock/${encodeURIComponent(f.code)}`}
              variant="secondary"
              className="mt-1 w-full"
            >
              {C.openStock}
            </LinkButton>
          </div>
        );
      })}
    </section>
  );
}

export function AlertsCard({ card }: { card: Extract<ChatCard, { kind: "alerts" }> }) {
  return (
    <section data-card="alerts" aria-label={C.alertsTitle} className={shell}>
      <h3 className="text-base leading-[1.4] font-bold">{C.alertsTitle}</h3>
      {card.dataMode === "demo" ? <SimulatedChip className="text-muted-fg" /> : null}
      {card.alerts.length === 0 ? (
        <p className="text-muted-fg">{C.noAlerts}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {card.alerts.map((a) => (
            <li
              key={`${a.code}-${a.kind}`}
              className={`rounded-button border-2 px-3 py-2 leading-[1.4] ${
                a.kind === "out" ? GROUP_CLASSES.danger : GROUP_CLASSES.warn
              }`}
            >
              <span className="block font-bold wrap-break-word">{a.name}</span>
              <span className="text-sm">
                {C.alertKind[a.kind]} · {a.quantity} {a.unit}
              </span>
            </li>
          ))}
        </ul>
      )}
      <LinkButton href="/stock" variant="secondary" className="w-full">
        {C.openStock}
      </LinkButton>
    </section>
  );
}
