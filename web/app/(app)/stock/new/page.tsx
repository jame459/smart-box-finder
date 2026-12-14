import type { Metadata } from "next";
import { MovementForm, type MovementKindChoice } from "@/components/stock/MovementForm";
import { getStockConfig } from "@/lib/stock";
import { TEXT } from "@/lib/text";

export const metadata: Metadata = { title: TEXT.pageTitle.stockNew };

// ອ່ານ config ທຸກ request (ໂໝດເດໂມ / ບັງຄັບຊື່ຜູ້ບັນທຶກ ປ່ຽນໄດ້ດ້ວຍ env)
export const dynamic = "force-dynamic";

const KINDS: readonly MovementKindChoice[] = ["in", "out", "adjust"];

// ໜ້າບັນທຶກຮັບ/ເບີກ/ປັບຍອດ (/stock/new?code=&kind=in|out|adjust) — ເຕີມລະຫັດ/ປະເພດຈາກ URL ໃຫ້
export default async function StockNewPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { code, kind } = await searchParams;
  const initialCode = typeof code === "string" ? code.slice(0, 200) : "";
  const initialKind =
    typeof kind === "string" && (KINDS as readonly string[]).includes(kind)
      ? (kind as MovementKindChoice)
      : "out";
  const config = getStockConfig();
  // key: ເມື່ອ URL ປ່ຽນ (ກົດຈາກແຖວອື່ນ) ຟອມເລີ່ມໃໝ່
  return (
    <MovementForm
      key={`${initialCode}|${initialKind}`}
      initialCode={initialCode}
      initialKind={initialKind}
      dataMode={config.mode}
      requireRecorder={config.requireRecorder}
    />
  );
}
