import { Skeleton } from "@/components/ui/Skeleton";

// ໂຄງໂຫຼດຂອງໜ້າຊັ້ນວາງ — ຂະໜາດເທົ່າຂອງແທ້ (ແຖບສະຫຼຸບ + 2 ແຖວ × 3 ບັດ) ກັນ layout ຂະຫຍັບ
export function RackSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="sb-grid3">
        <Skeleton className="h-[88px]" />
        <Skeleton className="h-[88px]" />
        <Skeleton className="h-[88px]" />
      </div>
      <Skeleton className="h-[68px]" />
      {[0, 1].map((row) => (
        <div key={row} className="flex flex-col gap-2">
          <Skeleton className="h-6 w-24" />
          <div className="sb-grid3">
            <Skeleton className="h-35" />
            <Skeleton className="h-35" />
            <Skeleton className="h-35" />
          </div>
        </div>
      ))}
    </div>
  );
}
