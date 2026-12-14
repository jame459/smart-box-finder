import { Banner } from "@/components/ui/Banner";
import { TEXT } from "@/lib/text";

export type ChatBannerKind = "off" | "offline" | "aiUnavailable" | "network";

// banner ສະຖານະ (role="status"): chat ປິດ / ອອບລາຍ / AI ບໍ່ພ້ອມ / ຕໍ່ເຊີບເວີບໍ່ໄດ້ (ມີປຸ່ມລອງໃໝ່)
export function ChatStatusBanner({
  kind,
  onRetry,
}: {
  kind: ChatBannerKind;
  onRetry?: () => void;
}) {
  const U = TEXT.chat.ui;
  const tone = kind === "off" ? "warn" : kind === "aiUnavailable" ? "info" : "offline";
  const text =
    kind === "network" ? U.networkError : U.statusBanner[kind as "off" | "offline" | "aiUnavailable"];
  return (
    <Banner
      tone={tone}
      action={
        kind === "network" && onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="sb-press min-h-12 shrink-0 rounded-button border-2 border-current px-4 font-semibold"
          >
            {U.retry}
          </button>
        ) : undefined
      }
    >
      {text}
    </Banner>
  );
}
