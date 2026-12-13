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
- [ ] ໜ້າ `/` ໂຫຼດໄດ້, ເຫັນ 6 ບັດ, ແຖບເທິງ "ຈຳລອງ 6/6 ຊ່ອງ", ບໍ່ມີ scroll ແນວນອນ
- [ ] **ສະແກນ QR / barcode ຈິງ** ຈາກກ້ອງຫຼັງ ໃນແສງປົກກະຕິ (ລອງທັງ QR ແລະ barcode 1D, ໄລຍະ 10–30 ຊມ) ແລ້ວຂຶ້ນ "ຢູ່ຊ່ອງ …" ຫຼື "ຍັງບໍ່ລົງທະບຽນ"
- [ ] ປຸ່ມສະຫຼັບກ້ອງ (ໜ້າ/ຫຼັງ) ໃຊ້ໄດ້; ອອກຈາກໜ້າສະແກນແລ້ວໄຟກ້ອງດັບ
- [ ] ປືນຍິງ barcode (ຖ້າມີ — ແບບ Bluetooth/USB ທີ່ພິມເຂົ້າຊ່ອງ + Enter): ຍິງຕິດຕໍ່ກັນຫຼາຍກ່ອງ ຄ່າໃໝ່ແທນຄ່າເກົ່າ ບໍ່ຕໍ່ທ້າຍ
- [ ] ລົງທະບຽນກ່ອງຈາກຜົນສະແກນ → ບັນທຶກສຳເລັດ → "ສະແກນກ່ອງຕໍ່ໄປ"
- [ ] ທີມມືດ ແລະ ສະຫວ່າງ: ຕົວອັກສອນອ່ານໄດ້ກາງແຈ້ງ/ໃນໂຮງງານ, ປຸ່ມກົດງ່າຍດ້ວຍນິ້ວໂປ້
- [ ] ອອບລາຍ: ເປີດ airplane mode ຂະນະເປີດໜ້າ `/` → ເຫັນ banner "ບໍ່ມີອິນເຕີເນັດ", ຂໍ້ມູນ cache, ປຸ່ມບັນທຶກ/ຄົ້ນຫາຖືກປິດພ້ອມເຫດຜົນ; ເປີດເນັດຄືນ → ກັບມາເອງ
- [ ] safe-area: ເທິງ iPhone ທີ່ມີ notch / home indicator — bottom nav ບໍ່ຖືກບັງ, ເນື້ອໃນບໍ່ຖືກ nav ທັບ; ຫັນຈໍແນວນອນ (ຖ້າໃຊ້)
- [ ] ເພີ່ມໄປໜ້າຈໍຫຼັກ (Add to Home Screen): ໄອຄອນຂຶ້ນ, ເປີດແບບ standalone ບໍ່ມີແຖບ browser (ຍັງບໍ່ມີ service worker ຈຶ່ງເປີດຕອນອອບລາຍບໍ່ໄດ້ — ເປັນໄປຕາມທີ່ອອກແບບ)

### ໝາຍເຫດຕອນທົດສອບລົງທະບຽນ
**ຫຼີກລະຫັດ `BOX-01` … `BOX-06`** — ລະຫັດເຫຼົ່ານີ້ຖືກໃຊ້ໂດຍຂໍ້ມູນຈຳລອງຂອງຊ່ອງ 1–6 (ຈັບຄູ່ດ້ວຍ `box_id`); ໃຊ້ລະຫັດອື່ນ ເຊັ່ນ `TEST-1`. ຂໍ້ມູນກ່ອງເກັບໃນ `web/data/boxes.json` (ຢູ່ໃນ `.gitignore`) — ລຶບກ່ອງທົດສອບຫຼັງຈົບໂດຍແກ້ໄຟລ໌ນັ້ນ
