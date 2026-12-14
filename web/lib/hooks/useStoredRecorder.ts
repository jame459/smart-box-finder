"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { RECORDER_MAX_LENGTH } from "@/lib/stock/limits";

// ຊື່ຜູ້ບັນທຶກທີ່ເຄື່ອງຈື່ໄວ້ (key ດຽວກັບຟອມຮັບ/ເບີກ) — ຍັງບໍ່ມີ login (C20)
export const RECORDER_KEY = "sbf.stock.recorder";

const subscribeNever = () => () => {};

function readStored(): string {
  try {
    return (window.localStorage.getItem(RECORDER_KEY) ?? "").slice(0, RECORDER_MAX_LENGTH);
  } catch {
    return ""; // ບໍ່ມີ localStorage (ໂໝດສ່ວນຕົວ) — ພິມເອງ
  }
}

// ຄ່າທີ່ຈື່ໄວ້ (ຝັ່ງ server = "") ຈົນກວ່າຜູ້ໃຊ້ຈະພິມເອງ; remember() ບັນທຶກຊື່ຫຼັງບັນທຶກສຳເລັດ
export function useStoredRecorder() {
  const stored = useSyncExternalStore(subscribeNever, readStored, () => "");
  const [edit, setEdit] = useState<string | null>(null);
  const recorder = edit ?? stored;
  const remember = useCallback(() => {
    try {
      if (recorder.trim()) window.localStorage.setItem(RECORDER_KEY, recorder.trim());
    } catch {
      // ບໍ່ເປັນຫຍັງ ຖ້າຈື່ຊື່ບໍ່ໄດ້
    }
  }, [recorder]);
  return { recorder, setRecorder: setEdit, remember };
}
