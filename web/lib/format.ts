import { TEXT } from "@/lib/text";

// ອາຍຸເປັນຂໍ້ຄວາມສັ້ນ: "5 ວິ" / "3 ນາທີ" / "2 ຊົ່ວໂມງ"
export function formatAge(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec} ${TEXT.rack.sec}`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} ${TEXT.rack.min}`;
  return `${Math.floor(min / 60)} ${TEXT.rack.hour}`;
}

// ເວລາຂອງມື້ (ຊົ່ວໂມງ:ນາທີ ໂມງເຄື່ອງນີ້) ເຊັ່ນ "10:42" — ໃຊ້ສະແດງ "ຂໍ້ມູນເມື່ອ ..." ຕອນອອບລາຍ
export function formatClock(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ວັນທີ-ເວລາແບບຄົງທີ່ "DD/MM/YYYY HH:mm" (ເຂດເວລາວຽງຈັນ UTC+7 ບໍ່ມີ DST) ບໍ່ຂຶ້ນກັບເຄື່ອງ server/client
// ແລະ ບໍ່ພຶ່ງ ICU — ຮູບແບບດຽວກັບ "ໝົດປະມານ 17/12/2026" ໃນໜ້າສະຕັອກ
export function formatDateTime(iso: string): string {
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "—";
  // ເລື່ອນເວລາ +7 ຊົ່ວໂມງ ແລ້ວອ່ານເປັນ UTC
  const d = new Date(ms + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
