"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onStockChanged } from "@/lib/stockEvents";
import type { ForecastItem, StockAlert, StockDataMode } from "@/lib/stock/types";
import type { SlotView } from "@/lib/types";

export type PanelData = {
  forecast: { items: ForecastItem[]; dataMode: StockDataMode } | null;
  alerts: StockAlert[] | null;
  slots: SlotView[] | null;
  // ຄັ້ງຫຼ້າສຸດໂຫຼດຜິດພາດ (ຂໍ້ມູນເກົ່າຍັງສະແດງ)
  error: boolean;
  loaded: boolean;
};

export const PANEL_POLL_MS = 45_000;

async function getJson<T>(url: string, signal: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store", signal });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

// ໂຫຼດ API ເດີມ (forecast / alerts / slots) ສຳລັບ panel ຂວາ ແລະ ແຖບສະຫຼຸບ: ທຸກ 45 ວິ (ຢຸດເມື່ອແທັບເຊື່ອງ)
// ແລະ ທັນທີເມື່ອມີເຫດການ "ສະຕັອກປ່ຽນ" (ຫຼັງກົດຢືນຢັນຮ່າງໃນແຊັດ); enabled=false → ບໍ່ດຶງຫຍັງ
export function usePanelData(enabled: boolean, wants: { forecast?: boolean; alerts?: boolean; slots?: boolean }): PanelData {
  const [state, setState] = useState<PanelData>({
    forecast: null,
    alerts: null,
    slots: null,
    error: false,
    loaded: false,
  });
  const controllerRef = useRef<AbortController | null>(null);
  const { forecast: wantForecast = false, alerts: wantAlerts = false, slots: wantSlots = false } = wants;

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const [f, a, s] = await Promise.all([
      wantForecast ? getJson<{ items?: ForecastItem[]; dataMode?: StockDataMode }>("/api/stock/forecast", controller.signal) : null,
      wantAlerts ? getJson<{ alerts?: StockAlert[] }>("/api/alerts", controller.signal) : null,
      wantSlots ? getJson<{ slots?: SlotView[] }>("/api/slots", controller.signal) : null,
    ]);
    if (controller.signal.aborted) return;
    const fOk = f && Array.isArray(f.items);
    const aOk = a && Array.isArray(a.alerts);
    const sOk = s && Array.isArray(s.slots);
    setState((prev) => ({
      forecast: fOk ? { items: f.items!, dataMode: f.dataMode === "demo" ? "demo" : "real" } : prev.forecast,
      alerts: aOk ? a.alerts! : prev.alerts,
      slots: sOk ? s.slots! : prev.slots,
      error: (wantForecast && !fOk) || (wantAlerts && !aOk) || (wantSlots && !sOk),
      loaded: true,
    }));
  }, [wantForecast, wantAlerts, wantSlots]);

  useEffect(() => {
    if (!enabled) return;
    const first = setTimeout(() => void load(), 0); // ເລື່ອນເຖິງ tick ຖັດໄປ (ບໍ່ setState ໃນ effect ໂດຍກົງ)
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") void load();
    }, PANEL_POLL_MS);
    const off = onStockChanged(() => void load());
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      off();
      document.removeEventListener("visibilitychange", onVisible);
      controllerRef.current?.abort();
    };
  }, [enabled, load]);

  return state;
}
