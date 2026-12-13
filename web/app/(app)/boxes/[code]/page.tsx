import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SimulatedSlotNote } from "@/components/SimulatedSlotNote";
import { Banner } from "@/components/ui/Banner";
import { LinkButton } from "@/components/ui/LinkButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { isValidBoxId } from "@/lib/boxId";
import { lookupSlotForBox } from "@/lib/slots";
import { getBoxRepository } from "@/lib/storage";
import { TEXT } from "@/lib/text";

// ຂໍ້ມູນຊ່ອງປ່ຽນໄດ້ → ບໍ່ cache
export const dynamic = "force-dynamic";

function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

// ຊື່ແທັບ (document.title) — ມີກ່ອງ: "ລາຍລະອຽດກ່ອງ <ລະຫັດຕາມທີ່ລົງທະບຽນ>"; ລະຫັດຜິດ / ບໍ່ມີກ່ອງ: "ບໍ່ພົບກ່ອງ"
// (ຕ້ອງກວດຢູ່ນີ້ ເພາະ metadata ຂອງໜ້າຖືກສົ່ງກ່ອນ notFound() ເຮັດວຽກ ຈຶ່ງທັບຊື່ຂອງ not-found.tsx)
export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const code = safeDecode((await params).code);
  try {
    const box = isValidBoxId(code) ? await getBoxRepository().get(code) : null;
    return { title: box ? `${TEXT.pageTitle.boxDetail} ${box.code}` : TEXT.pageTitle.notFound };
  } catch {
    return { title: TEXT.pageTitle.boxDetail };
  }
}

// ວັນທີ-ເວລາແບບຄົງທີ່ (ເຂດເວລາວຽງຈັນ) ບໍ່ຂຶ້ນກັບເຄື່ອງ server
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Vientiane",
  }).format(d);
}

// ໜ້າລາຍລະອຽດກ່ອງ (/boxes/[code]) — ລະຫັດຜິດຮູບແບບ / ບໍ່ມີກ່ອງ → ໜ້າ "ບໍ່ພົບກ່ອງ" (404 ບໍ່ແມ່ນ 500)
export default async function BoxDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = safeDecode((await params).code);
  if (!isValidBoxId(code)) notFound();
  const box = await getBoxRepository().get(code);
  if (!box) notFound();
  // ແຍກ "ອ່ານຊັ້ນວາງບໍ່ໄດ້" ອອກຈາກ "ກ່ອງບໍ່ຢູ່ຊັ້ນ"
  const lookup = await lookupSlotForBox(code);
  const info = lookup.readable ? lookup.info : null;

  return (
    <main className="flex flex-col gap-4 p-4">
      <section className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-4">
        <h2 className="text-[22px] leading-[1.4] font-bold wrap-break-word">{box.name}</h2>
        <p className="sb-code text-muted-fg">{box.code}</p>
        <p className="text-sm text-muted-fg">
          {TEXT.boxes.created} {formatDateTime(box.createdAt)}
        </p>
      </section>

      <section
        aria-label={TEXT.boxes.position}
        className="flex flex-col gap-2 rounded-card border-2 border-border bg-card p-4"
      >
        {info ? (
          <>
            <p className="text-[28px] leading-[1.2] font-bold">
              {TEXT.scan.atSlot} {info.slot}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={info.status} label={TEXT.status[info.status]} />
            </div>
            {info.source === "mock" ? <SimulatedSlotNote /> : null}
          </>
        ) : !lookup.readable ? (
          <>
            <p className="text-[22px] leading-[1.4] font-bold">{TEXT.scan.slotUnreadableTitle}</p>
            <Banner tone="warn">{TEXT.scan.slotUnreadable}</Banner>
          </>
        ) : (
          <>
            <p className="text-[22px] leading-[1.4] font-bold">{TEXT.scan.notOnShelf}</p>
            <p className="text-muted-fg">{TEXT.scan.notOnShelfHelp}</p>
          </>
        )}
      </section>

      <LinkButton href="/boxes" variant="secondary" className="w-full">
        {TEXT.boxes.back}
      </LinkButton>
    </main>
  );
}
