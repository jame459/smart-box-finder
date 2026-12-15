# ສົ່ງວຽກ: ເຊື່ອມເວັບ ↔ ບອດແທ້ ຜ່ານ Sensorclouds (ຊ່ອງ 1)

> ສຳລັບ: @pengsuelee99 · ຂຽນ: 2026-12-15 · ເປົ້າໝາຍ: **ກ່ອນ Present** (ກຳນົດຕັດ: ມື້ທີ 19 ຂອງແຜນ)
> ອ່ານໄຟລ໌ນີ້ໄຟລ໌ດຽວກໍເລີ່ມວຽກໄດ້ — ລາຍລະອຽດເພີ່ມເຕີມຢູ່ `docs/PROJECT_NOTES.md` §12–13

---

## 🎯 ເປົ້າໝາຍ (ວຽກຂອງເຈົ້າມີແຄ່ 2 ຢ່າງ)

| # | ວຽກ | ຜົນທີ່ຕ້ອງເຫັນ |
|---|---|---|
| **1** | **ອ່ານ** ສະຖານະຊ່ອງ 1 ຈາກບອດແທ້ | ໜ້າ "ຊັ້ນວາງ" (`/shelf`) ຊ່ອງ 1 ສະແດງ `source: "sensorclouds"` ແທນ `mock` — ເອົາກ່ອງອອກ/ໃສ່ ແລ້ວເວັບປ່ຽນຕາມ (ພາຍໃນ ~5–10 ວິ) |
| **2** | **ສົ່ງຄຳສັ່ງ `find`** ຈາກເວັບໄປບອດ | ໜ້າ "ສະແກນ" (`/scan`) ສະແກນກ່ອງທີ່ຢູ່ຊ່ອງ 1 → ກົດປຸ່ມ → **ໄຟ LED ຊ່ອງ 1 ຕິດ** |

ເຮັດ **1 ໃຫ້ຜ່ານກ່ອນ** ແລ້ວຈຶ່ງເຮັດ 2. ຖ້າ 2 ບໍ່ທັນ — 1 ຢ່າງດຽວກໍໃຊ້ Present ໄດ້.

**ນອກຂອບເຂດ (ບໍ່ຕ້ອງເຮັດ):** ຊ່ອງ 2–6, PostgreSQL, login, deploy, backend ຂອງ repo ເຈົ້າ, ແກ້ UI/ສີ/ຂໍ້ຄວາມ, ແຊັດ AI.

---

## ✅ ສິ່ງທີ່ເຮັດແລ້ວ — ບໍ່ຕ້ອງແຕະ

ເວັບ (`web/`, Next.js 16.5.1) ພ້ອມ Present ແລ້ວ — test 588/588 ຜ່ານ, lint + tsc ຜ່ານ. **ກະລຸນາຢ່າແກ້ສ່ວນເຫຼົ່ານີ້:**

- ທຸກໜ້າ: ແຊັດ Sokhen AI (`/`), ຊັ້ນວາງ, ສະແກນ, ລົງທະບຽນ, ກ່ອງ, ສະຕັອກ, ແຈ້ງເຕືອນ, ໃບສັ່ງຊື້
- ແຊັດ AI (`lib/chat/**`) — ຂ້ອຍ (jame459) ກຳລັງເຮັດຕໍ່ຢູ່ສ່ວນນີ້ **ຢ່າແກ້ ຈະ conflict**
- ລະບົບສະຕັອກ, ໃບສັ່ງຊື້, ຂໍ້ມູນເດໂມ (`data/demo/`), ທີມ/ສີ/ໂລໂກ້, `lib/text.ts` (ຂໍ້ຄວາມລາວ)
- ຊ່ອງ 2–6 ເປັນຂໍ້ມູນຈຳລອງ **ໂດຍເຈດຕະນາ** (ຍັງບໍ່ມີຮາດແວ)

**ສິ່ງທີ່ກຽມໄວ້ໃຫ້ເຈົ້າແລ້ວ (ໃຊ້ຕໍ່ໄດ້ເລີຍ):**

| ໄຟລ໌ | ມີຫຍັງແລ້ວ |
|---|---|
| `web/lib/slots/sensorclouds.ts` | Adapter REST: `GET {BASE}/telemetry/devices/{id}/latest` (ຖ້າບໍ່ແມ່ນ `kind:"slot"` → ລອງ `/history?timeRange=-1h`), header `X-API-Key`, timeout 5 ວິ. ⚠ **ຮູບແບບ JSON ຕອບກັບ ຍັງບໍ່ເຄີຍກວດກັບ API ແທ້** — ຂຽນແບບຍືດຍຸ່ນໄວ້ (ຄົ້ນ object ທີ່ມີ `kind` ຊ້ອນ ≤ 4 ຊັ້ນ) |
| `web/lib/slots/index.ts` | ສ້າງ 6 ຊ່ອງ: ຊ່ອງ 1 = Sensorclouds ຖ້າ `SLOT_SOURCE=auto` + env ຄົບ + ອ່ານໄດ້; ພັງ → mock + `stale: true` + ເຫດຜົນເປັນລາວ. cache 5 ວິ |
| `web/lib/types.ts` | `slotSnapshotSchema` (zod) ເຮັດຕາມ `firmware/MQTT_CONTRACT.md` ຂອງ fw 0.7.1: `kind, slot, occupied, distance_cm, sensor_valid, state, inventory, box_id, ...` |
| `web/lib/env.ts` | ອ່ານ `SLOT_SOURCE` (`mock`\|`auto`), `SENSORCLOUDS_BASE_URL` (ຕ້ອງ https), `SENSORCLOUDS_API_KEY`, `SENSORCLOUDS_SLOT1_DEVICE_ID` |
| `web/app/api/slots/route.ts` | `GET /api/slots` — ຕອບ 200 ສະເໝີ (ເຖິງ Sensorclouds ພັງ) |
| `web/components/ScanView.tsx:396-399` | ກ່ອງຂໍ້ຄວາມ "ການສັ່ງເປີດໄຟຈາກເວັບຍັງບໍ່ພ້ອມ" — **ບ່ອນທີ່ຈະວາງປຸ່ມ find (ວຽກ 2)** |
| `web/tests/slots.test.ts` ຯລຯ | test ຂອງ slots ທີ່ມີຢູ່ແລ້ວ — ຕ້ອງຜ່ານຕໍ່ |

`box_id` ທີ່ບອດສົ່ງ = ລະຫັດ barcode ທີ່ລົງທະບຽນໃນເວັບ (`^[A-Za-z0-9_.:-]{1,64}$`) — ເວັບຈັບຄູ່ຊື່ກ່ອງໃຫ້ເອງ.

---

## 🔧 ວຽກ 1 — ອ່ານສະຖານະຊ່ອງ 1 (ຄາດວ່າແກ້ໂຄດໜ້ອຍ)

1. Flash **fw 0.7.1** ລົງບອດ, ກວດວ່າອອນລາຍໃນ dashboard Sensorclouds ແລະສົ່ງ snapshot `kind:"slot"` ຂຶ້ນ
2. ໃສ່ `web/.env.local` (**ຫ້າມ commit — git ຂ້າມໄຟລ໌ນີ້ຢູ່ແລ້ວ**):
   ```
   SLOT_SOURCE=auto
   SENSORCLOUDS_BASE_URL=https://<host>/api/v1
   SENSORCLOUDS_API_KEY=<key>
   SENSORCLOUDS_SLOT1_DEVICE_ID=<device id>
   ```
3. `cd web && npm install && npm run dev` → ເປີດ `http://localhost:3000/api/slots` (ຫຼື `npm run dev:lan` ພອດ 3443 ສຳລັບມືຖື)
4. ຊ່ອງ 1 ຕ້ອງເປັນ `"source":"sensorclouds"` ແລະ `"stale":false`
5. **ຖ້າຍັງເປັນ mock:** ເບິ່ງ `reason` ໃນ JSON ແລ້ວແກ້ **ສະເພາະ** `lib/slots/sensorclouds.ts` ໃຫ້ກົງກັບ JSON ແທ້ຂອງ Sensorclouds — ແລ້ວ **ບັນທຶກຕົວຢ່າງ JSON ແທ້** (ລຶບ key/token ອອກ) ເປັນ fixture ໃນ `web/tests/fixtures/` + ເພີ່ມ test

## 🔧 ວຽກ 2 — ສົ່ງຄຳສັ່ງ find (ຕ້ອງຂຽນໃໝ່)

REST ຂອງ Sensorclouds **ອ່ານໄດ້ຢ່າງດຽວ** — ຄຳສັ່ງຕ້ອງໄປທາງ MQTT topic:
`tenant/<t>/app/<a>/device/<token>/cmd` ຮູບແບບ `{"commandId","command":"...","parameters":{...}}` (ເບິ່ງ `MQTT_CONTRACT.md` ຂອງເຈົ້າ — ບອດຕອບ ACK)

ແນວທາງທີ່ແນະນຳ:
1. **ກວດກ່ອນ:** account ຂອງເຮົາ publish ໄປ `cmd` ຈາກພາຍນອກ (ບໍ່ແມ່ນ dashboard) ໄດ້ບໍ? ຖ້າບໍ່ໄດ້ → ບອກທີມທັນທີ (ໃຊ້ແຜນສຳຮອງ: ກົດຈາກ dashboard + ວິດີໂອ)
2. ໄຟລ໌ໃໝ່ `web/lib/slots/command.ts` (`import "server-only"`) — publish ດ້ວຍ MQTT client (TLS) ໂດຍໃຊ້ env ໃໝ່ (ຕົວຢ່າງ `SENSORCLOUDS_MQTT_URL`, `_MQTT_USER`, `_MQTT_PASS`, `_SLOT1_TOPIC`) ແລະ **ເພີ່ມຊື່ env (ບໍ່ມີຄ່າ) ໃນ `web/.env.example`**
3. API ໃໝ່ `POST /api/slots/1/find` body `{ "box_id": "..." }` → publish → ລໍ ACK (timeout ~5 ວິ) → ຕອບ `{ ok, ack }`
4. ໃນ `ScanView.tsx` ປ່ຽນກ່ອງ "ຍັງບໍ່ພ້ອມ" ເປັນປຸ່ມ "ເປີດໄຟ" ເມື່ອກ່ອງຢູ່ຊ່ອງ 1 ແລະ `source === "sensorclouds"`; ກໍລະນີອື່ນ ຄົງຂໍ້ຄວາມເດີມ. ຂໍ້ຄວາມໃໝ່ໃສ່ `lib/text.ts` (ພາສາລາວ)
5. ເພີ່ມ test (client MQTT ປອມ) — ຫ້າມ test ຍິງ Sensorclouds ແທ້

---

## ⚠️ ກົດ

- **ຫ້າມ commit key/password/token** — ໃສ່ `.env.local` ເທົ່ານັ້ນ, ສົ່ງກັນທາງແຊັດສ່ວນຕົວ
- ຄ່າລັບຢູ່ຝັ່ງ server ເທົ່ານັ້ນ — ຫ້າມສົ່ງໄປ browser, ຫ້າມ log
- ບອດ/Sensorclouds ພັງ → ເວັບຕ້ອງ**ບໍ່ error** (ຕົກໄປ mock ພ້ອມເຫດຜົນ ຄືທີ່ເຮັດຢູ່)
- ເຮັດໃນ branch ຂອງຕົນເອງ: `git checkout -b feat/sensorclouds-slot1` ແລ້ວເປີດ Pull Request ໄປ `main` (ຢ່າ push ໃສ່ `main` ກົງ)
- ກ່ອນເປີດ PR ຕ້ອງຜ່ານ: `npm run lint`, `npx tsc --noEmit`, `npx vitest run`

## ✔️ ຖືວ່າສຳເລັດເມື່ອ

- [ ] ວຽກ 1: `/api/slots` ຊ່ອງ 1 = `sensorclouds`, ເອົາກ່ອງອອກ/ໃສ່ ແລ້ວໜ້າຊັ້ນວາງປ່ຽນ
- [ ] ວຽກ 1: ມີ fixture JSON ແທ້ + test
- [ ] ວຽກ 2: ກົດປຸ່ມໃນໜ້າສະແກນ → LED ຊ່ອງ 1 ຕິດ, ບອດຕອບ ACK
- [ ] ຖອດປລັກບອດ → ເວັບຍັງໃຊ້ໄດ້ (mock + ເຫດຜົນ)
- [ ] lint / tsc / vitest ຜ່ານ, ບໍ່ມີ key ໃນ git
- [ ] ອັດວິດີໂອສັ້ນ ໆ ຕອນໃຊ້ງານໄດ້ (ສຳຮອງໄວ້ Present)

ຕິດບັນຫາ ຫຼື ຮູບແບບ JSON/MQTT ບໍ່ກົງກັບທີ່ຂຽນໄວ້ → ບອກ jame459 ກ່ອນແກ້ສ່ວນອື່ນ.
