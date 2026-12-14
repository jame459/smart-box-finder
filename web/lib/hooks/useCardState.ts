"use client";

import { useCallback, useState } from "react";

// ສະຖານະຂອງບັດຮ່າງໃນແຊັດ (ບັນທຶກແລ້ວ / ຍົກເລີກຮ່າງ) — ເກັບໃນ sessionStorage ຕາມ cardId
// ເພື່ອ reload/ກັບມາໜ້າແຊັດ ແລ້ວບັດບໍ່ກັບໄປເປັນ "ຮ່າງ" ທີ່ກົດຢືນຢັນຊ້ຳໄດ້
// cardId ບໍ່ມີ (ເຊັ່ນ ໜ້າ /dev-ui) → ເກັບແຕ່ໃນໜ່ວຍຄວາມຈຳ
const PREFIX = "sbf.chat.card.";

function read<T>(id: string | undefined): T | null {
  if (!id || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function useCardState<T>(cardId: string | undefined): [T | null, (next: T) => void] {
  const [state, setState] = useState<T | null>(() => read<T>(cardId));
  const set = useCallback(
    (next: T) => {
      setState(next);
      if (!cardId) return;
      try {
        window.sessionStorage.setItem(PREFIX + cardId, JSON.stringify(next));
      } catch {
        // ເຕັມ/ຖືກບລັອກ — ບໍ່ເປັນຫຍັງ (ຍັງກັນບັນທຶກຊ້ຳດ້ວຍ Idempotency-Key ຂອງ server)
      }
    },
    [cardId],
  );
  return [state, set];
}
