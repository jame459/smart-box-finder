"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPoller, type Poller } from "@/lib/hooks/poller";
import type { StockAlert, StockDataMode } from "@/lib/stock/types";

export type AlertsData = {
  alerts: StockAlert[];
  count: number;
  dataMode: StockDataMode;
};

export type AlertsFeed = {
  data: AlertsData | null; // ຂໍ້ມູນລ່າສຸດທີ່ໂຫຼດສຳເລັດ (ຜິດພາດບໍ່ລ້າງຂອງເກົ່າ)
  error: boolean; // ການໂຫຼດຄັ້ງຫຼ້າສຸດຜິດພາດ
  loaded: boolean; // ໂຫຼດຄັ້ງທຳອິດສຳເລັດ ຫຼື ຜິດພາດແລ້ວ
  refresh: () => void; // ໂຫຼດທັນທີ (ຫຼັງສ້າງໃບສັ່ງ/ຮັບຂອງ)
};

const AlertsContext = createContext<AlertsFeed>({
  data: null,
  error: false,
  loaded: false,
  refresh: () => {},
});

export function isAlertsData(json: unknown): json is AlertsData {
  if (typeof json !== "object" || json === null) return false;
  const j = json as { alerts?: unknown; count?: unknown; dataMode?: unknown };
  return (
    Array.isArray(j.alerts) &&
    typeof j.count === "number" &&
    (j.dataMode === "real" || j.dataMode === "demo")
  );
}

// ດຶງ /api/alerts ເປັນຮອບ (ໃຊ້ poller ຕົວດຽວກັບຊັ້ນວາງ: ຢຸດເມື່ອແທັບເຊື່ອງ, backoff ເມື່ອລົ້ມ)
// ວາງໃນ shell ຄັ້ງດຽວ → ກະດິ່ງ, ໜ້າທັກທາຍ ແລະ ໜ້າ /alerts ໃຊ້ຂໍ້ມູນຊຸດດຽວກັນ
export function AlertsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ data: AlertsData | null; error: boolean; loaded: boolean }>({
    data: null,
    error: false,
    loaded: false,
  });
  const pollerRef = useRef<Poller | null>(null);

  useEffect(() => {
    const poller = createPoller<AlertsData>({
      url: "/api/alerts",
      validate: isAlertsData,
      onSuccess: (data) => setState({ data, error: false, loaded: true }),
      onFailure: () => setState((s) => ({ ...s, error: true, loaded: true })),
    });
    pollerRef.current = poller;
    poller.start();
    return () => poller.stop();
  }, []);

  const refresh = useCallback(() => pollerRef.current?.refresh(), []);
  const value = useMemo<AlertsFeed>(() => ({ ...state, refresh }), [state, refresh]);
  return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>;
}

export function useAlerts(): AlertsFeed {
  return useContext(AlertsContext);
}
