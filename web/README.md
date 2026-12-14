# Smart Box Finder — ເວັບແອັບ (mobile-first)

ເວັບແອັບເທິງມືຖືສຳລັບເບິ່ງສະຖານະຊັ້ນວາງ, ສະແກນ ແລະ ລົງທະບຽນກ່ອງ — ແຜນເຕັມຢູ່ `docs/frontend/PLAN.md`

> **ຄຳເຕືອນ: ບໍ່ມີ login — ໃຊ້ໃນວົງ LAN / hotspot ເທົ່ານັ້ນ**
> ຫ້າມເປີດສູ່ອິນເຕີເນັດສາທາລະນະ, ຫ້າມຕັ້ງ port forwarding ຫຼື tunnel. ໃຜທີ່ຢູ່ໃນເຄືອຂ່າຍດຽວກັນກໍໃຊ້ໄດ້.

## ລຸ້ນທີ່ໃຊ້ (ຈົດຕອນສ້າງ 12 ທ.ວ. 2026)

| ຊຸດ | ລຸ້ນ |
|---|---|
| Next.js (App Router) | 16.5.1 |
| React / React DOM | 19.3.1 |
| Tailwind CSS | 4.3.3 (`@tailwindcss/turbopack` 4.3.3) |
| TypeScript | ^5 |
| lucide-react | 1.91.0 |
| zod | 4.6.7 |
| @google/genai | 3.9.0 (C14 — ຕິດຕັ້ງ 14 ທ.ວ. 2026) |
| vitest | 5.1.2 |
| Node.js ທີ່ໃຊ້ທົດສອບ | 22.17.0 |

Next.js ລຸ້ນນີ້ຕ່າງຈາກທີ່ເຄີຍຮູ້ — ກ່ອນຂຽນໂຄດໃຫ້ອ່ານ `node_modules/next/dist/docs/`

## ແລ່ນ

```bash
cd web
npm install
cp .env.example .env.local   # ຄ່າເລີ່ມຕົ້ນ SLOT_SOURCE=mock ແລ່ນໄດ້ເລີຍ ບໍ່ຕ້ອງມີ key
npm run dev                  # ເປີດ http://localhost:3000
```

ຄຳສັ່ງອື່ນ: `npm run build`, `npm run lint`, `npm test`

ໜ້າກວດ component (ສະເພາະ dev): http://localhost:3000/dev-ui — ໃນ production ເປັນ 404

## ຕົວແປ env (`.env.local` — ຫ້າມ commit)

| ຊື່ | ຄວາມໝາຍ |
|---|---|
| `BOX_STORAGE` | ບ່ອນເກັບຂໍ້ມູນກ່ອງ: `json` (ຕອນນີ້) |
| `BOX_JSON_FILE` | ໄຟລ໌ JSON (`./data/boxes.json` — ຢູ່ໃນ `.gitignore`) |
| `SLOT_SOURCE` | `mock` (ຄ່າເລີ່ມຕົ້ນ ທຸກຊ່ອງຈຳລອງ) ຫຼື `auto` |
| `SENSORCLOUDS_BASE_URL` | URL ຂອງ Sensorclouds API (ວ່າງໄວ້ຖ້າບໍ່ມີ) |
| `SENSORCLOUDS_API_KEY` | ຄ່າລັບ — ອ່ານຝັ່ງ server ເທົ່ານັ້ນ ຫ້າມໃສ່ໃນໂຄດ ຫຼື `NEXT_PUBLIC_` |
| `SENSORCLOUDS_SLOT1_DEVICE_ID` | ID ອຸປະກອນຂອງຊ່ອງ 1 |

## ຂໍ້ຄວາມ ແລະ ສີ

- ຂໍ້ຄວາມໜ້າເວັບ (ລາວ) ຢູ່ `lib/text.ts` ໄຟລ໌ດຽວ — ແປໂດຍ AI ຄວນໃຫ້ຄົນລາວກວດ
- ສີທຸກຢ່າງເປັນ token ໃນ `app/globals.css` (ທີມມືດ = ຄ່າເລີ່ມຕົ້ນ, ສະຫວ່າງ = `[data-theme="light"]`) — ຫ້າມໃສ່ hex ໃນ component

## ທົດສອບເທິງມືຖືໃນ LAN (T13)

ເປົ້າໝາຍ: ເປີດເວັບແອັບຈາກມືຖືຈິງ ແລະ ໃຫ້ກ້ອງໃຊ້ໄດ້ (ກ້ອງຕ້ອງການ HTTPS). ໃຊ້ **port 3443** (ບໍ່ຊົນກັບ `npm run dev` ທີ່ port 3000)

> ໃຊ້ໃນ LAN / hotspot ເທົ່ານັ້ນ — ຫ້າມ port forwarding / tunnel (ບໍ່ມີ login)

### 1. ກຽມຄອມ
1. ຕໍ່ຄອມ ແລະ ມືຖືເຂົ້າ **Wi-Fi ດຽວກັນ** (ຫຼື hotspot ຂອງມືຖື) — ຫາ IP ຂອງຄອມດ້ວຍ `ipconfig` (ເຄື່ອງນີ້ເຄີຍເປັນ Wi-Fi `192.168.100.135`; Ethernet `192.168.1.10` / `.20` — ໃຊ້ IP ຂອງເຄືອຂ່າຍທີ່ມືຖືຢູ່ນຳ)
2. ເປີດ firewall ສະເພາະ port 3443 — ເປີດ PowerShell ແບບ **Run as administrator** ແລ້ວແລ່ນ (ຜູ້ໃຊ້ແລ່ນເອງ):
   ```powershell
   New-NetFirewallRule -DisplayName "SmartBox dev 3443" -Direction Inbound -Protocol TCP -LocalPort 3443 -Action Allow -Profile Private
   ```
   - `-Profile Private` = ໃຊ້ໄດ້ສະເພາະເຄືອຂ່າຍທີ່ Windows ຖືວ່າ "Private" — ຖ້າ Wi-Fi ຖືກຕັ້ງເປັນ Public ໃຫ້ປ່ຽນເປັນ Private ໃນ Settings ຫຼືປ່ຽນເປັນ `-Profile Any` (ບໍ່ແນະນຳເທິງ Wi-Fi ສາທາລະນະ)
   - ລຶບຄືນຫຼັງທົດສອບ: `Remove-NetFirewallRule -DisplayName "SmartBox dev 3443"`
3. ເລີ່ມ server (ໃນໂຟນເດີ `web`):
   ```bash
   npm run dev:lan
   ```
   ຄັ້ງທຳອິດ Next ຈະດາວໂຫຼດ `mkcert` ແລະ ສ້າງໃບຮັບຮອງໃນ `certificates/` (ຢູ່ໃນ `.gitignore` ແລ້ວ — ຫ້າມ commit)
   - ຖ້າມີໜ້າຕ່າງຖາມຕິດຕັ້ງ root CA ຂອງ mkcert ໃນ Windows ໃຫ້ກົດ Yes (ເປັນແຕ່ CA ໃນເຄື່ອງຄອມ)
   - ໃນ `next.config.ts` ມີ `allowedDevOrigins` ອະນຸຍາດ IP ເຄືອຂ່າຍພາຍໃນ (`192.168.*.*`, `10.*.*.*`, `172.16–31.*.*`) ແລ້ວ — ຖ້າໃຊ້ hostname ແບບອື່ນໃຫ້ຕັ້ງ `DEV_ALLOWED_ORIGINS=host1,host2` ກ່ອນແລ່ນ

### 2. ເປີດຈາກມືຖື
1. ເປີດ `https://<IP ຂອງຄອມ>:3443` (ເຊັ່ນ `https://192.168.100.135:3443`) ດ້ວຍ Chrome (Android) ຫຼື Safari (iOS)
2. ຈະຂຶ້ນເຕືອນວ່າ "ການເຊື່ອມຕໍ່ບໍ່ປອດໄພ / certificate ບໍ່ຖືກຕ້ອງ" (ເພາະ root CA ຂອງ mkcert ບໍ່ໄດ້ຢູ່ໃນມືຖື, ແລະ ໃບຮັບຮອງຂອງ `dev:lan` ອອກໃຫ້ `localhost` ບໍ່ມີ IP ຂອງຄອມ) ກົດ:
   - Android Chrome: **Advanced → Proceed to <IP> (unsafe)**
   - iOS Safari: **Show Details → visit this website → Visit Website**
3. ໄປໜ້າ **ສະແກນ** ກົດ "ເປີດກ້ອງ" → ອະນຸຍາດກ້ອງ. ຖ້າຂຶ້ນ "ກ້ອງໃຊ້ໄດ້ສະເພາະໜ້າ HTTPS" ຫຼື ກ້ອງບໍ່ເປີດ → ໃຊ້ວິທີ B ຂ້າງລຸ່ມ

### ວິທີ B (ໜ້າເຊື່ອຖືກວ່າ): ຕິດຕັ້ງ root CA ຂອງ mkcert ລົງມືຖື
ໃຊ້ເມື່ອວິທີຂ້າມຄຳເຕືອນໃຊ້ກ້ອງບໍ່ໄດ້ ຫຼື ບໍ່ຢາກກົດຂ້າມທຸກຄັ້ງ. ໃບຮັບຮອງຕ້ອງມີ IP ຂອງຄອມ — ສ້າງເອງ:
1. ໃນ PowerShell (ໂຟນເດີ `web`) ສ້າງໃບຮັບຮອງທີ່ມີ IP (ໃສ່ IP ຂອງເຄື່ອງທ່ານ; ໄຟລ໌ `mkcert` ຖືກດາວໂຫຼດມາແລ້ວຫຼັງແລ່ນ `dev:lan` ຄັ້ງທຳອິດ):
   ```powershell
   $mk = "$env:LOCALAPPDATA\mkcert\mkcert-v1.4.4-windows-amd64.exe"
   New-Item -ItemType Directory -Force certificates | Out-Null
   & $mk -key-file certificates/lan-key.pem -cert-file certificates/lan.pem localhost 127.0.0.1 ::1 192.168.100.135
   ```
2. ສົ່ງໄຟລ໌ root CA ໄປມືຖື: `$env:LOCALAPPDATA\mkcert\rootCA.pem` (ຫ້າມສົ່ງ `rootCA-key.pem` ເດັດຂາດ — ນັ້ນແມ່ນກຸນແຈລັບ)
3. ຕິດຕັ້ງໃນມືຖື:
   - Android: Settings → Security (ຫຼື Security & privacy) → Encryption & credentials → **Install a certificate → CA certificate** → ເລືອກ `rootCA.pem` (ຊື່ເມນູຕ່າງກັນຕາມຍີ່ຫໍ້; ອາດຕ້ອງປ່ຽນນາມສະກຸນເປັນ `.crt`)
   - iOS: ເປີດໄຟລ໌ (AirDrop / ອີເມວ) → Settings → **Profile Downloaded → Install**; ແລ້ວ Settings → General → About → **Certificate Trust Settings** → ເປີດ trust ເຕັມຮູບແບບໃຫ້ mkcert
4. ແລ່ນ `npm run dev:lan:ca` ແທນ `dev:lan` (ໃຊ້ໃບຮັບຮອງໃນ `certificates/lan*.pem`) ແລ້ວເປີດ `https://<IP>:3443` — ບໍ່ມີຄຳເຕືອນ
5. ເມື່ອທົດສອບສຳເລັດ ໃຫ້ລຶບ CA ອອກຈາກມືຖື, ແລະ ຫ້າມແຈກຈ່າຍ `rootCA-key.pem`

### ໝາຍເຫດ secure context
Browser ຕັດສິນ secure context ຈາກ **scheme `https:`** — ໃບຮັບຮອງ self-signed ທີ່ກົດ "ດຳເນີນການຕໍ່" ປົກກະຕິຍັງໃຊ້ `getUserMedia` ໄດ້ (Chrome / Safari) ແຕ່ **ຍັງບໍ່ໄດ້ທົດສອບກັບເຄື່ອງຈິງ** ແລະ ຄຸນລັກສະນະທີ່ຕ້ອງໃຊ້ໃບຮັບຮອງທີ່ເຊື່ອຖືໄດ້ (ເຊັ່ນ service worker ຂອງ Chrome, WebSocket HMR ຂອງ Safari) ອາດບໍ່ເຮັດວຽກ — ຖ້າເຈິບັນຫາໃຫ້ໃຊ້ວິທີ B

### 3. Checklist ທົດສອບ (ຕິກເມື່ອຜ່ານ)
- [ ] ໜ້າ `/shelf` ໂຫຼດໄດ້, ເຫັນ 6 ບັດ, ແຖບເທິງ "ຈຳລອງ 6/6 ຊ່ອງ", ບໍ່ມີ scroll ແນວນອນ (`/` = ແຊັດ Sokhen AI; ເມນູ ☰ ມຸມຂວາເທິງພາໄປໜ້າອື່ນ)
- [ ] **ສະແກນ QR / barcode ຈິງ** ຈາກກ້ອງຫຼັງ ໃນແສງປົກກະຕິ (ລອງທັງ QR ແລະ barcode 1D, ໄລຍະ 10–30 ຊມ) ແລ້ວຂຶ້ນ "ຢູ່ຊ່ອງ …" ຫຼື "ຍັງບໍ່ລົງທະບຽນ"
- [ ] ປຸ່ມສະຫຼັບກ້ອງ (ໜ້າ/ຫຼັງ) ໃຊ້ໄດ້; ອອກຈາກໜ້າສະແກນແລ້ວໄຟກ້ອງດັບ
- [ ] ປືນຍິງ barcode (ຖ້າມີ — ແບບ Bluetooth/USB ທີ່ພິມເຂົ້າຊ່ອງ + Enter): ຍິງຕິດຕໍ່ກັນຫຼາຍກ່ອງ ຄ່າໃໝ່ແທນຄ່າເກົ່າ ບໍ່ຕໍ່ທ້າຍ
- [ ] ລົງທະບຽນກ່ອງຈາກຜົນສະແກນ → ບັນທຶກສຳເລັດ → "ສະແກນກ່ອງຕໍ່ໄປ"
- [ ] ທີມມືດ ແລະ ສະຫວ່າງ: ຕົວອັກສອນອ່ານໄດ້ກາງແຈ້ງ/ໃນໂຮງງານ, ປຸ່ມກົດງ່າຍດ້ວຍນິ້ວໂປ້
- [ ] ອອບລາຍ: ເປີດ airplane mode ຂະນະເປີດໜ້າ `/shelf` → ເຫັນ banner "ບໍ່ມີອິນເຕີເນັດ", ຂໍ້ມູນ cache, ປຸ່ມບັນທຶກ/ຄົ້ນຫາຖືກປິດພ້ອມເຫດຜົນ; ເປີດເນັດຄືນ → ກັບມາເອງ
- [ ] safe-area: ເທິງ iPhone ທີ່ມີ notch / home indicator — ຊ່ອງພິມ (composer) ໜ້າແຊັດ ແລະ ເນື້ອໃນບໍ່ຖືກ home indicator ບັງ; ຫັນຈໍແນວນອນ (ຖ້າໃຊ້)
- [ ] ເພີ່ມໄປໜ້າຈໍຫຼັກ (Add to Home Screen): ໄອຄອນຂຶ້ນ, ເປີດແບບ standalone ບໍ່ມີແຖບ browser (ຍັງບໍ່ມີ service worker ຈຶ່ງເປີດຕອນອອບລາຍບໍ່ໄດ້ — ເປັນໄປຕາມທີ່ອອກແບບ)

### ໝາຍເຫດຕອນທົດສອບລົງທະບຽນ
**ຫຼີກລະຫັດ `BOX-01` … `BOX-06`** — ລະຫັດເຫຼົ່ານີ້ຖືກໃຊ້ໂດຍຂໍ້ມູນຈຳລອງຂອງຊ່ອງ 1–6 (ຈັບຄູ່ດ້ວຍ `box_id`); ໃຊ້ລະຫັດອື່ນ ເຊັ່ນ `TEST-1`. ຂໍ້ມູນກ່ອງເກັບໃນ `web/data/boxes.json` (ຢູ່ໃນ `.gitignore`) — ລຶບກ່ອງທົດສອບຫຼັງຈົບໂດຍແກ້ໄຟລ໌ນັ້ນ

## ສະຕັອກ ແລະ ໂໝດເດໂມ (C8 / C11)

ສະຕັອກ = ປະຫວັດ ຮັບເຂົ້າ / ເບີກອອກ / ປັບຍອດ ຕໍ່ກ່ອງ (1 ກ່ອງ = 1 ສິນຄ້າ) — **ຄົງເຫຼືອຄິດຈາກປະຫວັດສະເໝີ** (`adjust` ລ່າສຸດ + in − out); ເບີກຈົນຕິດລົບ → 409 "ຄົງເຫຼືອບໍ່ພໍ (ມີ X)". ບັນທຶກແລ້ວແກ້/ລຶບບໍ່ໄດ້ (ຜິດ → ປັບຍອດ). ຄ່າເລີ່ມຕົ້ນ: ໜ່ວຍ "ອັນ", lead time 3 ມື້, safety 2 ມື້ (ແກ້ໄດ້ຕໍ່ລາຍການ)

| env | ຄວາມໝາຍ |
|---|---|
| `STOCK_STORAGE` | `json` (ຕອນນີ້) |
| `STOCK_DATA_MODE` | `real` (ເລີ່ມຕົ້ນ → `data/stock.json`, `data/orders.json`) ຫຼື `demo` (→ `data/demo/…`) — **ສອງໂໝດບໍ່ອ່ານ/ບໍ່ຂຽນໄຟລ໌ຂອງກັນ**; ປ່ຽນແລ້ວຕ້ອງ restart server |
| `STOCK_DEFAULT_LEAD_DAYS` / `STOCK_DEFAULT_SAFETY_DAYS` | 3 / 2 (ຈຳນວນເຕັມ; lead 1–365, safety 0–365) |
| `STOCK_REQUIRE_RECORDER` | `true` = ບັງຄັບຊື່ຜູ້ບັນທຶກ (ເດໂມ `false`) |
| `CHAT_PROVIDER` | `rules` (ເລີ່ມຕົ້ນ $0) · `fake` (test) · `off` · `gemini` (ເບິ່ງຫົວຂໍ້ "Gemini free tier"; ບໍ່ມີ key → `rules`) · `anthropic` ຍັງບໍ່ເຮັດ → ຕົກໄປ `rules` + log ລາວ |

### ຊຸດ env ສຳລັບ "ເດໂມ" (present) — ໃສ່ໃນ `web/.env.local`
```
STOCK_DATA_MODE=demo
BOX_JSON_FILE=./data/demo/boxes.json
STOCK_REQUIRE_RECORDER=false
CHAT_PROVIDER=rules
```
ແລ້ວ `npm run demo:reset` ແລະ restart server (ຕອນເລີ່ມຈະພິມ "ໂໝດຂໍ້ມູນສະຕັອກ: ເດໂມ"). **ຫ້າມລືມ `BOX_JSON_FILE`** — ບໍ່ດັ່ງນັ້ນກ່ອງຈິງຈະປົນກັບສະຕັອກຈຳລອງ (server ຈະເຕືອນຕອນເລີ່ມ)

### ຊຸດ env ສຳລັບ "ຂໍ້ມູນຈິງ" (ຄ່າເລີ່ມຕົ້ນ)
```
STOCK_DATA_MODE=real
BOX_JSON_FILE=./data/boxes.json
```

### ຂໍ້ມູນເດໂມ
- `npm run demo:reset` — ລຶບ 3 ໄຟລ໌ໃນ `data/demo/` ແລ້ວສ້າງໃໝ່ (ໃຊ້ກ່ອນທຸກຮອບ present/ຊ້ອມ); `npm run seed:demo-stock` = ສ້າງທັບໂດຍບໍ່ລຶບກ່ອນ
- ສ້າງ: 11 ກ່ອງ (`BOX-01`…`BOX-06` ກົງກັບຊ່ອງ mock 1–6 + `BOX-07`…`BOX-11`), ປະຫວັດ 30 ມື້ (ວັນອາທິດພັກ, ເສົາເຄິ່ງມື້), ໃບສັ່ງຊື້ `ordered` 1 ໃບ; ສະຖານະເປົ້າໝາຍ: ok ຫຼາຍສຸດ, low 2 (`BOX-02`, `BOX-07`), out 1 (`BOX-04`), ordered 1 (`BOX-05`), ຂໍ້ມູນບໍ່ພໍທຳນາຍ 1 (`BOX-11` ສິນຄ້າໃໝ່ 3 ມື້)
- "ມື້ນີ້" ຂອງ seed = ວັນທີທີ່ແລ່ນ; ແລ່ນຊ້ຳມື້ດຽວກັນໄດ້ໄຟລ໌ຄືກັນທຸກ byte
- ທຸກໄຟລ໌ເດໂມມີ `meta.dataMode = "demo"` + `simulated: true`; ສະຄຣິບຂຽນສະເພາະໂຟນເດີ `data/demo` (path ອື່ນ → ປະຕິເສດ) ແລະ adapter ປະຕິເສດໄຟລ໌ເດໂມໃນໂໝດຈິງ (ແລະ ກົງກັນຂ້າມ)
- ຊື່ສິນຄ້າເດໂມ (ກະດຸມດຳ, ສາຍໄຟ, ນັອດ, ເທບກາວ, ຊິບ YKK, ດ້າຍຫຍິບ …) ແປ/ຕັ້ງໂດຍ AI — **ຄົນລາວຄວນກວດ (CQ11)** ແກ້ໄດ້ທີ່ `DEMO_ITEMS` ໃນ `scripts/seed-demo-stock.mjs`

### API ສະຕັອກ
| ເສັ້ນທາງ | ໜ້າທີ່ |
|---|---|
| `GET /api/stock[?code=]` | ລາຍການ + ຄົງເຫຼືອ + `dataMode` |
| `GET /api/stock/movements?code=&limit=` | ປະຫວັດ (ໃໝ່ສຸດກ່ອນ; limit 1–500) |
| `POST /api/stock/movements` | ບັນທຶກ `{code, kind: in\|out\|adjust, qty, unit?, note?, recordedBy?, via?}` — ຕ້ອງມີ header `Idempotency-Key` (8–128 ຕົວ); 201 ສຳເລັດ · 200 key ຊ້ຳ (ບໍ່ສ້າງຊ້ຳ) · 400 `field` · 404 ບໍ່ມີກ່ອງ · 409 ຄົງເຫຼືອບໍ່ພໍ / key ຊ້ຳແຕ່ຂໍ້ມູນຕ່າງ · 415 |
| `GET/PUT /api/stock/settings/[code]` | ຄ່າຕັ້ງ `{unit, leadTimeDays 1–365, safetyDays 0–365, reviewDays 1–365, packSize 1–100000}` |

### ແຈ້ງເຕືອນ + ໃບສັ່ງຊື້ພາຍໃນ (C12)
ໃບສັ່ງຊື້ **ພາຍໃນ — ຍັງບໍ່ໄດ້ສົ່ງຫາຜູ້ສະໜອງ**; ແຈ້ງເຕືອນຄິດຕອນເປີດໜ້າ (ບໍ່ມີ push) ຢູ່ໃນແອັບເທົ່ານັ້ນ. ການບັນທຶກແທ້ເກີດເມື່ອ **ຄົນກົດປຸ່ມ** ເທົ່ານັ້ນ (chat/tool ບໍ່ຂຽນເອງ).
| ເສັ້ນທາງ | ໜ້າທີ່ |
|---|---|
| `GET /api/alerts` | `{alerts, count, dataMode}` — ໝົດ > ໃກ້ໝົດ > ສັ່ງແລ້ວເກີນກຳນົດ (`lib/alerts.ts`; ໃບສັ່ງຄ້າງ → ບໍ່ເຕືອນ low ຊ້ຳ) |
| `GET /api/orders[?status=]` | ໃບສັ່ງຊື້ (ໃໝ່ສຸດກ່ອນ) |
| `POST /api/orders` | `{items:[{code, qty 1–9999}] (1–10 ລາຍການ), note?, recordedBy?}` + header `Idempotency-Key`; ຊື່/ໜ່ວຍ server ຫາເອງຈາກກ່ອງ; 201 · 200 key ຊ້ຳ · 400 `field` · 404 ບໍ່ມີກ່ອງ · 409 key ຊ້ຳແຕ່ຂໍ້ມູນຕ່າງ |
| `GET/PATCH /api/orders/[id]` | ອ່ານ 1 ໃບ / `{status:"cancelled"}` ຍົກເລີກ (409 ຖ້າບໍ່ໄດ້ລໍຮັບແລ້ວ) |
| `POST /api/orders/[id]/receive` | `{items:[{code, qty ≥ 0}], note?, recordedBy?}` → ບັນທຶກ "ຮັບເຂົ້າ" (`via: order_receive`) + ໃບເປັນ `received`; ສົ່ງຄືນໄດ້ປອດໄພ (key ຂອງ movement ຄົງທີ່ຕໍ່ໃບ+ລາຍການ) |

### ຮັບຂອງຕາມໃບສັ່ງ (ປັບ 14 ທ.ວ.)
ຮັບໄດ້ **ຄັ້ງດຽວ** — ບັນທຶກແລ້ວໃບເປັນ `received` ທັນທີ (ຮັບຫຼາຍຮອບ = ຫຼັງ present, ຍັງບໍ່ເຮັດ). ຖ້າ **ຮັບໜ້ອຍກວ່າ ຫຼື ຫຼາຍກວ່າທີ່ສັ່ງ** ຟອມຂຶ້ນ Sheet ຢືນຢັນໃນແອັບ (ບອກລາຍການ/ຈຳນວນທີ່ຂາດ ຫຼື ເກີນ) ກ່ອນບັນທຶກ — ບໍ່ບລັອກຖ້າຢືນຢັນ. ໃບ `received` ເກັບ `receivedQty` ຕໍ່ລາຍການ ແລະ ໜ້າ `/orders` ສະແດງ "ຮັບ X / ສັ່ງ Y" (ປ້າຍ "ຮັບບໍ່ຄົບ"/"ຮັບເກີນ"); response ຂອງ `POST /api/orders/[id]/receive` ມີ `short` / `over` (ລາຍການຂາດ/ເກີນ) ໃຫ້ UI ໃຊ້.

## ແຊັດສະຕັອກ (C13)
ແຊັດຖາມ/ຮ່າງໄດ້ ແຕ່ **ບໍ່ບັນທຶກເອງ**: tool 7–10 ຢູ່ `lib/chat/stockTools.ts` (`get_stock`, `draft_stock_movement`, `list_alerts`, `draft_reorder`) ອ່ານຜ່ານ `StockPort` (ອ່ານຢ່າງດຽວ). ຮ່າງສະແດງເປັນບັດ → **ຄົນກົດ "ຢືນຢັນ"** → REST ເດີມ (`POST /api/stock/movements` ດ້ວຍ `via:"chat"`, `POST /api/orders` ຜ່ານ `OrderDraftEditor`). Idempotency-Key ຄົງທີ່ຕໍ່ບັດ (ກົດຊ້ຳ/reload ບໍ່ບັນທຶກຊ້ຳ); ເບີກເກີນຄົງເຫຼືອ → ຢືນຢັນບໍ່ໄດ້.
ຕົວຢ່າງທີ່ພິມໄດ້: `ເບີກ BOX-01 20` · `ເບີກກະດຸມດຳ ໒໐ ອັນ` · `ຮັບເຂົ້າ BOX-02 50` · `ເບີກກະດຸມດຳ` (ແລ້ວຕອບ `20`) · `BOX-01 ຍັງເຫຼືອເທົ່າໃດ` · `ຂອງໃກ້ໝົດມີຫຍັງ` · `ສັ່ງຊື້ BOX-03` · `ສັ່ງຊື້ທີ່ໃກ້ໝົດ`.

## Gemini free tier (C14)
`CHAT_PROVIDER=gemini` + `GEMINI_API_KEY` → ຄຳຕອບເປັນ `mode:"ai"` ("ຕອບດ້ວຍ AI (Gemini) · ອາດຜິດພາດ — ກວດຂໍ້ມູນໃນບັດ") ດ້ວຍ function calling ຜ່ານ tool registry ດຽວກັບ rules (≤ 5 ຮອບ, ຮອບທີ 6 ບໍ່ໃຫ້ tool). **ບໍ່ມີ key / 429 / ໂຄຕ້າໝົດ / timeout 15 ວິ / ບໍ່ມີເນັດ / ຖືກບລັອກ / ຕອບວ່າງ → ຕອບດ້ວຍກົດ (rules) ພ້ອມ notice** (ລົ້ມ 3 ຄັ້ງຕິດ → ພັກ 5 ນາທີ). ແຜນ $0: ຢ່າເປີດ billing.

**ຂໍ້ມູນທີ່ກວດຈາກເອກະສານທາງການ ວັນທີ 2026-12-14** (ດຶງຈາກ `ai.google.dev/gemini-api/docs/*.md.txt`; Google ປ່ຽນໄດ້ ກວດໃໝ່ກ່ອນໃຊ້ຈິງ):
| ຫົວຂໍ້ | ຄ່າທີ່ກວດໄດ້ | ແຫຼ່ງ |
|---|---|---|
| SDK JavaScript ທາງການ | `@google/genai` **3.9.0** (ຕິດຕັ້ງແບບແນ່ນອນ; ຕ້ອງ Node ≥ 22) — ໃຊ້ `ai.models.generateContent` (README ຂອງ SDK ບອກວ່າເປັນ API "legacy" ແຕ່ "ຍັງຮອງຮັບເຕັມ"; ແນະນຳ Interactions API ສຳລັບໂຄດໃໝ່ — ຍັງບໍ່ໄດ້ຍ້າຍ) | `npm view @google/genai`; `node_modules/@google/genai/README.md` |
| model ທີ່ໃຊ້ | **`gemini-3.5-flash-lite`** (stable; function calling ✔; free tier "Free of charge" ທັງ input/output; thinking ເລີ່ມຕົ້ນ minimal) · ທາງເລືອກທີ່ເກັ່ງກວ່າ `gemini-3.8-flash` (stable, free tier ບໍ່ຄິດເງິນຄືກັນ ແຕ່ເອກະສານບອກວ່າບໍ່ຮອງຮັບ thinking level `minimal`) ຕັ້ງທີ່ `GEMINI_MODEL` | `/docs/models/gemini-3.5-flash-lite`, `/docs/pricing`, `/docs/thinking` |
| ໂຄຕ້າ/rate limit ຂອງ free tier (ຂອງ model ຂໍ້ຄວາມ) | **ບໍ່ມີຕົວເລກໃນເອກະສານ** — ເອກະສານບອກວ່າເບິ່ງໃນ AI Studio (`https://aistudio.google.com/rate-limit`); ຈຳກັດຕໍ່ _project_ ບໍ່ແມ່ນຕໍ່ key; RPD ຣີເຊັດທ່ຽງຄືນເວລາ Pacific. ຈຶ່ງ **ບໍ່ຮູ້ວ່າ `CHAT_DAILY_LIMIT=100` ຕ່ຳກວ່າໂຄຕ້າຈິງບໍ** — ຜູ້ໃຊ້ຕ້ອງເປີດໜ້າ rate-limit ຂອງ project ຕົນເອງ ແລ້ວຕັ້ງ `CHAT_DAILY_LIMIT`/`CHAT_RATE_PER_MIN` ໃຫ້ຕ່ຳກວ່າ | `/docs/rate-limits` |
| ເງື່ອນໄຂການນຳຂໍ້ມູນໄປໃຊ້ (free tier) | **Google ໃຊ້ prompt ແລະ ຄຳຕອບ ເພື່ອປັບປຸງຜະລິດຕະພັນ ແລະ ມີຄົນອ່ານ/ຕິດປ້າຍໄດ້** ("Do not submit sensitive, confidential, or personal information to the Unpaid Services"); Paid tier ບໍ່ນຳໄປໃຊ້ → ໃຊ້ **ຂໍ້ມູນເດໂມ (`STOCK_DATA_MODE=demo`) ເທົ່ານັ້ນ**; ແຊັດສົ່ງຊື່ກ່ອງ/ຈຳນວນ/ແຈ້ງເຕືອນ ຜ່ານ tool ໄປ Google ດ້ວຍ | `/docs/terms#unpaid-services`, `/docs/pricing` ("Used to improve our products: Yes") |
| ປະເທດທີ່ໃຊ້ໄດ້ | **ລາວ (Laos) ຢູ່ໃນລາຍການ** (ໄທກໍຢູ່) — ແຕ່ຕ້ອງມີອາຍຸຕາມເງື່ອນໄຂບັນຊີ Google | `/docs/available-regions` |
| ສ້າງ key | Google AI Studio → API keys (ຕ້ອງມີ project; ບາງ project ຕ້ອງ verification ກ່ອນໃຊ້ free tier); ບັນຊີໃໝ່ເລີ່ມທີ່ Free Tier; ການຍ້າຍໄປ Paid ຕ້ອງຜູກ billing account (ຈຶ່ງຢ່າຕັ້ງ) | `/docs/api-key`, `/docs/billing` |

**ຜູ້ໃຊ້ຕ້ອງເຮັດ (ຄັ້ງດຽວ):** (1) ອ່ານ ແລະ ຍອມຮັບເງື່ອນໄຂ free tier ຂ້າງເທິງ (ຂໍ້ມູນຖືກນຳໄປໃຊ້) — ໃຊ້ເດໂມເທົ່ານັ້ນ; (2) ເຂົ້າ <https://aistudio.google.com/apikey> ສ້າງ key ເອງ ໂດຍ **ບໍ່ເປີດ billing**; (3) ເປີດ `https://aistudio.google.com/rate-limit` ເບິ່ງໂຄຕ້າ model ທີ່ຈະໃຊ້; (4) ໃສ່ `web/.env.local`: `CHAT_PROVIDER=gemini`, `GEMINI_API_KEY=<key>`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `STOCK_DATA_MODE=demo`, `BOX_JSON_FILE=./data/demo/boxes.json`, ແລະ `CHAT_DAILY_LIMIT` ໃຫ້ຕ່ຳກວ່າໂຄຕ້າທີ່ເຫັນ; (5) restart server — chip ເທິງຈະເປັນ "AI: Gemini" ຖ້າພ້ອມ. **ຫ້າມສົ່ງ key ໃນແຊັດ / ຫ້າມ commit**. ຖອດ key ອອກ → ກັບໄປ `rules` ເອງ.
ຖ້າໃຊ້ `STOCK_DATA_MODE=real` ຄູ່ກັບ gemini server ພິມຄຳເຕືອນຕອນເລີ່ມ (ຂໍ້ມູນຈິງອາດຖືກສົ່ງໄປ Google).
ການທົດສອບອັດຕະໂນມັດໃຊ້ client ປອມເທົ່ານັ້ນ (`tests/chat/gemini.test.ts`) — **ຍັງບໍ່ເຄີຍເອີ້ນ API ແທ້** ແລະ ຄຸນນະພາບພາສາລາວຂອງ Gemini ຍັງບໍ່ໄດ້ວັດ (C15).

### ໜ້າຕ່າງໆ (ຫຼັງ C6 — ບໍ່ມີ BottomNav ແລ້ວ)
`/` = ແຊັດ Sokhen AI (ປະຫວັດໃນ sessionStorage; `/chat` redirect ມາ `/`) · ເມນູ ☰ ມຸມຂວາເທິງ → ຊັ້ນວາງ `/shelf`, ສະແກນ `/scan`, ລົງທະບຽນ `/register`, ກ່ອງ `/boxes`, ຮັບ/ເບີກ `/stock`, ແຈ້ງເຕືອນ `/alerts`, ໃບສັ່ງຊື້ `/orders` (+ ຮັບຂອງ `/orders/[id]/receive`) · ກະດິ່ງ 🔔 ຂ້າງເມນູ ສະແດງຈຳນວນແຈ້ງເຕືອນ.
