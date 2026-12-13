"use client";

import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/Button";
import { TEXT } from "@/lib/text";

// ຂໍ້ຜິດພາດທີ່ບໍ່ຄາດຄິດຂອງໜ້າ — ສະແດງຂໍ້ຄວາມລາວ + ລອງໃໝ່ (ບໍ່ສະແດງ error ອັງກິດ)
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <EmptyState
        eye="offline"
        title={TEXT.errorBoundary.title}
        description={TEXT.errorBoundary.description}
        action={<Button onClick={reset}>{TEXT.common.retry}</Button>}
      />
    </main>
  );
}
