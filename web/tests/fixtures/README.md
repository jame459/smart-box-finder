# Fixture ຂອງ test (ທີ່ມາ)

ອ້າງອີງ: `firmware/MQTT_CONTRACT.md` ຂອງ repo ໝູ່ (pengsuelee99/Smart-Box-Finder, fw 0.7.1 / 0.7.2) — ເລກແຖວຕາມໄຟລ໌ນັ້ນ
ສັນຍາ: ໄຟລ໌ໃດຂຶ້ນວ່າ "ຄັດລອກ" = ຕົວອັກສອນຕົງກັບ contract; "ປະກອບເອງ" = contract ບໍ່ມີຕົວຢ່າງ JSON ຈຶ່ງສ້າງຕາມຄຳອະທິບາຍ (ຢືນຢັນກັບບອດແທ້ບໍ່ໄດ້)

| ໄຟລ໌ | ທີ່ມາ | ໝາຍເຫດ |
|---|---|---|
| `snapshot-idle-registered.json` | ຄັດລອກ ແຖວ 33 | |
| `snapshot-await-pickup.json` | ຄັດລອກ ແຖວ 58 | `occupied:false`, `distance_cm:35.0`, `operation_id:"out-01"` (ຊ່ອງຫວ່າງແຕ່ຈອງລໍຢືນຢັນເບີກ) |
| `event-removed.json` | ຄັດລອກ ແຖວ 62 | |
| `event-pickup-confirmed.json` | ຄັດລອກ ແຖວ 63 | |
| `diagnostic.json` | ປະກອບເອງ ຈາກລາຍການ field ແຖວ 49 | ຊື່ field ຕາມ contract; ຄ່າ/ຊະນິດຂອງ `reset_reason` ແລະອື່ນໆ ເປັນຕົວຢ່າງ |
| `event-placed.json` | ປະກອບເອງ ຈາກແຖວ 38 | field `slot`, `correct`, `uptime_ms`, IDs ຕາມຄຳອະທິບາຍ |
| `event-ack.json` | ປະກອບເອງ ຈາກແຖວ 19, 38 | contract ບໍ່ບອກຮູບແບບຂອງ event `ack` ໃນ topic `data` |
| `event-inventory-storage-error.json` | ປະກອບເອງ ຈາກແຖວ 38 | |
| `event-inventory-recovered.json` | ປະກອບເອງ ຈາກແຖວ 28 | ມີ `commandId`, `reason`, `box_id` ຕາມຄຳອະທິບາຍ |
| `snapshot-starting.json` | ປະກອບເອງ ຈາກແຖວ 33 | `sensor_valid:false` ⇒ `occupied:null`, `distance_cm:null` (ແຖວ 36, 55) |
| `snapshot-sensor-invalid.json` | ປະກອບເອງ | ຄືກັນ: `distance_cm:null` |
| `snapshot-empty.json`, `snapshot-missing.json` | ປະກອບເອງ | ໃຊ້ `distance_cm:35.0` ແບບຊ່ອງຫວ່າງຂອງແຖວ 58 |
| `snapshot-wrong.json`, `snapshot-wrong-missing.json`, `snapshot-find.json`, `snapshot-ok.json`, `snapshot-unavailable.json`, `snapshot-dropped.json` | ປະກອບເອງ | ປ່ຽນ `state` / `inventory` / `dropped_events` ຈາກແຖວ 33 |
| `snapshot-store.json` | ປະກອບເອງ | `state:"STORE"` + `available:true` — contract ບໍ່ຢືນຢັນການລວມຄ່ານີ້ |
| `snapshot-simulation.json` | ປະກອບເອງ | `state:"OK"` + `inventory:"simulation"` + `simulation:true` (ສະຖານະ = `ok` ເພາະສຳຄັນກວ່າ) |
| `snapshot-simulation-idle.json` | ປະກອບເອງ | `state:"IDLE"` + `inventory:"simulation"` (ສະຖານະ = `simulation`) |
| `snapshot-unknown-enum.json` | ປະກອບເອງ | ຄ່າ enum ແປກ + field ໃໝ່ (ທົດສອບບໍ່ throw) |

ກົດ: test `fixture ທຸກ snapshot-*` ອ່ານທຸກໄຟລ໌ `.json` ໃນໂຟນເດີນີ້ — ໄຟລ໌ຊື່ `snapshot-*` ຕ້ອງ parse ເປັນ snapshot ໄດ້, ອັນອື່ນ (`event-*`, `diagnostic`) ຕ້ອງຖືກປະຕິເສດ
