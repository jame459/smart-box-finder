// ຂໍ້ຜິດພາດຂອງ provider (ເຊັ່ນ AI ລົ້ມ/ໂຄຕ້າ/timeout) — ຊັ້ນ fallback (C4) ຈັບແລ້ວຕອບດ້ວຍກົດແທນ
export class ChatProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "failed" | "quota" | "timeout" | "unavailable" = "failed",
  ) {
    super(message);
    this.name = "ChatProviderError";
  }
}
