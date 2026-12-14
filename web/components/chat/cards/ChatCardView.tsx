import { BoxResultCard } from "@/components/chat/cards/BoxResultCard";
import { RackMiniCard } from "@/components/chat/cards/RackMiniCard";
import { RegisterDraftCard } from "@/components/chat/cards/RegisterDraftCard";
import { SlotResultCard } from "@/components/chat/cards/SlotResultCard";
import { MovementDraftCard, OrderDraftCard } from "@/components/chat/cards/DraftCards";
import { AlertsCard, ForecastCard } from "@/components/chat/cards/StockCards";
import type { ChatCard } from "@/lib/chat/events";

// ເລືອກບັດຕາມ kind — ບັດມາຈາກ tool result ຂອງ server ເທົ່ານັ້ນ; ທຸກຂໍ້ຄວາມເປັນ React text (ບໍ່ໃຊ້ HTML ດິບ)
// cardId (ຈາກຂໍ້ຄວາມ + ລຳດັບບັດ): ໃຫ້ບັດຮ່າງຈື່ສະຖານະ "ບັນທຶກແລ້ວ" ແລະ ໃຊ້ Idempotency-Key ຄົງທີ່
export function ChatCardView({ card, cardId }: { card: ChatCard; cardId?: string }) {
  switch (card.kind) {
    case "slot":
      return <SlotResultCard slot={card.slot} />;
    case "box":
      return <BoxResultCard card={card} />;
    case "rack":
      return <RackMiniCard card={card} />;
    case "register_draft":
      return <RegisterDraftCard card={card} />;
    case "forecast":
      return <ForecastCard card={card} />;
    case "alerts":
      return <AlertsCard card={card} />;
    case "movement_draft":
      return <MovementDraftCard card={card} cardId={cardId} />;
    case "order_draft":
      return <OrderDraftCard card={card} cardId={cardId} />;
  }
}
