import type { Metadata } from "next";
import { TEXT } from "@/lib/text";
import { BoxForm } from "@/components/BoxForm";

export const metadata: Metadata = { title: TEXT.pageTitle.register };

// ໜ້າລົງທະບຽນກ່ອງ (/register?code=...) — ເຕີມລະຫັດຈາກ URL ໃຫ້ (ສະແກນແລ້ວບໍ່ພົບ → ມາທີ່ນີ້)
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { code } = await searchParams;
  const initialCode = typeof code === "string" ? code.slice(0, 200) : "";
  // key = ລະຫັດ: ເມື່ອ URL ປ່ຽນ (ສະແກນກ່ອງໃໝ່) ຟອມເລີ່ມໃໝ່
  return <BoxForm key={initialCode} initialCode={initialCode} />;
}
