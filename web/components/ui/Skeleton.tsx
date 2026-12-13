// ໂຄງໂຫຼດ: ໃຫ້ກຳນົດຂະໜາດເທົ່າຂອງແທ້ ຜ່ານ className (ກັນ layout ຂະຫຍັບ)
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-card bg-muted ${className}`}
    />
  );
}
