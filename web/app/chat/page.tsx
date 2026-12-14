import { redirect } from "next/navigation";

// ໜ້າທົດລອງເດີມ `/chat` (C3–C5) ຖືກແທນດ້ວຍ `/` (C6) — ລິ້ງເກົ່າ/bookmark ພາໄປໜ້າຫຼັກ
export default function ChatRedirectPage() {
  redirect("/");
}
