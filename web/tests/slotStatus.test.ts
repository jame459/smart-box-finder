import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  deriveSlotStatus,
  isStale,
  parseSnapshot,
  snapshotFlags,
  STALE_AFTER_MS,
} from "@/lib/slotStatus";
import type { SlotSnapshot, SlotStatus } from "@/lib/types";

const FIXTURE_DIR = join(__dirname, "fixtures");
function fixture(name: string): unknown {
  return JSON.parse(readFileSync(join(FIXTURE_DIR, `${name}.json`), "utf8"));
}
function snap(name: string): SlotSnapshot {
  const r = parseSnapshot(fixture(name));
  if (!r.ok) throw new Error(`fixture ${name} ບໍ່ແມ່ນ snapshot: ${r.reason}`);
  return r.snapshot;
}

const NOW = Date.parse("2026-12-12T10:00:00Z");
const FRESH = new Date(NOW - 5_000).toISOString();
const opts = { now: NOW, updatedAt: FRESH };

describe("deriveSlotStatus: fixture → ສະຖານະ (ຕາຕະລາງ 2.3)", () => {
  const cases: [string, SlotStatus][] = [
    ["snapshot-idle-registered", "occupied"],
    ["snapshot-empty", "empty"],
    ["snapshot-await-pickup", "await_pickup"],
    ["snapshot-wrong", "wrong"],
    ["snapshot-find", "finding"],
    ["snapshot-store", "storing"],
    ["snapshot-missing", "missing"],
    ["snapshot-sensor-invalid", "sensor_unknown"],
    ["snapshot-starting", "starting"],
    ["snapshot-ok", "ok"],
    ["snapshot-simulation", "ok"], // state OK ສຳຄັນກວ່າ simulation
    ["snapshot-simulation-idle", "simulation"],
    ["snapshot-unavailable", "unavailable"],
    ["snapshot-unknown-enum", "unknown"],
  ];
  it.each(cases)("%s → %s", (name, expected) => {
    expect(deriveSlotStatus(snap(name), opts)).toBe(expected);
  });

  it("inventory=simulation + IDLE → simulation (ບອດຢູ່ໂໝດຈຳລອງ)", () => {
    const s = { ...snap("snapshot-idle-registered"), inventory: "simulation" };
    expect(deriveSlotStatus(s, opts)).toBe("simulation");
  });
  it("simulation=true + state ທີ່ບໍ່ຮູ້ຈັກ → simulation (ຊະນະ unknown)", () => {
    const s = { ...snap("snapshot-unknown-enum"), simulation: true };
    expect(deriveSlotStatus(s, opts)).toBe("simulation");
  });
  it("simulation=true ແຕ່ມີສະຖານະສຳຄັນກວ່າ (occupied / empty / wrong) → ສະຖານະນັ້ນ", () => {
    expect(deriveSlotStatus({ ...snap("snapshot-idle-registered"), simulation: true }, opts)).toBe("occupied");
    expect(deriveSlotStatus({ ...snap("snapshot-empty"), simulation: true }, opts)).toBe("empty");
    expect(deriveSlotStatus({ ...snap("snapshot-wrong"), simulation: true }, opts)).toBe("wrong");
  });
  it("simulation ຕ່ຳກວ່າ offline ແລະ sensor_unknown", () => {
    const s = snap("snapshot-simulation-idle");
    expect(deriveSlotStatus(s, { ...opts, deviceOnline: false })).toBe("offline");
    expect(deriveSlotStatus({ ...s, sensor_valid: false }, opts)).toBe("sensor_unknown");
  });

  it("await-pickup ຕາມ contract ແຖວ 58: ຊ່ອງຫວ່າງ (occupied=false, 35.0, out-01) ແຕ່ຈອງລໍຢືນຢັນເບີກ", () => {
    const s = snap("snapshot-await-pickup");
    expect(s.occupied).toBe(false);
    expect(s.distance_cm).toBe(35);
    expect(s.operation_id).toBe("out-01");
    expect(deriveSlotStatus(s, opts)).toBe("await_pickup");
  });
  it("starting ທີ່ sensor_valid=false ມີ distance_cm = null (contract ແຖວ 36, 55)", () => {
    const s = snap("snapshot-starting");
    expect(s.sensor_valid).toBe(false);
    expect(s.distance_cm).toBeNull();
  });
  it("idle-registered ຕາມ contract ແຖວ 33: distance 5.7", () => {
    expect(snap("snapshot-idle-registered").distance_cm).toBe(5.7);
  });
});

describe("ລຳດັບຄວາມສຳຄັນ", () => {
  it("WRONG + missing → wrong", () => {
    expect(deriveSlotStatus(snap("snapshot-wrong-missing"), opts)).toBe("wrong");
  });
  it("sensor_valid=false ຊະນະ WRONG", () => {
    const s = { ...snap("snapshot-wrong"), sensor_valid: false };
    expect(deriveSlotStatus(s, opts)).toBe("sensor_unknown");
  });
  it("STARTING ຊະນະ sensor_unknown", () => {
    expect(deriveSlotStatus(snap("snapshot-starting"), opts)).toBe("starting");
  });
  it("missing ຊະນະ FIND", () => {
    const s = { ...snap("snapshot-find"), inventory: "missing" };
    expect(deriveSlotStatus(s, opts)).toBe("missing");
  });
  it("pickup_pending=true ຢ່າງດຽວ → await_pickup", () => {
    const s = { ...snap("snapshot-idle-registered"), pickup_pending: true };
    expect(deriveSlotStatus(s, opts)).toBe("await_pickup");
  });
  it("offline ຊະນະທຸກອັນ (ບອດ offline)", () => {
    for (const n of ["snapshot-wrong", "snapshot-missing", "snapshot-ok", "snapshot-find"]) {
      expect(deriveSlotStatus(snap(n), { ...opts, deviceOnline: false })).toBe("offline");
    }
  });
});

describe("offline ຈາກອາຍຸ snapshot (> 90 ວິ)", () => {
  const at = (ageMs: number) => ({
    now: NOW,
    updatedAt: new Date(NOW - ageMs).toISOString(),
  });
  it("ເກົ່າກວ່າ 90 ວິ → offline (ຊະນະ wrong)", () => {
    expect(deriveSlotStatus(snap("snapshot-wrong"), at(STALE_AFTER_MS + 1000))).toBe("offline");
  });
  it("ພໍດີ 90 ວິ ຍັງບໍ່ offline", () => {
    expect(deriveSlotStatus(snap("snapshot-wrong"), at(STALE_AFTER_MS))).toBe("wrong");
  });
  it("snapshot = null → offline", () => {
    expect(deriveSlotStatus(null, opts)).toBe("offline");
  });
  it("isStale: ບໍ່ຮູ້ເວລາ / ເວລາເພ → ບໍ່ຕັດສິນວ່າເກົ່າ", () => {
    expect(isStale(null, NOW)).toBe(false);
    expect(isStale("ບໍ່ແມ່ນວັນທີ", NOW)).toBe(false);
  });
});

describe("parseSnapshot", () => {
  it("event / diagnostic ຖືກປະຕິເສດວ່າ not_slot", () => {
    const names = readdirSync(FIXTURE_DIR)
      .filter((f) => f.endsWith(".json") && !f.startsWith("snapshot-"))
      .map((f) => f.replace(/\.json$/, ""));
    // ຕ້ອງມີຄົບຕາມ contract: event ທັງ 6 ຊະນິດ + diagnostic
    for (const must of [
      "event-placed",
      "event-removed",
      "event-pickup-confirmed",
      "event-ack",
      "event-inventory-storage-error",
      "event-inventory-recovered",
      "diagnostic",
    ]) {
      expect(names).toContain(must);
    }
    for (const n of names) {
      expect(parseSnapshot(fixture(n))).toEqual({ ok: false, reason: "not_slot" });
    }
  });
  it("ບໍ່ແມ່ນ object → invalid (ບໍ່ throw)", () => {
    for (const v of [null, undefined, 42, "slot", [], [{ kind: "slot" }]]) {
      expect(parseSnapshot(v)).toEqual({ ok: false, reason: "invalid" });
    }
  });
  it("kind=slot ແຕ່ຂາດ field ບັງຄັບ → invalid", () => {
    expect(parseSnapshot({ kind: "slot" })).toEqual({ ok: false, reason: "invalid" });
  });
  it("enum ແປກ: parse ໄດ້ ແລະ field ໃໝ່ຍັງຢູ່", () => {
    const s = snap("snapshot-unknown-enum") as SlotSnapshot & { future_field?: number };
    expect(s.state).toBe("REBOOTING");
    expect(s.future_field).toBe(42);
  });
  it("field ທີ່ບໍ່ບັງຄັບໃຊ້ຄ່າເລີ່ມຕົ້ນ", () => {
    const r = parseSnapshot({
      kind: "slot",
      occupied: false,
      sensor_valid: true,
      state: "IDLE",
      inventory: "empty",
    });
    expect(r.ok && r.snapshot.dropped_events).toBe(0);
    expect(r.ok && r.snapshot.slot).toBe(1);
  });
  it("fixture ທຸກ snapshot-* parse ໄດ້ ແລະ ທຸກ event/diagnostic ບໍ່ໄດ້", () => {
    for (const f of readdirSync(FIXTURE_DIR).filter((f) => f.endsWith(".json"))) {
      const ok = parseSnapshot(fixture(f.replace(/\.json$/, ""))).ok;
      expect(ok).toBe(f.startsWith("snapshot-"));
    }
  });
});

describe("snapshotFlags", () => {
  it("simulation=true → ປ້າຍບອດຢູ່ໂໝດຈຳລອງ", () => {
    expect(snapshotFlags(snap("snapshot-simulation")).deviceSimulation).toBe(true);
  });
  it("inventory=simulation ຢ່າງດຽວ ກໍໄດ້ປ້າຍ", () => {
    const s = { ...snap("snapshot-idle-registered"), inventory: "simulation" };
    expect(snapshotFlags(s).deviceSimulation).toBe(true);
  });
  it("ປົກກະຕິ → ບໍ່ມີປ້າຍ; dropped_events ຖືກສົ່ງຕໍ່", () => {
    expect(snapshotFlags(snap("snapshot-idle-registered")).deviceSimulation).toBe(false);
    expect(snapshotFlags(snap("snapshot-dropped")).droppedEvents).toBe(3);
    expect(snapshotFlags(null)).toEqual({ deviceSimulation: false, droppedEvents: 0 });
  });
});
