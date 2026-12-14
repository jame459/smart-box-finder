import { RackSkeleton } from "@/components/RackSkeleton";

// ໂຄງໂຫຼດຂອງໜ້າຊັ້ນວາງ ຂະໜາດເທົ່າຂອງແທ້
export default function Loading() {
  return (
    <main className="p-4" aria-busy="true">
      <RackSkeleton />
    </main>
  );
}
