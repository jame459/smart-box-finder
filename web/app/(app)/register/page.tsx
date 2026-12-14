import type { Metadata } from "next";
import { NAME_MAX_LENGTH } from "@/lib/api/boxes";
import { TEXT } from "@/lib/text";
import { BoxForm } from "@/components/BoxForm";

export const metadata: Metadata = { title: TEXT.pageTitle.register };

// ໜ້າລົງທະບຽນກ່ອງ (/register?code=...&name=...) — ເຕີມລະຫັດ/ຊື່ຈາກ URL ໃຫ້ (ສະແກນແລ້ວບໍ່ພົບ ຫຼື ຮ່າງຈາກແຊັດ → ມາທີ່ນີ້)
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { code, name } = await searchParams;
  const initialCode = typeof code === "string" ? code.slice(0, 200) : "";
  // ຊື່ຈາກ URL: ຕັດຕາມຄວາມຍາວສູງສຸດ (ຜູ້ໃຊ້ແກ້ໄດ້; server ກວດອີກຮອບຕອນບັນທຶກ)
  const initialName = typeof name === "string" ? [...name].slice(0, NAME_MAX_LENGTH).join("") : "";
  // key = ລະຫັດ+ຊື່: ເມື່ອ URL ປ່ຽນ (ສະແກນກ່ອງໃໝ່) ຟອມເລີ່ມໃໝ່
  return <BoxForm key={`${initialCode}|${initialName}`} initialCode={initialCode} initialName={initialName} />;
}
