# Smart Box Finder — ແຜນ Frontend ໃໝ່ (mobile-first)

> **ສະບັບ 3 — 12 ທັນວາ 2026** (ສະບັບ 1–2 ມື້ດຽວກັນ) — ຂຽນໂດຍ planner
> ສິ່ງທີ່ປ່ຽນຈາກສະບັບ 2 (ຄຳຕອບຮອບ 2 ຂອງຜູ້ໃຊ້):
> - **Mascot = ແນວຄິດ A "ກ່ອງນ້ອຍ"** (ກ່ອງຕົວນ້ອຍ ຕາເປັນໄຟ LED ປ່ຽນສີຕາມສະຖານະ) — ລາຍເສັ້ນ/ຊື່ ຍັງບໍ່ກຳນົດ
> - **ບໍ່ມີ login / ບໍ່ແຍກສິດ** — ໃຊ້ໃນວົງ LAN / hotspot ວັນເດໂມເທົ່ານັ້ນ
> - **ຈຳລອງໃຫ້ຄົບ 6 ຊ່ອງ**: ຊ່ອງ 1 ໃຊ້ຂໍ້ມູນຈິງ (ຖ້າຕັ້ງຄ່າ Sensorclouds) ຊ່ອງ 2–6 ໃຊ້ mock ສະເໝີ ພ້ອມປ້າຍຈຳລອງຊັດເຈນ
> - **ຍັງບໍ່ມີ Sensorclouds API key** → ຄ່າເລີ່ມຕົ້ນ `SLOT_SOURCE=mock` (ທຸກຊ່ອງຈຳລອງ); ການທົດສອບກັບ Sensorclouds ແທ້ ແຍກເປັນວຽກ W1 ລໍ key
>
> ສິ່ງທີ່ປ່ຽນຈາກສະບັບ 1 ເປັນ 2:
> - ອະນຸມັດ stack Next.js + TypeScript + Tailwind; ຍັງບໍ່ມີແບບໜ້າຕາຂອງຕົນເອງ → ໃຊ້ design system ນີ້ເປັນພື້ນ
> - ຜູ້ໃຊ້ຫຼັກ = **ຜູ້ຈັດການຝ່າຍຜະລິດ**
> - **ທີມມືດ (dark) ເປັນຄ່າເລີ່ມຕົ້ນ + ມີທີມສະຫວ່າງ (light)**, ບຸກຄະລິກເປັນມິດແບບ mascot (ລາຍລະອຽດ mascot ລໍຄຳຕອບ)
> - ຊັ້ນເກັບຂໍ້ມູນ **ສະຫຼັບໄດ້** (interface ດຽວ, ເຮັດ JSON ກ່ອນ, Supabase / backend ຂອງໝູ່ເພີ່ມພາຍຫຼັງ)
> - **T0 ສຳເລັດ**: ກວດ `firmware/MQTT_CONTRACT.md` ຂອງ repo ໝູ່ແລ້ວ ແກ້ຕາຕະລາງສະຖານະໃຫ້ກົງຄ່າຈິງ; ກວດ backend/simulator ຂອງໝູ່ແລ້ວ (ຫົວຂໍ້ 5.5)
>
> ສະຖານະ: **T1–T14 ເລີ່ມໄດ້ເລີຍ** ບໍ່ຕິດຄຳຖາມທີ່ເຫຼືອ — ແນະນຳຮອບ 1: T1–T3, ຮອບ 2: T4–T6, ຮອບ 3: T7–T8, ຈາກນັ້ນ T9–T14 (ຖ້າ Q4 ເພີ່ມຈຳນວນ/ຂະໜາດ ຈະເພີ່ມ field ທາງເລືອກໃນ T6/T10 ພາຍຫຼັງ); W1 ລໍ API key, F1–F3 ລໍຄຳຕອບ — ຄຳຖາມທີ່ຍັງເຫຼືອຢູ່ຫົວຂໍ້ 9
> ອ່ານຄູ່ກັບ `docs/PROJECT_NOTES.md` ຫົວຂໍ້ 11–16 ແລະ `docs/Smart-Box-Finder-ສະຫຼຸບໂຄງການ.md` ຫົວຂໍ້ 3, 6
> **ແຜນໃໝ່ (13 ທ.ວ.): ChatBot "Sokhen AI" (ໂໝດກົດ $0 + Gemini ທາງເລືອກ) + ສະຕັອກ/ທຳນາຍ/ແຈ້ງເຕືອນ, Present ນັກລົງທຶນ ~19–25 ທ.ວ. → `docs/frontend/CHATBOT_PLAN.md` (ວຽກ C1–C20, ຕາຕະລາງເວລາຫົວຂໍ້ 9.0; ເກນ T4/T8/T9 ບາງຂໍ້ຖືກແທນ — ຫົວຂໍ້ 6.3)**
> ພາສາລາວໃນໄຟລ໌ນີ້ ແລະ ຂໍ້ຄວາມໜ້າເວັບ ແປໂດຍ AI — ຄວນໃຫ້ຄົນລາວໃນທີມກວດ

---

## 0. ກົດທີ່ຕ້ອງເຮັດຕາມສະເໝີ (worker ແລະ tester ກວດທຸກງານ)

1. **box_id** ຕ້ອງກົງກັບ `^[A-Za-z0-9_.:-]{1,64}$` (ກົດຂອງ firmware 0.7.1) — ກວດທັງ client (ບອກຜິດທັນທີ) ແລະ server (ຕອບ 400) ໃຊ້ຟັງຊັນດຽວກັນຈາກ `lib/boxId.ts`; **ຕົວພິມໃຫຍ່-ນ້ອຍ (ຜູ້ໃຊ້ອະນຸມັດ 13 ທ.ວ. ຮອບ 5):** ເກັບລະຫັດຕາມທີ່ພິມ (ບໍ່ແປງ) ແຕ່ຄົ້ນຫາ / ສະແກນ / ຈັບຄູ່ກັບ `box_id` ຂອງຊ່ອງ **ບໍ່ສົນຕົວພິມ** ແລະ ຫ້າມລົງທະບຽນລະຫັດທີ່ຕ່າງກັນແຕ່ຕົວພິມ (409 ພ້ອມກ່ອງເດີມ) — ເຮັດໃນ `BoxRepository` (`get` / `create`) ແລະ `findSlotForBox`; contract test ໃຊ້ກັບທຸກ adapter
2. ຂໍ້ມູນຊ່ອງໃຊ້ຮູບແບບ **snapshot ຂອງ fw 0.7.1** ຕາມ `MQTT_CONTRACT.md` (`kind:"slot"`, `occupied`, `sensor_valid`, `state`, `inventory`, `box_id`, `pickup_pending`, `available` ...) — ຫົວຂໍ້ 5.3
3. **Sensorclouds REST API ອ່ານໄດ້ຢ່າງດຽວ** — ສັ່ງ `find`/`store` ຜ່ານ REST ບໍ່ໄດ້ (PROJECT_NOTES ຫົວຂໍ້ 12) ຫ້າມສ້າງປຸ່ມທີ່ທຳທ່າວ່າສັ່ງບອດໄດ້
4. **ຫ້າມມີ API key ໃນໂຄດຝັ່ງ client** — ອ່ານສະເພາະໃນ server (Route Handler / Server Component + `import "server-only"`) ຈາກ `web/.env.local` ເທົ່ານັ້ນ ຫ້າມໃຊ້ prefix `NEXT_PUBLIC_` ກັບຄ່າລັບ
5. **ຄອມເມັນໃນໂຄດ ແລະ ຂໍ້ຄວາມໜ້າເວັບເປັນພາສາລາວ** (ຊື່ຕົວແປ/ຟັງຊັນ ແລະ ຄຳສັ່ງ `find` `store` ເປັນພາສາອັງກິດ) ຂໍ້ຄວາມໜ້າເວັບລວມໄວ້ `lib/text.ts` ໄຟລ໌ດຽວ
6. ສີສະຖານະ **ຕ້ອງມີຂໍ້ຄວາມ + icon ກຳກັບສະເໝີ** ຫ້າມໃຊ້ສີຢ່າງດຽວ; mascot **ຫ້າມ**ໃຊ້ແທນຂໍ້ຄວາມສະຖານະ
7. Sensorclouds ຕໍ່ບໍ່ໄດ້ / ບໍ່ໄດ້ຕັ້ງ `.env.local` → ໜ້າເວັບ **ຫ້າມພັງ** ໃຊ້ຂໍ້ມູນຈຳລອງ; **ທຸກຊ່ອງທີ່ເປັນ mock (ລວມຊ່ອງ 2–6 ສະເໝີ) ຕ້ອງມີປ້າຍ "ຈຳລອງ" ເທິງບັດຂອງຊ່ອງນັ້ນເອງ** ບໍ່ແມ່ນແຕ່ປ້າຍລວມ
11. **ບໍ່ມີ login** — ແອັບອອກແບບສຳລັບວົງ LAN / hotspot ເທົ່ານັ້ນ ຫ້າມເປີດສູ່ອິນເຕີເນັດສາທາລະນະ (README ຕ້ອງຂຽນເຕືອນ); `next dev`/`next start` ຟັງໃນ LAN ໄດ້ ແຕ່ຫ້າມຕັ້ງ port forwarding / tunnel
8. ໜ້າເວັບ ແລະ API ຫ້າມເອີ້ນຖານຂໍ້ມູນ/ໄຟລ໌ກົງໆ — ຜ່ານ `BoxRepository` (ຫົວຂໍ້ 5.4) ເທົ່ານັ້ນ
9. ທຸກໜ້າ ແລະ component ຕ້ອງຜ່ານ contrast **ທັງທີມມືດ ແລະ ທີມສະຫວ່າງ**
10. ຜູ້ໃຊ້ພິມຄຳສັ່ງ git ເອງ — worker/tester ຫ້າມ commit/push; ຫ້າມແກ້ໄຟລ໌ໃນ repo ໝູ່

---

## 1. ເປົ້າໝາຍ ແລະ ຜູ້ໃຊ້

### 1.1 ເປົ້າໝາຍ
ເວັບແອັບເທິງມືຖືທີ່ເຮັດ 3 ຢ່າງໃຫ້ໄວທີ່ສຸດ:
1. **ເບິ່ງສະຖານະຊັ້ນວາງແບບສົດ** (ມີກ່ອງ / ຫວ່າງ / ກຳລັງຊອກ / ຫຍິບຜິດ / ກ່ອງຫາຍ / ລໍຢືນຢັນການເບີກ / ບອດ offline)
2. **ສະແກນກ່ອງ → ຮູ້ທັນທີວ່າຢູ່ຊ່ອງໃດ** (ຫຼື ຍັງບໍ່ລົງທະບຽນ → ລົງທະບຽນຕໍ່ໄດ້ເລີຍ)
3. **ລົງທະບຽນກ່ອງ** ດ້ວຍ barcode/QR (ກ້ອງມືຖື, ພິມເອງ ຫຼື ປືນຍິງ)

ນອກຂອບເຂດສະບັບນີ້ (ລໍຄຳຕອບຫົວຂໍ້ 9): ສັ່ງ find/store ຈາກເວັບ, ເລືອກຊ່ອງອັດຕະໂນມັດ, FIFO, KPI dashboard ຈໍໃຫຍ່, ແຈ້ງເຕືອນ Telegram
**ຕັດອອກແລ້ວ (ຜູ້ໃຊ້ຕັດສິນ 12 ທ.ວ.):** login / ແຍກສິດ — ໃຊ້ໃນວົງ LAN / ເດໂມ (ກົດຂໍ້ 11)

### 1.2 ຜູ້ໃຊ້ ແລະ ສະຖານະການ
| ຜູ້ໃຊ້ | ສະຖານະ | ອຸປະກອນ / ສະຖານະການ |
|---|---|---|
| **ຜູ້ຈັດການຝ່າຍຜະລິດ** | **ຜູ້ໃຊ້ຫຼັກ** (ຜູ້ໃຊ້ຢືນຢັນ 12 ທ.ວ. ວ່າ "ໜ້າຈະແມ່ນ") | ມືຖື 360–430 px, ຍ່າງລະຫວ່າງສາຍການຜະລິດ ແລະ ສາງ, ຢາກເຫັນພາບລວມໄວ: ວັດຖຸດິບຢູ່ໃສ ຊ່ອງໃດມີບັນຫາ; ອາດໃຊ້ມືດຽວ, ແສງໂຮງງານ, ເນັດຊ້າ/ຫຼຸດ |
| ພະນັກງານສາງ | ສົມມຸດຕາມເອກະສານທີມ (ບໍ່ມີ login → ທຸກຄົນໃຊ້ໜ້າຈໍດຽວກັນ) | ສະແກນ/ລົງທະບຽນກ່ອງໜ້າຊັ້ນວາງ ມືໜຶ່ງຖືກ່ອງ |
| ກຳມະການ (ວັນເດໂມ) | ສົມມຸດຕາມເອກະສານທີມ §7 | ພິມຄົ້ນຫາເອງ ແລ້ວເບິ່ງໄຟ |

ຜົນຕໍ່ການອອກແບບ: ໜ້າຫຼັກ = **ພາບລວມຊັ້ນວາງ + ສະຫຼຸບບັນຫາ** (ເໝາະກັບຜູ້ຈັດການ), ການສະແກນຢູ່ປຸ່ມກາງ bottom nav ກົດໄດ້ດ້ວຍນິ້ວໂປ້, ຕົວອັກສອນໃຫຍ່ contrast ສູງ, ບອກຊັດວ່າຂໍ້ມູນສົດ ຫຼື ເກົ່າ — ລາຍລະອຽດທີ່ຜູ້ຈັດການຕ້ອງການແທ້ຖາມໃນ Q3

---

## 2. Design system (ຈາກ UI/UX Pro Max)

> planner ບໍ່ມີ Bash ຈຶ່ງແລ່ນ `search.py` ບໍ່ໄດ້ — ອ່ານຖານຂໍ້ມູນ CSV ຂອງ skill ໂດຍກົງ: `products.csv` / `ui-reasoning.csv` / `colors.csv` ແຖວ 102 (Inventory & Stock Management), `colors.csv` ແຖວ 24 (Smart Home/IoT Dashboard — ສີມືດ) ແລະ 49 (Logistics), `ui-reasoning.csv` ແຖວໝວດ "Friendly/Playful" (9, 97, 103), `google-fonts.csv`, `ux-guidelines.csv`, `stacks/nextjs.csv` — ບ່ອນທີ່ຂຽນວ່າ "ເພີ່ມເອງ" ບໍ່ໄດ້ມາຈາກ skill

### 2.1 Style: **Flat Design + Minimalism & Swiss (ພື້ນ) + ຊັ້ນບຸກຄະລິກແບບເປັນມິດ (mascot)**
- **ພື້ນ (ສ່ວນຂໍ້ມູນ):** Flat + Swiss ຕາມໝວດ Inventory & Stock Management — ອ່ານງ່າຍ, ໂຫຼດໄວ, ສີສະຖານະເດັ່ນ; transition 150 ms, ບໍ່ມີເງົາ, ໃຊ້ເສັ້ນຂອບ
- **ຊັ້ນເປັນມິດ:** ຢືມຈາກໝວດ "Playful + Rounded + Friendly" ຂອງ skill (ແອັບການສຶກສາ/Flashcard): ມຸມໂຄ້ງໃຫຍ່ຂຶ້ນ, "soft press" ເວລາກົດ (ຫຍໍ້ລົງ 0.97 ໃນ 150–200 ms), ຂໍ້ຄວາມເປັນກັນເອງ, **ຮູບ mascot ໃນສະຖານະວ່າງ / ສຳເລັດ / ຜິດພາດ / ອອບລາຍ / ໂຫຼດ** ເທົ່ານັ້ນ
  - ບໍ່ເອົາ claymorphism ເຕັມຮູບແບບ (ເງົາຫຼາຍຊັ້ນ, spring bounce) ເພາະຂັດກັບ anti-pattern ຂອງໝວດ Inventory (ເງົາຊັບຊ້ອນ, ຕົກແຕ່ງຫຼາຍ) ແລະ ເຮັດໃຫ້ຊ້າເທິງມືຖື
  - ຂໍ້ສັງເກດ: skill ຈັດ "dark mode" ເປັນ anti-pattern ຂອງແອັບແນວ playful — ແຕ່ຜູ້ໃຊ້ເລືອກ dark ຈຶ່ງໃຫ້ຄວາມເປັນມິດມາຈາກ mascot + ຮູບຊົງ + ຂໍ້ຄວາມ ແທນສີສົດ
  - ກົດ mascot: ບໍ່ຢູ່ເທິງບັດຊ່ອງ/ລາຍການ (ຂໍ້ມູນຕ້ອງສະອາດ), ເປັນ SVG `aria-hidden="true"` ມີຂໍ້ຄວາມຂ້າງໆສະເໝີ, ບໍ່ກະພິບ/ເຄື່ອນໄຫວເມື່ອ `prefers-reduced-motion`, ຂະໜາດ ≤ 30 KB ຕໍ່ຮູບ
  - **ແນວຄິດທີ່ເລືອກ (12 ທ.ວ.): A "ກ່ອງນ້ອຍ"** — ກ່ອງຕົວນ້ອຍ ຕາເປັນໄຟ LED ທີ່ປ່ຽນສີຕາມສະຖານະ (ສະທ້ອນໄຟ LED ຂອງຊັ້ນວາງແທ້) ຜູ້ໃຊ້ຕອບວ່າ "ແບຣນ A" ອາດຢາກໃຫ້ mascot ເປັນເອກະລັກຂອງແບຣນແອັບນຳ
  - **ລາຍເສັ້ນ, ສັດສ່ວນ, ຊື່ຕົວລະຄອນ, ຜູ້ແຕ້ມ ຍັງບໍ່ກຳນົດ** (Q1) — ຫ້າມ worker ອອກແບບຕົວລະຄອນເອງ
  - **ສັນຍາຂອງ component `Mascot`** (ເຮັດໄດ້ເລີຍ ກ່ອນມີຮູບແທ້):
    - props: `eye: SlotStatus | "happy" | "neutral"` (ສີຕາ) ແລະ `size: "sm" | "md" | "lg"` (48 / 96 / 160 px)
    - **ສີຕາໃຊ້ token ສີສະຖານະດຽວກັບຫົວຂໍ້ 2.3** (ສີຂອບຂອງສະຖານະນັ້ນ ຕາມທີມປັດຈຸບັນ) ຜ່ານ CSS variable `--mascot-eye` — ຫ້າມ hex ໃນ SVG; `happy` = accent, `neutral` = muted-fg
    - ຕົວກ່ອງໃຊ້ token `--color-card` / `--color-border` / `--color-fg` ເພື່ອໃຫ້ເຂົ້າກັບທັງ 2 ທີມ
    - ຕອນນີ້ placeholder = ສີ່ຫຼ່ຽມມຸມໂຄ້ງ + ຕາ 2 ວົງ (ຮູບຊົງເລຂາຄະນິດ ບໍ່ແມ່ນການອອກແບບຕົວລະຄອນ); ຮູບແທ້ (F1) ຕ້ອງເປັນ SVG ທີ່ມີ element ຕາແຍກ ໃຊ້ `fill="var(--mascot-eye)"` ເພື່ອແທນທີ່ໄດ້ໂດຍບໍ່ແກ້ຜູ້ເອີ້ນໃຊ້
    - ຕາກະພິບຊ້າ (opacity) ໄດ້ສະເພາະ `wrong`/`missing` ແລະ ປິດເມື່ອ `prefers-reduced-motion`
    - ບ່ອນໃຊ້ ແລະ ສີຕາ: ທຸກຊ່ອງປົກກະຕິ → `happy`; ມີບັນຫາ → ສີຂອງບັນຫາຮ້າຍແຮງສຸດ; ລົງທະບຽນສຳເລັດ → `happy`; ບໍ່ພົບ/ວ່າງ → `neutral`; ອອບລາຍ → `offline`
- Icon: SVG ຊຸດດຽວ `lucide-react`, ຫ້າມ emoji

### 2.2 ທີມສີ: Dark (ຄ່າເລີ່ມຕົ້ນ) + Light
ທີມມືດເອົາຈາກ palette "Smart Home/IoT Dashboard" (Dark tech + status green), ທີມສະຫວ່າງເອົາຈາກ "Inventory & Stock Management" (Industrial slate + stock green) — ຊື່ token ດຽວກັນ ປ່ຽນຄ່າຕາມ `data-theme`

| Token | **Dark** (ເລີ່ມຕົ້ນ) | Light | ໃຊ້ກັບ |
|---|---|---|---|
| `--color-bg` | `#0F172A` | `#F8FAFC` | ພື້ນຫຼັງໜ້າ |
| `--color-fg` | `#F8FAFC` | `#0F172A` | ຕົວອັກສອນຫຼັກ |
| `--color-card` | `#1B2336` | `#FFFFFF` | ບັດ, sheet, bottom nav |
| `--color-muted` | `#272F42` | `#F2F3F4` | ພື້ນສ່ວນຮອງ |
| `--color-muted-fg` | `#94A3B8` | `#475569` | ຕົວອັກສອນຮອງ (ຫ້າມອ່ອນກວ່ານີ້) |
| `--color-border` | `#6B7A8F` | `#7D8A9C` | ເສັ້ນຂອບ (ປັບ 12 ທ.ວ. ຮອບ 2 ໃຫ້ ≥ 3:1 ເທິງ `--color-muted` ດ້ວຍ: dark 3.06, light 3.16; ເທິງ bg/card ສູງກວ່າເດີມ) — ປຸ່ມ secondary ແລະ ປຸ່ມ disabled ໃຊ້ຂອບນີ້ (2 px) |
| `--color-primary` | `#22C55E` | `#334155` | ປຸ່ມຫຼັກ (dark: ໃຊ້ສີ accent ຂອງ palette ເພາະ primary `#1E293B` ຂອງ palette ກົມກືນກັບພື້ນເກີນ — ປັບເອງ) |
| `--color-on-primary` | `#0F172A` | `#FFFFFF` | ຕົວອັກສອນເທິງປຸ່ມຫຼັກ |
| `--color-secondary` | `#334155` | `#475569` | (ຮອບ 4) ປຸ່ມຮອງປ່ຽນເປັນແບບຂອບ: ພື້ນ `--color-card` + ຂອບ `--color-border` 2 px + ຕົວອັກສອນ `--color-fg` ເພື່ອໃຫ້ຂອບ ≥ 3:1 ທັງເທິງພື້ນປຸ່ມ ແລະ ພື້ນຫຼັງ (dark: 3.59 / 4.09, light: 3.51 / 3.35; ຕົວອັກສອນ ≥ 14.9) — token ນີ້ບໍ່ຖືກໃຊ້ກັບປຸ່ມແລ້ວ ເກັບໄວ້ເພື່ອໃຊ້ພາຍຫຼັງ |
| `--color-on-secondary` | `#F8FAFC` | `#FFFFFF` | |
| `--color-accent` | `#22C55E` | `#059669` | ສຳເລັດ / ມີກ່ອງ |
| `--color-on-accent` | `#0F172A` | `#000000` | |
| `--color-destructive` | `#EF4444` | `#DC2626` | ຜິດພາດ/ອັນຕະລາຍ |
| `--color-on-destructive` | `#000000` | `#FFFFFF` | (ຕາມ skill: ເທິງ `#EF4444` ໃຊ້ສີດຳ) |
| `--color-info` | `#3B82F6` | `#2563EB` | ກຳລັງຊອກ/ລໍວາງ (ກົງກັບໄຟ LED ຟ້າ; ຈາກ palette Logistics) |
| `--color-ring` | `#FFFFFF` | `#334155` | focus ring 2 px + offset 2 px |

- ການສະຫຼັບທີມ: ປຸ່ມ "ມືດ / ສະຫວ່າງ" ໃນແຖບເທິງ (≥ 44 px, ມີຂໍ້ຄວາມ ຫຼື `aria-label`), ຈື່ໃນ `localStorage`, ຕັ້ງ `data-theme` ທີ່ `<html>` ດ້ວຍ script ນ້ອຍໃນ `<head>` **ກ່ອນ paint** (ບໍ່ໃຫ້ກະພິບຂາວ), ຄ່າເລີ່ມຕົ້ນ = dark ສະເໝີ (ບໍ່ຕາມລະບົບ — ຖ້າຢາກໃຫ້ຕາມລະບົບ ບອກໃນ Q1)
- Tailwind v4: token ໃນ `@theme`, ສະຫຼັບຄ່າດ້ວຍ selector `[data-theme="light"]`; ຫ້າມໃສ່ hex ກົງໃນ component
- `meta theme-color` ປ່ຽນຕາມທີມ (`#0F172A` / `#F8FAFC`)

### 2.3 ສະຖານະຊ່ອງ (ຄ່າຈິງຈາກ `MQTT_CONTRACT.md` — ການຈັບຄູ່ສີເພີ່ມເອງ ຕາມຫຼັກ traffic-light ຂອງ skill + ສີໄຟ LED ເອກະສານທີມ §3.3)
ທຸກສະຖານະ = **ພື້ນ + ຂອບສີເຂັ້ມ + icon + ຂໍ້ຄວາມ** — ຄ່າສີທຸກຄູ່ tester ຕ້ອງວັດ contrast ຈິງທັງ 2 ທີມ (ເປົ້າ ≥ 4.5:1 ຕົວອັກສອນ, ≥ 3:1 ຂອບ)

| # | `SlotStatus` | ຂໍ້ຄວາມ (ລາວ) | ເງື່ອນໄຂຈາກ snapshot | icon | Dark: ພື້ນ / ຂອບ / ຕົວອັກສອນ | Light: ພື້ນ / ຂອບ / ຕົວອັກສອນ |
|---|---|---|---|---|---|---|
| 1 | `offline` | ບໍ່ມີສັນຍານ | ບອດ offline (Sensorclouds) ຫຼື snapshot ເກົ່າ > 90 ວິ (ບອດສົ່ງຢ່າງໜ້ອຍທຸກ 30 ວິ) | `wifi-off` | `#272F42` / ເສັ້ນປະ `#94A3B8` / `#E2E8F0` | `#F2F3F4` / ເສັ້ນປະ `#64748B` / `#334155` |
| 2 | `starting` | ກຳລັງເລີ່ມລະບົບ | `state` = `STARTING` | `loader` | ຄື offline (ຂອບເສັ້ນທຶບ) | ຄື offline (ຂອບເສັ້ນທຶບ) |
| 3 | `sensor_unknown` | ເຊັນເຊີອ່ານບໍ່ໄດ້ | `sensor_valid` = false ຫຼື `occupied` = null | `circle-help` | `#451A03` / `#F59E0B` / `#FCD34D` | `#FFFBEB` / `#D97706` / `#92400E` |
| 4 | `wrong` | ຜິດຊ່ອງ | `state` = `WRONG` | `octagon-alert` | `#450A0A` / `#EF4444` / `#FCA5A5` | `#FEF2F2` / `#DC2626` / `#991B1B` |
| 5 | `missing` | ກ່ອງຫາຍ | `inventory` = `missing` | `triangle-alert` | `#451A03` / `#F59E0B` / `#FCD34D` | `#FFFBEB` / `#D97706` / `#92400E` |
| 6 | `finding` | ກຳລັງຊອກ | `state` = `FIND` | `search` | `#172554` / `#3B82F6` / `#93C5FD` | `#EFF6FF` / `#2563EB` / `#1E40AF` |
| 7 | `storing` | ລໍວາງກ່ອງ | `state` = `STORE` | `package-plus` | ຄື finding | ຄື finding |
| 8 | `await_pickup` | ລໍຢືນຢັນການເບີກ | `state` = `AWAIT_PICKUP_CONFIRMATION` ຫຼື `inventory` = `pickup_pending` ຫຼື `pickup_pending` = true | `package-open` | `#451A03` / `#F59E0B` / `#FCD34D` | `#FFFBEB` / `#D97706` / `#92400E` |
| 9 | `ok` | ຖືກຕ້ອງ | `state` = `OK` | `circle-check` | `#052E16` / `#22C55E` / `#86EFAC` | `#ECFDF5` / `#059669` / `#065F46` |
| 10 | `unavailable` | ໃຊ້ບໍ່ໄດ້ຊົ່ວຄາວ | `inventory` = `unavailable` | `ban` | ຄື offline (ຂອບເສັ້ນທຶບ) | ຄື offline (ຂອບເສັ້ນທຶບ) |
| 11 | `occupied` | ມີກ່ອງ | `state` = `IDLE` + `inventory` = `registered` | `package` | ຄື ok | ຄື ok |
| 12 | `empty` | ຫວ່າງ | `state` = `IDLE` + `inventory` = `empty` | `square-dashed` | `#1B2336` / `#606E82` / `#CBD5E1` | `#FFFFFF` / `#8592A3` / `#475569` |
| 13 | `simulation` | ບອດຢູ່ໂໝດຈຳລອງ | `inventory` = `simulation` ຫຼື `simulation` = true — ໃຊ້ເມື່ອບໍ່ມີແຖວ #1–12 ທີ່ສຳຄັນກວ່າກົງ (ເຊັ່ນ `state` = `OK` ຍັງເປັນ `ok`; `IDLE` + `inventory` = `simulation` → `simulation`) | `cpu` (ບໍ່ແມ່ນ `flask-conical` ທີ່ສະຫງວນໃຫ້ປ້າຍ "ຈຳລອງ" ຂອງເວັບ) | ຄື offline (ຂອບເສັ້ນທຶບ) | ຄື offline (ຂອບເສັ້ນທຶບ) |
| 14 | `unknown` | ບໍ່ຮູ້ສະຖານະ (+ ຄ່າດິບ) | ຄ່າ/ການປະສົມທີ່ບໍ່ກົງແຖວໃດ — ຫ້າມ throw | `circle-help` | ຄື offline | ຄື offline |
| 15 | `not_installed` | ຍັງບໍ່ໄດ້ຕິດຕັ້ງ | ສຳຮອງໄວ້ (ຕອນນີ້ບໍ່ໃຊ້ — ຊ່ອງ 2–6 ເປັນ mock ຕາມການຕັດສິນ 12 ທ.ວ.) | `minus` | ຄື empty (ຕົວອັກສອນ `#94A3B8`) | ຄື empty |

- **ລຳດັບ = ເລກ #** (ກວດຈາກເທິງລົງລຸ່ມ ແຖວທຳອິດທີ່ກົງຊະນະ)
- ປ້າຍ "ຈຳລອງ" ຂອງເວັບ (`source:"mock"`): ສະແດງ **ເທິງບັດທຸກຊ່ອງທີ່ເປັນ mock** (icon `flask-conical` + ຂໍ້ຄວາມ "ຈຳລອງ") ແລະ ບັດ mock ມີຂອບເສັ້ນປະເພີ່ມ ເພື່ອແຍກຈາກຊ່ອງ 1 ທີ່ເປັນຂໍ້ມູນຈິງ
- `simulation` (ແຖວ #13, ເພີ່ມຮອບ 3 ຕາມທີ່ຜູ້ໃຊ້ອະນຸມັດ): ບອດຈິງຢູ່ໂໝດຈຳລອງ — ຄົນລະອັນກັບ "ຂໍ້ມູນຈຳລອງ" ຂອງເວັບ; ເມື່ອ `simulation` = true ແຕ່ສະຖານະສຳຄັນກວ່າກົງ (ເຊັ່ນ ok / occupied / wrong) ສະຖານະນັ້ນຊະນະ ແຕ່ໃນ sheet ລາຍລະອຽດຍັງສະແດງປ້າຍ "ບອດຢູ່ໂໝດຈຳລອງ" ເພີ່ມ
- ປ້າຍເພີ່ມ (ບໍ່ແມ່ນສະຖານະ): `dropped_events` > 0 → ສະແດງໃນລາຍລະອຽດຊ່ອງ; `dropped_events` > 0 → ສະແດງໃນລາຍລະອຽດຊ່ອງ
- ໝາຍເຫດ: fw 0.7.1 **ບໍ່ມີ** state `LOST` / `RETURNED` (ເປັນຂອງ fw 0.4–0.5 ໃນ repo ນີ້) — ກ່ອງຫາຍຮູ້ຈາກ `inventory: "missing"`
- `wrong` ແລະ `missing` ໃຫ້ icon ກະພິບຊ້າໄດ້ ແຕ່ຕ້ອງປິດເມື່ອ `prefers-reduced-motion`

### 2.4 ຟອນ
- **Noto Sans Lao** (Google Fonts, variable wght 100–900, subsets `lao` + `latin`) ທັງຫົວຂໍ້ ແລະ ເນື້ອໃນ — ຖານຂໍ້ມູນ skill ບໍ່ມີ pairing ພາສາລາວ ຈຶ່ງໃຊ້ແບບ "ຟອນດຽວ ຫຼາຍນ້ຳໜັກ" ຄື pairing ຂອງພາສາອື່ນ (Thai Modern, Minimal Swiss)
- ທາງເລືອກໃຫ້ຜູ້ໃຊ້ເລືອກ (Q1): **Noto Sans Lao Looped** (ຕົວມີຫົວ ເບິ່ງອ່ອນໂຍນ/ເປັນມິດກວ່າ ເໝາະກັບບຸກຄະລິກ mascot) ຫຼື Phetsarath
- ລະຫັດກ່ອງ/ຕົວເລກ: `tabular-nums` + `ui-monospace` ຂອງລະບົບ (ບໍ່ໂຫຼດຟອນເພີ່ມ)
- ໂຫຼດຜ່ານ `next/font/google` ໃນ `app/layout.tsx` ຫ້າມ `<link>` ໄປ fonts.googleapis.com

| ລະດັບ | ຂະໜາດ / line-height / ນ້ຳໜັກ |
|---|---|
| ເນື້ອໃນ | 16 px / **1.7** / 400 (ພາສາລາວມີສະຫຼະ/ວັນນະຍຸດຊ້ອນ — ເພີ່ມເອງ) |
| ປ້າຍສະຖານະ / ປຸ່ມ | 16 px / 1.4 / 600 |
| ຫົວຂໍ້ໜ້າ | 22 px / 1.4 / 700 |
| ເລກຊ່ອງ | 28 px / 1.2 / 700 |
| ນ້ອຍສຸດ | 14 px |
| ທີມມືດ | ນ້ຳໜັກຕົວອັກສອນເນື້ອໃນບໍ່ຕ່ຳກວ່າ 400 (ຕົວບາງເທິງພື້ນມືດອ່ານຍາກ) |

### 2.5 ໄລຍະຫ່າງ ແລະ ຂະໜາດ
- ພື້ນຖານ 4 px: ໃຊ້ 8 / 12 / 16 / 24 / 32 px; ຂອບຂ້າງຈໍ 16 px
- ມຸມໂຄ້ງ (ເປັນມິດຂຶ້ນ): ບັດ **16 px**, ປຸ່ມ **14 px**, ປ້າຍສະຖານະ ແບບແຄບຊູນ (full)
- **Touch target**: ປຸ່ມຫຼັກ ≥ **48 px**, ທຸກສິ່ງທີ່ກົດໄດ້ ≥ **44 × 44 px**, ຫ່າງກັນ ≥ **8 px**; input ສູງ 48 px font 16 px (ກັນ iOS zoom)

### 2.6 Layout ມືຖື ແລະ ການນຳທາງດ້ວຍນິ້ວໂປ້
- ອອກແບບທີ່ **360 px ກ່ອນ** ແລ້ວກວດ 390 / 430 px; ຈໍໃຫຍ່ກວ່າ ເນື້ອໃນກວ້າງສູງສຸດ 480 px ຢູ່ກາງ
- ຫ້າມ scroll ແນວນອນ, ຫ້າມປິດ zoom
- **Bottom navigation 3 ລາຍການ**: `ຊັ້ນວາງ` · **`ສະແກນ`** (ກາງ ໃຫຍ່ກວ່າ) · `ກ່ອງ` — icon + ຂໍ້ຄວາມ, `aria-current="page"`
- ປຸ່ມການກະທຳຫຼັກຢູ່ເຄິ່ງລຸ່ມຈໍ; ແຖບເທິງ: ຊື່ໜ້າ + ຕົວບອກການເຊື່ອມຕໍ່ ("ສົດ" / "ຂໍ້ມູນເກົ່າ" / "ອອບລາຍ" / "ຈຳລອງ") + ປຸ່ມສະຫຼັບທີມ
- safe area: `viewport-fit=cover` + `env(safe-area-inset-bottom)`; ເນື້ອໃນບໍ່ຖືກ nav ບັງ
- ທຸກສະຖານະສຳຄັນມີ URL (ເຊັ່ນ `/register?code=BOX-01`) ປຸ່ມກັບຄືນເຮັດວຽກຖືກ

### 2.7 ເນັດຊ້າ / ຫຼຸດ
| ສະຖານະ | ສິ່ງທີ່ສະແດງ |
|---|---|
| ໂຫຼດຄັ້ງທຳອິດ | Skeleton ຂະໜາດເທົ່າບັດແທ້ (`loading.tsx`) |
| ໂຫຼດໃໝ່ເບື້ອງຫຼັງ | ບໍ່ກະພິບ ບໍ່ລ້າງຂໍ້ມູນເກົ່າ + "ອັບເດດລ່າສຸດ X ວິນາທີກ່ອນ" |
| ໂຫຼດຜິດພາດ | ຮັກສາຂໍ້ມູນລ່າສຸດ + banner "ຂໍ້ມູນອາດບໍ່ແມ່ນລ່າສຸດ" + "ລອງໃໝ່"; poll ຫ່າງອອກ 10 → 20 → 40 → 60 ວິ |
| ມືຖືອອບລາຍ | banner "ບໍ່ມີອິນເຕີເນັດ" + mascot ນ້ອຍ, ຂໍ້ມູນຊ່ອງລ່າສຸດຈາກ `localStorage` ພ້ອມເວລາ, ປິດປຸ່ມບັນທຶກ ພ້ອມເຫດຜົນ |
| ແທັບຖືກເຊື່ອງ | ຢຸດ poll |
| ຂໍ້ມູນຈຳລອງ | ແຖບເທິງ: "ຈຳລອງ X/6 ຊ່ອງ" + ເຫດຜົນ (ເຊັ່ນ "ຍັງບໍ່ໄດ້ຕັ້ງຄ່າ Sensorclouds"); ປ້າຍ "ຈຳລອງ" ເທິງບັດແຕ່ລະຊ່ອງ |

- ຟອມ: ປຸ່ມ "ກຳລັງບັນທຶກ..." + `aria-busy` ກົດຊ້ຳບໍ່ໄດ້; timeout 10 ວິ; ຂໍ້ມູນທີ່ພິມບໍ່ຫາຍ
- ບໍ່ມີ offline queue ໃນສະບັບນີ້ (Q10)
- Scanner (`@zxing/browser`) ແລະ ຮູບ mascot ໂຫຼດແບບ lazy ສະເພາະບ່ອນທີ່ໃຊ້

---

## 3. Tech stack (ອະນຸມັດແລ້ວ 12 ທ.ວ.)

| ສ່ວນ | ເລືອກ | ເຫດຜົນ |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** — `create-next-app@latest` ແລ້ວຈົດລຸ້ນໃນ README | ຜູ້ໃຊ້ເຄີຍຮຽນ React; Route Handler ເຊື່ອງ key ໄວ້ server; ເປັນ proxy ໄປ backend ອື່ນໄດ້ພາຍຫຼັງ |
| ສະໄຕລ໌ | **Tailwind CSS v4** (token ໃນ `@theme`, 2 ທີມ) | mobile-first, ບັງຄັບໃຊ້ token |
| Icon | `lucide-react` | SVG |
| ສະແກນ | `@zxing/browser` | ອ່ານໄດ້ 1D + QR, iPhone/Android (§11.2) |
| ກວດຂໍ້ມູນ | `zod` | ກວດ body API + snapshot ຈາກ Sensorclouds (backend ຂອງໝູ່ກໍໃຊ້ zod) |
| ເກັບຂໍ້ມູນກ່ອງ | `BoxRepository` interface + adapter `json` (ຕອນນີ້) | ສະຫຼັບໄດ້ — ຫົວຂໍ້ 5.4 |
| ທົດສອບ | `vitest` | logic + contract test ຂອງ adapter |
| PWA | `app/manifest.ts`; service worker ລໍ Q10 | |
| HTTPS ໃນ LAN | `next dev --experimental-https` + `allowedDevOrigins` | ກ້ອງມືຖືຕ້ອງການ HTTPS |

ຫຼັກ Next.js ຈາກ stack guideline ຂອງ skill: Server Component ເປັນຄ່າເລີ່ມຕົ້ນ, `"use client"` ສະເພາະ leaf ທີ່ມີ interaction, `loading.tsx` + `error.tsx` ທຸກ route ຫຼັກ, `next/font`, Route Handlers ໃນ `app/api/`, ກວດ env ຕອນເລີ່ມ, ຄ່າລັບໃນ `.env.local`

---

## 4. ໜ້າຈໍ ແລະ flow

### 4.1 ລາຍການໜ້າ
| URL | ຊື່ (ລາວ) | ເຮັດຫຍັງ | ຂໍ້ມູນທີ່ສະແດງ | ປຸ່ມ / ການກະທຳ |
|---|---|---|---|---|
| `/` | ຊັ້ນວາງ | ພາບລວມສົດ (ໜ້າຫຼັກຂອງຜູ້ຈັດການ) | ແຖບສະຫຼຸບ: ມີກ່ອງ / ຫວ່າງ / **ມີບັນຫາ** (wrong + missing + sensor_unknown + offline) — ຖ້າບັນຫາ = 0 ສະແດງ mascot ນ້ອຍ + "ທຸກຊ່ອງປົກກະຕິ"; ຕາຕະລາງ 2 × 3 (ເທິງ 4–5–6, ລຸ່ມ 1–2–3) — ຊ່ອງ 1 ຈິງ (ຖ້າມີ) ຊ່ອງ 2–6 ຈຳລອງ ມີປ້າຍ "ຈຳລອງ" ທຸກບັດ; ບັດ: ເລກຊ່ອງ, ປ້າຍສະຖານະ, ຊື່ເຄື່ອງ (ຈັບຄູ່ `box_id`) ຫຼື "ກ່ອງບໍ່ໄດ້ລົງທະບຽນ (BOX-xx)", ເວລາອັບເດດ | ກົດບັດ → sheet ລາຍລະອຽດ (state/inventory ດິບ, distance_cm, sensor_valid, box_id, operation_id, firmware, dropped_events, ລິ້ງໄປກ່ອງ); "ລອງໃໝ່" |
| `/scan` | ສະແກນ | ສະແກນ → ຊອກກ່ອງ | ພາບກ້ອງ + ກອບເລັງ, ຊ່ອງພິມ **ສະແດງຕະຫຼອດ** (ປືນຍິງ + Enter); ຜົນ: (ກ) ລົງທະບຽນແລ້ວ → "ຢູ່ຊ່ອງ X" + ຊື່ + ສະຖານະ ຫຼື "ລົງທະບຽນແລ້ວ ແຕ່ບໍ່ພົບໃນຊັ້ນວາງ" (ຂ) ຍັງບໍ່ລົງທະບຽນ (ຄ) ລະຫັດໃຊ້ເປັນ box_id ບໍ່ໄດ້ | ເປີດ/ປິດ/ສະຫຼັບກ້ອງ, "ລົງທະບຽນກ່ອງນີ້" → `/register?code=...`, "ສະແກນຕໍ່" |
| `/register` | ລົງທະບຽນກ່ອງ | ເພີ່ມກ່ອງ | ລະຫັດກ່ອງ (ຈາກ `?code=` ໄດ້ + ປຸ່ມສະແກນ), ຊື່/ປະເພດເຄື່ອງ; (ຈຳນວນ/ຂະໜາດ ລໍ Q4) | "ບັນທຶກ" (ລຸ່ມຈໍ); 409 → ລິ້ງໄປກ່ອງເດີມ; ສຳເລັດ → ບັດຢືນຢັນ + mascot ດີໃຈ + "ສະແກນກ່ອງຕໍ່ໄປ" |
| `/boxes` | ກ່ອງ | ລາຍການກ່ອງ | ຄົ້ນຫາ (ລະຫັດ/ຊື່ລາວ); ລາຍການ: ຊື່, ລະຫັດ, ຊ່ອງ (ຖ້າຮູ້), ວັນທີ; ວ່າງ → mascot + "ຍັງບໍ່ມີກ່ອງ" + ປຸ່ມລົງທະບຽນ | ກົດ → `/boxes/[code]`; "+ ລົງທະບຽນ" (≥ 56 px ມີຂໍ້ຄວາມ) |
| `/boxes/[code]` | ລາຍລະອຽດກ່ອງ | ເບິ່ງກ່ອງດຽວ | ຊື່, ລະຫັດ, ວັນທີ, ຊ່ອງ + ສະຖານະ; 404 → mascot + "ບໍ່ພົບກ່ອງ" | (ແກ້ໄຂ/ລຶບ ລໍ Q11) |
| `/dev-ui` | (ສະເພາະ dev) | ໃຫ້ tester ກວດ component ທຸກ variant **ທັງ 2 ທີມ** | | production = 404 |

### 4.2 Flow ຫຼັກ
1. **ຜູ້ຈັດການກວດ:** ເປີດແອັບ → `/` → ເຫັນ "ມີບັນຫາ 1" + ບັດແດງ "ຜິດຊ່ອງ" → ກົດ → ລາຍລະອຽດ
2. **ຊອກກ່ອງ:** "ສະແກນ" → ສະແກນ/ພິມ → "ຢູ່ຊ່ອງ 1" (+ ຂໍ້ຄວາມ "ການສັ່ງໄຟຈາກເວັບຍັງບໍ່ພ້ອມ" ຈົນກວ່າ Q7)
3. **ລົງທະບຽນ:** ສະແກນ → "ຍັງບໍ່ລົງທະບຽນ" → ຟອມມີລະຫັດແລ້ວ → ພິມຊື່ → ບັນທຶກ → "ສະແກນກ່ອງຕໍ່ໄປ" (ເປົ້າ ≤ 15 ວິ/ກ່ອງ)
   - ຂໍ້ຈຳກັດຂອງ firmware: ບອດຮູ້ `box_id` ສະເພາະເມື່ອໄດ້ຮັບຄຳສັ່ງ `store` ທີ່ມີ `box_id` (ຕອນນີ້ສົ່ງດ້ວຍມືຈາກ Sensorclouds dashboard) — ການລົງທະບຽນໃນເວັບຢ່າງດຽວ **ບໍ່**ເຮັດໃຫ້ບອດຮູ້ຈັກກ່ອງ; ໜ້າສະແກນຕ້ອງບອກ "ບໍ່ພົບໃນຊັ້ນວາງ" ຢ່າງຊື່ສັດ

---

## 5. ຂໍ້ມູນ ແລະ API

### 5.1 ແຫຼ່ງຂໍ້ມູນ
| ຂໍ້ມູນ | ແຫຼ່ງ (ຕອນນີ້) | ໝາຍເຫດ |
|---|---|---|
| ກ່ອງທີ່ລົງທະບຽນ | `BoxRepository` → adapter `json` (`web/data/boxes.json`, gitignore) | ສະຫຼັບໄດ້ ຫົວຂໍ້ 5.4 |
| ສະຖານະຊ່ອງ | `SlotSource` ແບບປະສົມ: **ຊ່ອງ 1** = `sensorclouds` (ຖ້າ `SLOT_SOURCE=auto` ແລະ ຕັ້ງຄ່າຄົບ) ບໍ່ດັ່ງນັ້ນ `mock`; **ຊ່ອງ 2–6** = `mock` ສະເໝີ | ຫົວຂໍ້ 5.4; ຕອນນີ້ບໍ່ມີ key → ທຸກຊ່ອງ mock |
| online/offline | Sensorclouds `GET /api/v1/devices` (ຕ້ອງກວດ field ກັບ API ແທ້) ຫຼື ອາຍຸ snapshot > 90 ວິ | |
| ການແຈ້ງເຕືອນ | Sensorclouds `GET /api/v1/alarms` | ຍັງບໍ່ເຮັດ (Q9) |

**ເລື່ອງສຳຄັນຂອງ Sensorclouds (ພົບໃນ repo ໝູ່):** topic `data` ອັນດຽວສົ່ງທັງ `kind:"slot"` (snapshot), `kind:"event"` (placed/removed/pickup_confirmed ...) ແລະ `kind:"diagnostic"` (fw 0.7.2) → `/telemetry/.../latest` ອາດໄດ້ event ຫຼື diagnostic ແທນ snapshot
- adapter ຕ້ອງ: ຖ້າ latest ບໍ່ແມ່ນ `kind:"slot"` → ລອງ `/history` (ຊ່ວງ `-1h`) ແລ້ວເລືອກ record `kind:"slot"` ລ່າສຸດ; ຖ້າເຮັດບໍ່ໄດ້ → mock + reason
- ວິທີສົ່ງຄືນ JSON ຂອງ `/latest` ແລະ `/history` (ຂຶ້ນກັບ decoder CUSTOM JSON) **ຍັງບໍ່ໄດ້ກວດກັບ API ແທ້** — ຜູ້ໃຊ້ຢືນຢັນ 12 ທ.ວ. ວ່າ **ຍັງບໍ່ມີ API key** → ວຽກ W1
- Sensorclouds ໃສ່ເວລາຕອນຮັບ (ບໍ່ແມ່ນເວລາຂອງບອດ) → ໃຊ້ເວລານັ້ນເປັນ `updatedAt`

### 5.2 ຕົວແປ env (`web/.env.local` — ຫ້າມ commit; `web/.env.example` ມີສະເພາະຊື່)
```
BOX_STORAGE=json               # json (ຕອນນີ້) | supabase | sbf-backend (ອະນາຄົດ)
BOX_JSON_FILE=./data/boxes.json
SLOT_SOURCE=mock               # ຄ່າເລີ່ມຕົ້ນ mock (ທຸກຊ່ອງຈຳລອງ — ຍັງບໍ່ມີ key) | auto = ຊ່ອງ 1 ໃຊ້ sensorclouds ຖ້າຕັ້ງຄ່າຄົບ (ຊ່ອງ 2–6 mock ສະເໝີ)
SENSORCLOUDS_BASE_URL=         # https://<host>/api/v1
SENSORCLOUDS_API_KEY=          # ຄ່າລັບ — server ເທົ່ານັ້ນ
SENSORCLOUDS_SLOT1_DEVICE_ID=
```

### 5.3 ຮູບແບບຂໍ້ມູນ (`lib/types.ts`)
snapshot ກວດກັບ `friend-repo/firmware/MQTT_CONTRACT.md` ແລ້ວ (ຕົວຢ່າງແຖວ 33 ແລະ 58, ລາຍການຄ່າແຖວ 36–37):
```ts
// snapshot ຂອງຊ່ອງ ຈາກ fw 0.7.1 (MQTT_CONTRACT.md)
type SlotSnapshot = {
  kind: "slot";
  slot: number;                         // fw 0.7.1 ຮັບສະເພາະ 1
  occupied: boolean | null;             // null = ບໍ່ມີຫຼັກຖານທີ່ເຊື່ອໄດ້
  distance_cm: number | null;
  sensor_valid: boolean;                // ແຍກ "ບໍ່ຮູ້" ອອກຈາກ "ຫວ່າງ"
  state: "STARTING" | "IDLE" | "STORE" | "FIND" | "AWAIT_PICKUP_CONFIRMATION" | "OK" | "WRONG";
  inventory: "empty" | "registered" | "missing" | "pickup_pending" | "unavailable" | "simulation";
  box_id?: string;                      // ມີສະເພາະເມື່ອຮູ້ ID
  operation_id?: string;
  pickup_pending: boolean;
  available: boolean;                   // true = ເລີ່ມ STORE ໄດ້
  simulation: boolean;
  firmware: string;                     // ເຊັ່ນ "0.7.1-find-lifecycle"
  dropped_events: number;
};
// ກວດດ້ວຍ zod ແບບ passthrough: field ໃໝ່ທີ່ບໍ່ຮູ້ຈັກ ເກັບໄວ້ໃນ raw, ຄ່າ enum ທີ່ບໍ່ຮູ້ຈັກ → status "unknown" (ບໍ່ throw)

type SlotView = {
  slot: number;
  status: SlotStatus;                   // ຕາຕະລາງ 2.3
  snapshot: SlotSnapshot | null;
  raw: unknown;
  box: Box | null;                      // ຈັບຄູ່ snapshot.box_id ກັບ BoxRepository
  source: "sensorclouds" | "mock" | "not_installed";
  reason?: string;                      // ເຫດຜົນ (ລາວ)
  updatedAt: string | null;             // ISO 8601
};

type Box = {
  code: string;        // = box_id, ^[A-Za-z0-9_.:-]{1,64}$
  name: string;        // 1–100 ຕົວອັກສອນ (trim) ພາສາລາວໄດ້
  createdAt: string;   // ISO 8601
  // quantity?, size? — ລໍ Q4 (backend ຂອງໝູ່ໃຊ້ units, sizeClass, dimensions mm)
};
```
fixture ສຳລັບທົດສອບ (ຄັດລອກຈາກ contract ໄປ `web/tests/fixtures/`): `snapshot-idle-registered.json` (ແຖວ 33), `snapshot-await-pickup.json` (ແຖວ 58), `event-removed.json` + `event-pickup-confirmed.json` (ແຖວ 62–63, ໃຊ້ທົດສອບວ່າ event ບໍ່ຖືກຕີເປັນ snapshot) + ສ້າງເພີ່ມ: WRONG, FIND, STORE, missing, sensor_valid=false, STARTING, ຄ່າ enum ແປກ

### 5.4 ຊັ້ນເກັບຂໍ້ມູນທີ່ສະຫຼັບໄດ້
```
lib/storage/
├─ types.ts          # interface BoxRepository
├─ index.ts          # getBoxRepository(): ເລືອກ adapter ຈາກ BOX_STORAGE (server-only)
├─ json.ts           # adapter JSON (ເຮັດຕອນນີ້)
├─ supabase.ts       # ອະນາຄົດ
└─ sbf-backend.ts    # ອະນາຄົດ: proxy ໄປ backend ຂອງໝູ່ (ເບິ່ງ 5.5)
lib/slots/
├─ types.ts          # interface SlotSource
├─ index.ts          # ເລືອກຈາກ SLOT_SOURCE
├─ sensorclouds.ts   # ຕອນນີ້
└─ mock.ts           # ຕອນນີ້
```
```ts
// ສັນຍາດຽວທີ່ໜ້າເວັບ/API ຮູ້ຈັກ — adapter ທຸກອັນຕ້ອງເຮັດຕາມ
interface BoxRepository {
  list(query?: string): Promise<Box[]>;                 // ລຽງໃໝ່ສຸດກ່ອນ, ຄົ້ນລະຫັດ/ຊື່
  get(code: string): Promise<Box | null>;                // ບໍ່ສົນຕົວພິມໃຫຍ່-ນ້ອຍ (ຕົງຕົວພິມກ່ອນ) ຄືນກ່ອງທີ່ມີລະຫັດຕາມທີ່ລົງທະບຽນ
  create(input: { code: string; name: string }): Promise<    // ຊ້ຳແບບບໍ່ສົນຕົວພິມ → duplicate
    { ok: true; box: Box } | { ok: false; reason: "duplicate"; existing: Box }>;
}
interface SlotSource {
  readSlots(): Promise<{ slots: SlotView[]; stale: boolean }>;
}
```
**ການປະສົມຊ່ອງ (`lib/slots/index.ts`):** ສ້າງ 6 ຊ່ອງສະເໝີ — ຊ່ອງ 1 ມາຈາກ `sensorclouds` ເມື່ອ `SLOT_SOURCE=auto` + env ຄົບ + ອ່ານໄດ້ ບໍ່ດັ່ງນັ້ນ mock (ພ້ອມ reason); ຊ່ອງ 2–6 ມາຈາກ `mock` ສະເໝີ (reason: "ຊ່ອງນີ້ຍັງບໍ່ມີຮາດແວ — ຂໍ້ມູນຈຳລອງ"); ທຸກ `SlotView` ມີ `source` ຂອງຕົນເອງ
**mock:** ໃຊ້ fixture ຈາກ contract (ຫົວຂໍ້ 5.3) ຈັດໃຫ້ 6 ຊ່ອງມີສະຖານະຫຼາກຫຼາຍສຳລັບເດໂມ (ເຊັ່ນ ມີກ່ອງ, ຫວ່າງ, ກຳລັງຊອກ, ລໍຢືນຢັນການເບີກ) ໃຊ້ `box_id` ຕົວຢ່າງ `BOX-01`… ແລະ ຄ່າຄົງທີ່ (ບໍ່ສຸ່ມ) ເພື່ອໃຫ້ tester ກວດໄດ້ — ຖ້າຢາກໃຫ້ mock ປ່ຽນສະຖານະເອງຕາມເວລາ ເປັນວຽກພາຍຫຼັງ
**ວິທີສະຫຼັບ:**
1. ຂຽນ adapter ໃໝ່ (ເຊັ່ນ `supabase.ts`) ທີ່ implement `BoxRepository`
2. ເພີ່ມ `case` ໃນ `lib/storage/index.ts`
3. ແລ່ນ contract test ຊຸດດຽວກັນ `tests/storage.contract.ts` ກັບ adapter ໃໝ່ (adapter ທີ່ຕ້ອງການ env ຂ້າມ test ຖ້າບໍ່ໄດ້ຕັ້ງ env)
4. ປ່ຽນ `BOX_STORAGE=...` ໃນ `.env.local` ແລ້ວ restart — **ບໍ່ຕ້ອງແກ້ໜ້າເວັບ ຫຼື Route Handler**
5. ຍ້າຍຂໍ້ມູນເກົ່າ: script `scripts/export-boxes.ts` ອ່ານຈາກ adapter ໜຶ່ງ ຂຽນໄປອີກ adapter (ເຮັດເມື່ອມີ adapter ທີ 2)
- ກົດ: `BOX_STORAGE` / `SLOT_SOURCE` ທີ່ບໍ່ຮູ້ຈັກ → error ຕອນເລີ່ມ (ບໍ່ເງົາໆ fallback) — ຮອບ 3: `next start` (production) ພິມຂໍ້ຄວາມລາວແລ້ວ **ປິດ process (exit 1)**; `next dev` ພິມຂໍ້ຄວາມລາວແລ້ວ **ບໍ່ throw** (ຮອບ 4: ຖ້າ throw ໃນ `register()` Next 16 ຈະປິດ dev server ເອງ) — server ຍັງເປີດ ແລະ request ທີ່ອ່ານ env ຈະຕອບ error (API 500) ຈົນກວ່າຈະແກ້ `.env.local`; `json` + ກວດພົບ serverless (`VERCEL=1`) → error ບອກວ່າ JSON ໃຊ້ບໍ່ໄດ້ເທິງຄລາວ
- ການແລ່ນ: **ເຄື່ອງແລັບທັອບ / LAN / hotspot** = `json` ພໍ; **ຄລາວ** = ຕ້ອງມີ adapter `supabase` (ຫຼື ຖານຂໍ້ມູນອື່ນ) ກ່ອນ deploy

### 5.5 ສິ່ງທີ່ພົບໃນ repo ໝູ່ (`pengsuelee99/Smart-Box-Finder` commit e265211) ແລະ ການຕັດສິນໃຈ
| ສ່ວນ | ສິ່ງທີ່ພົບ | ຜົນຕໍ່ frontend |
|---|---|---|
| `firmware/MQTT_CONTRACT.md` | ຄ່າ state/inventory/field ຄົບ (ຫົວຂໍ້ 5.3); ຄຳສັ່ງ `store` `find` `resolve_missing` ຜ່ານ topic `cmd` ພ້ອມ `box_id`, `operation_id`; `slot` ຕ້ອງເປັນ 1; `resolve_missing` ຕ້ອງການຜູ້ອະນຸມັດທີ່ເປັນ admin | ໃຊ້ແທນ T0 ແລ້ວ; ປຸ່ມສັ່ງບອດຍັງບໍ່ເຮັດ (Q7) |
| `backend/` (Node 24 + Express + TypeScript + zod) | Endpoint: `GET /health/live`, `/health/ready`, `/v1/auth/me`, `/v1/warehouses`, `/v1/warehouses/:wid` ແລະ ລຸ່ມ `:wid`: `racks`, `racks/:id`, `racks/:id/slots`, `slots/:id`, `products`, `products/:id`, `boxes` (`?state=REGISTERED\|STORED\|PICKUP_PENDING\|DISPATCHED\|MISSING\|MISSING_CLEARED`), `boxes/:id`, `inventory`, `dashboard/capacity`, `dashboard/stock`; `POST boxes/register` (header `Idempotency-Key`, body: `productId` ຫຼື `sku`, `qr`, `units`, `sizeClass`, `dimensions{widthMm,depthMm,heightMm}`); `POST boxes/lookup` (`{qr}`) — ID ທຸກອັນເປັນ UUID, ແບ່ງໜ້າດ້ວຍ `limit`/`cursor` | ອອກແບບດີ ແຕ່**ຍັງໃຊ້ແທນ JSON/Sensorclouds ບໍ່ໄດ້** ເຫດຜົນລຸ່ມນີ້ |
| ຂໍ້ຈຳກັດ backend | (1) ທຸກ `/v1/*` ຕ້ອງມີ Keycloak OIDC Bearer token + principal ໃນ PostgreSQL; (2) ຟັງສະເພາະ loopback 127.0.0.1, **ບໍ່ມີ CORS** → browser ເອີ້ນກົງບໍ່ໄດ້ ຕ້ອງຜ່ານ server Next.js ເຄື່ອງດຽວກັນ; (3) `POST boxes/register` ຮັບສະເພາະ `qr` ທີ່ຂຶ້ນຕົ້ນ `SIM:` = **ໂໝດຈຳລອງເທົ່ານັ້ນ**; (4) `SBF_PHYSICAL_DELIVERY` ຮັບແຕ່ `false` ແລະ ຍັງບໍ່ມີ adapter Sensorclouds ("Proposed" ໃນ `docs/07_SYSTEM_ARCHITECTURE.md`); (5) ຕ້ອງການ Ubuntu + Docker PostgreSQL 16 + Keycloak + Node 24.23.0 pinned (ຂັ້ນຕອນ Ventoy) — ບໍ່ກົງກັບເຄື່ອງ Windows ຂອງຜູ້ໃຊ້ | ສະບັບນີ້**ບໍ່ເອີ້ນ backend ຂອງໝູ່**; ກຽມ adapter `sbf-backend` ໄວ້ເປັນທາງເລືອກອະນາຄົດ (ວຽກ F3) ເມື່ອ backend ຮັບກ່ອງແທ້ ແລະ ມີທາງ login |
| `simulator/` | `main.py`, `Dockerfile`, `requirements.txt` **ເປັນໄຟລ໌ເປົ່າ (0 byte)** | **ໃຊ້ແທນຂໍ້ມູນຈຳລອງບໍ່ໄດ້** → ເຮັດ `lib/slots/mock.ts` ເອງ ໂດຍໃຊ້ fixture ຈາກ contract |
| `docs/07_SYSTEM_ARCHITECTURE.md` | ແຜນໃນອະນາຄົດ: React dashboard ↔ Express API ↔ PostgreSQL; ຊ່ອງ 2–6 ຈຳລອງຜ່ານ MQTT ໃນເຄື່ອງ, ຊ່ອງ 1 ແທ້ຜ່ານ Sensorclouds; ຫ້າມສົ່ງຄຳສັ່ງຈຳລອງໄປບອດແທ້ | ສອດຄ່ອງກັບແຜນນີ້: ແຍກ `source` ແລະ ປ້າຍຈຳລອງໃຫ້ຊັດ |

### 5.6 API ຂອງເວັບເອງ (Route Handlers ໃນ `web/app/api/`)
| Method + URL | ຮັບ | ຕອບ |
|---|---|---|
| `GET /api/boxes?q=` | `q` (ບໍ່ບັງຄັບ) | 200 `{ boxes: Box[] }` |
| `POST /api/boxes` | `{ code, name }` (ຕ້ອງ `Content-Type: application/json`) | 201 `{ box }` / 400 `{ error, field }` (ຊື່ທີ່ບໍ່ມີຕົວອັກສອນເຫັນໄດ້ເຊັ່ນ zero-width ລ້ວນ → 400 `field:"name"`) / 409 `{ error, box }` / 415 `{ error }` (Content-Type ບໍ່ແມ່ນ JSON) |
| `GET /api/boxes/[code]` | — | 200 `{ box, slot: number \| null, slotStatus, slotSource, slotReadable: boolean }` (ຮອບ 4: ຈັບຄູ່ `box_id` ກັບ snapshot ຈາກ SlotSource; ບໍ່ພົບໃນຊັ້ນວາງ → `slot`/`slotStatus`/`slotSource` ເປັນ null; `slotSource:"mock"` = ຈຳລອງ; **ຮອບ 5:** `slotReadable:false` = ອ່ານສະຖານະຊັ້ນວາງບໍ່ໄດ້ (ບໍ່ຮູ້ວ່າກ່ອງຢູ່ໃສ) ຕ່າງຈາກ `true` + `slot:null` = ອ່ານໄດ້ ແຕ່ກ່ອງບໍ່ຢູ່ຊັ້ນ; ລະຫັດຄົ້ນບໍ່ສົນຕົວພິມ ແຕ່ `box.code` ຕາມທີ່ລົງທະບຽນ) / 400 / 404 |
| `GET /api/slots` | — | 200 `{ slots: SlotView[], fetchedAt, stale }` — **200 ສະເໝີ** ເຖິງ Sensorclouds ພັງ |

`error` ເປັນພາສາລາວ; ຫ້າມສົ່ງ API key ຫຼື URL ທີ່ມີ key ກັບໄປ client

---

## 6. ໂຄງໄຟລ໌ `web/`
```
web/
├─ package.json  next.config.ts  tsconfig.json  eslint.config.mjs  postcss.config.mjs  vitest.config.ts
├─ .env.example  .gitignore (.env*.local, data/, .next/, node_modules/, certificates/)
├─ README.md               # ພາສາລາວ: ແລ່ນ, ແລ່ນເທິງມືຖື, env, ວິທີສະຫຼັບ storage
├─ app/
│  ├─ layout.tsx           # Noto Sans Lao, lang="lo", viewport, theme script ກ່ອນ paint, BottomNav
│  ├─ globals.css          # Tailwind + token 2 ທີມ
│  ├─ manifest.ts  loading.tsx  error.tsx  not-found.tsx   # + proxy.ts ທີ່ຮາກ web/ (ກັນ URL ພັງ)
│  ├─ page.tsx             # ຊັ້ນວາງ
│  ├─ scan/page.tsx  register/page.tsx
│  ├─ boxes/page.tsx  boxes/[code]/page.tsx
│  ├─ dev-ui/page.tsx
│  └─ api/boxes/route.ts  api/boxes/[code]/route.ts  api/slots/route.ts
├─ components/
│  ├─ ui/Button.tsx  StatusBadge.tsx  TextField.tsx  Banner.tsx  Skeleton.tsx  Sheet.tsx  ThemeToggle.tsx
│  ├─ Mascot.tsx           # "ກ່ອງນ້ອຍ" — placeholder ເລຂາຄະນິດ, ສີຕາຈາກ token ສະຖານະ (ຫົວຂໍ້ 2.1)
│  ├─ EmptyState.tsx       # mascot + ຂໍ້ຄວາມ + ປຸ່ມ
│  ├─ BottomNav.tsx  TopBar.tsx  ConnectionStatus.tsx
│  ├─ RackGrid.tsx  RackSummary.tsx  SlotCard.tsx  SlotDetailSheet.tsx
│  ├─ Scanner.tsx  ScanResult.tsx  BoxForm.tsx  BoxList.tsx
├─ lib/
│  ├─ types.ts  text.ts  boxId.ts  slotStatus.ts  env.ts
│  ├─ storage/ (5.4)  slots/ (5.4)
│  └─ hooks/usePolling.ts  useOnline.ts  useTheme.ts
├─ tests/ (fixtures/, boxId, slotStatus, storage.contract, api)
├─ data/boxes.json         # gitignore
└─ public/icons/  public/mascot/   # ລໍ Q1
```

---

## 7. ລາຍການວຽກ (ເຮັດຕາມລຳດັບ ເທື່ອລະ 2–3 ວຽກ ແລ້ວສົ່ງ tester)

> ທຸກວຽກ: `npm run build`, `npm run lint`, `npm test` ຜ່ານ; ບໍ່ມີ `SENSORCLOUDS_API_KEY` ໃນໂຄດ client; ຂໍ້ຄວາມໜ້າເວັບມາຈາກ `lib/text.ts`; UI ກວດທັງ dark ແລະ light
> tester ໝາຍ "ກວດບໍ່ໄດ້" ສຳລັບກ້ອງມືຖືແທ້ ແລະ Sensorclouds ແທ້ — ຫ້າມຂຽນວ່າຜ່ານ

**T0 — ກວດ contract fw 0.7.1** ✅ ສຳເລັດ (planner, 12 ທ.ວ.) — ຜົນຢູ່ຫົວຂໍ້ 2.3, 5.3, 5.5

**T1 — ສ້າງໂຄງການ `web/`** ✅ ເຮັດແລ້ວ (worker, 12 ທ.ວ.) — ລໍ tester
Next.js + TypeScript + Tailwind v4 + ESLint + vitest + zod, `.gitignore`, `.env.example`, README ພາສາລາວ
- ເສັດເມື່ອ: build/lint/test ຜ່ານ; `git check-ignore web/.env.local web/data/boxes.json` ພິມອອກທັງ 2; `.env.example` ມີ 6 ຊື່ໃນຫົວຂໍ້ 5.2 ໂດຍ `SENSORCLOUDS_*` ບໍ່ມີຄ່າ ແລະ `SLOT_SOURCE=mock`; README ບອກລຸ້ນ Next.js ແລະ ມີຄຳເຕືອນ "ບໍ່ມີ login — ໃຊ້ໃນວົງ LAN ເທົ່ານັ້ນ"

**T2 — Token 2 ທີມ + ຟອນ + layout** ✅ ເຮັດແລ້ວ (worker, 12 ທ.ວ.) — ລໍ tester
token ຫົວຂໍ້ 2.2–2.5, Noto Sans Lao (`next/font/google`, subsets lao+latin), `<html lang="lo" data-theme="dark">`, script ຕັ້ງທີມກ່ອນ paint, viewport `width=device-width, initial-scale=1, viewport-fit=cover`, theme-color ຕາມທີມ
- ເສັດເມື່ອ: HTML ຂອງ `/` ມີ `lang="lo"` ແລະ `data-theme="dark"` ຕອນບໍ່ມີ localStorage; ບໍ່ມີ `user-scalable=no` / `maximum-scale=1`; ບໍ່ມີ `fonts.googleapis.com`; `grep -rE "#[0-9A-Fa-f]{6}" web/components web/app --include=*.tsx` ບໍ່ພົບ; ທຸກ token ໃນ 2.2 ມີຄ່າທັງ 2 ທີມ; line-height ເນື້ອໃນ 1.7

**T3 — Component ພື້ນຖານ + `/dev-ui`** ✅ ເຮັດແລ້ວ (worker, 12 ທ.ວ.) — ລໍ tester
Button (primary/secondary/destructive/loading), StatusBadge (15 ສະຖານະ — ເພີ່ມ `simulation` ຮອບ 3), TextField, Banner, Skeleton, Sheet, ThemeToggle, Mascot "ກ່ອງນ້ອຍ" (placeholder, props `eye` + `size` ຕາມຫົວຂໍ້ 2.1), EmptyState
- ເສັດເມື່ອ: `/dev-ui` ສະແດງທຸກ variant ແລະ ສະຫຼັບທີມໄດ້ໃນໜ້າດຽວ; StatusBadge ມີ icon `aria-hidden` + ຂໍ້ຄວາມລາວ (prop ຂໍ້ຄວາມບັງຄັບໃນ type); Button `min-h-12` + focus ring ເຫັນໄດ້ທັງ 2 ທີມ; Mascot ມີ `aria-hidden="true"` ແລະ ທຸກບ່ອນທີ່ໃຊ້ມີຂໍ້ຄວາມຂ້າງໆ; `/dev-ui` ສະແດງ Mascot ທຸກຄ່າ `eye` ທັງ 2 ທີມ ແລະ ສີຕາກົງກັບສີຂອບຂອງ StatusBadge ສະຖານະດຽວກັນ (grep ບໍ່ພົບ hex ໃນ `Mascot.tsx`); ຕາກະພິບສະເພາະ wrong/missing; soft press ປິດເມື່ອ reduced-motion; production `/dev-ui` = 404; **tester ລົງຕາຕະລາງ contrast ທຸກຄູ່ສີໃນ 2.2 ແລະ 2.3 ທັງ 2 ທີມ** (ຕົວອັກສອນ ≥ 4.5:1, ຂອບ/icon ≥ 3:1) — ຄູ່ໃດບໍ່ຜ່ານ worker ປັບຄ່າໃນ `globals.css` ແລ້ວອັບເດດຕາຕະລາງໃນແຜນ

**T4 — App shell: TopBar + BottomNav + ສະຫຼັບທີມ** ✅ ເຮັດແລ້ວ (worker, 12 ທ.ວ. ຮອບ 2) — ລໍ tester
- ເສັດເມື່ອ: nav 3 ລາຍການ (icon + ຂໍ້ຄວາມ) ≥ 48 px; `aria-current="page"` ຖືກທັງ `/`, `/scan`, `/boxes`; `env(safe-area-inset-bottom)`; ເນື້ອໃນທ້າຍໜ້າບໍ່ຖືກບັງ; ກົດສະຫຼັບທີມແລ້ວ reload ຍັງເປັນທີມທີ່ເລືອກ ແລະ ບໍ່ກະພິບ; ບໍ່ມີ scroll ແນວນອນທີ່ 360 px

**T5 — Logic ກາງ: `boxId.ts`, `types.ts`, `slotStatus.ts` + fixture + unit test** ✅ ເຮັດແລ້ວ (worker, 12 ທ.ວ. ຮອບ 2) — ລໍ tester
- ເສັດເມື່ອ: test box_id: ຖືກ `BOX-01`, `a:b.c_d-1`, 64 ຕົວ; ຜິດ `""`, 65 ຕົວ, `ກ່ອງ1`, `BOX 01`, `BOX/01`, `SIM:BOX 1` (ການ trim ຂຽນໄວ້ຊັດ); test `slotStatus`: fixture ທຸກອັນໃນ 5.3 ໄດ້ສະຖານະຕາມຕາຕະລາງ 2.3, ລຳດັບຄວາມສຳຄັນ (ເຊັ່ນ WRONG + missing → `wrong`; offline ຊະນະທຸກອັນ), snapshot > 90 ວິ → `offline`, enum ແປກ → `unknown` ບໍ່ throw, `kind:"event"` ຖືກປະຕິເສດວ່າບໍ່ແມ່ນ snapshot, `simulation:true` ໃຫ້ປ້າຍ "ບອດຢູ່ໂໝດຈຳລອງ"

**T6 — `BoxRepository` + adapter JSON + API `/api/boxes`** ✅ ເຮັດແລ້ວ (worker, 12 ທ.ວ. ຮອບ 2) — ລໍ tester
- ເສັດເມື່ອ: Route Handler import ສະເພາະ `getBoxRepository()` (grep ບໍ່ພົບ `fs` ໃນ `app/`); `tests/storage.contract.ts` ຜ່ານກັບ adapter json; `BOX_STORAGE=abc` → error ຊັດເຈນຕອນເລີ່ມ; `VERCEL=1` + json → error; curl: POST ຖືກ 201, ຊ້ຳ 409 + box ເດີມ, code ຜິດ 400 `field:"code"`, name ວ່າງ 400 `field:"name"`, body ບໍ່ແມ່ນ JSON 400 (ບໍ່ແມ່ນ 500); GET ມີ 200 / ບໍ່ມີ 404 / ຜິດຮູບແບບ 400; "ກະດຸມດຳ" ບັນທຶກ-ອ່ານຖືກ; `?q=ກະດຸມ` ພົບ; ລຶບໄຟລ໌ JSON ແລ້ວ GET → 200 ວ່າງ; POST ພ້ອມກັນ 10 ຄັ້ງ ໄຟລ໌ຍັງເປັນ JSON ຖືກຕ້ອງ (ຂຽນແບບ atomic + queue)

**T7 — `SlotSource` (ປະສົມ: ຊ່ອງ 1 sensorclouds/mock, ຊ່ອງ 2–6 mock) + API `/api/slots`** ✅ ເຮັດແລ້ວ (worker, 13 ທ.ວ. ຮອບ 3) — ລໍ tester
`import "server-only"`, timeout 5 ວິ, cache 5 ວິ, ເລືອກ record `kind:"slot"` (latest → history), mock ໃຊ້ fixture ຄ່າຄົງທີ່ — ທົດສອບດ້ວຍ **API ປອມໃນເຄື່ອງ** (ບໍ່ຕ້ອງມີ key ແທ້)
- ເສັດເມື່ອ: ຕອບ 6 ຊ່ອງສະເໝີ; `SLOT_SOURCE=mock` (ຄ່າເລີ່ມຕົ້ນ) → ທັງ 6 `source:"mock"` + reason ລາວ; `SLOT_SOURCE=auto` ແຕ່ບໍ່ມີ env → ທັງ 6 mock; `auto` + API ປອມ → ຊ່ອງ 1 `source:"sensorclouds"` ແລະ ຊ່ອງ 2–6 ຍັງເປັນ `mock`; BASE_URL ຕໍ່ບໍ່ໄດ້ → 200 mock ≤ 7 ວິ; API ປອມໃນເຄື່ອງ: latest = fixture slot → `source:"sensorclouds"` ສະຖານະຖືກ; latest = event → ໄປ history ແລ້ວໄດ້ slot; history ບໍ່ມີ slot → mock + reason; 20 request ພາຍໃນ 5 ວິ → API ປອມຖືກເອີ້ນ ≤ 2 ຄັ້ງ; ຫຼັງ build `grep -r "SENSORCLOUDS" web/.next/static` ບໍ່ພົບ ແລະ ຄ່າ key ທົດສອບບໍ່ຢູ່ໃນ response ໃດ

**T8 — ໜ້າຊັ້ນວາງ `/`** ✅ ເຮັດແລ້ວ (worker, 13 ທ.ວ. ຮອບ 3) — ລໍ tester
RackSummary + RackGrid + SlotCard + SlotDetailSheet + usePolling
- ເສັດເມື່ອ: 6 ບັດ ລຽງ 4-5-6 / 1-2-3 ທີ່ 360 px ບໍ່ລົ້ນ; ສະຫຼຸບ ມີກ່ອງ/ຫວ່າງ/ມີບັນຫາ ນັບຖືກຕາມ fixture; ບັນຫາ = 0 → mascot + "ທຸກຊ່ອງປົກກະຕິ"; ທຸກບັດມີ ເລກ + ປ້າຍ (ຂໍ້ຄວາມ) + ຊື່/ລະຫັດ; **ທຸກບັດທີ່ `source:"mock"` ມີປ້າຍ "ຈຳລອງ" (icon + ຂໍ້ຄວາມ) + ຂອບເສັ້ນປະ** ແລະ ບັດຊ່ອງ 1 ທີ່ເປັນຂໍ້ມູນຈິງບໍ່ມີປ້າຍນີ້ (ກວດດ້ວຍ API ປອມ); ແຖບເທິງສະແດງ "ຈຳລອງ X/6 ຊ່ອງ"; mascot ໃນແຖບສະຫຼຸບສີຕາຖືກຕາມບັນຫາຮ້າຍແຮງສຸດ; "ອັບເດດລ່າສຸດ" ປ່ຽນທຸກ poll; ປິດ server ລະຫວ່າງເປີດ → ຂໍ້ມູນເກົ່າຢູ່ + banner + "ລອງໃໝ່" (ບໍ່ມີຈໍຂາວ/error ອັງກິດ); ຢຸດ poll ເມື່ອແທັບເຊື່ອງ (ກວດໂຄດ); skeleton `loading.tsx`; sheet ປິດໄດ້ດ້ວຍປຸ່ມ ແລະ Esc; ຖືກຕ້ອງທັງ 2 ທີມ
- ໝາຍເຫດ worker (ຮອບ 3): ນິຍາມນັບສະຫຼຸບ (`lib/slotSummary.ts`) — **ມີບັນຫາ** = wrong, missing, sensor_unknown, offline; **ມີກ່ອງ** = occupied, ok, finding; **ຫວ່າງ** = empty, storing; ສະຖານະອື່ນ (starting, await_pickup, unavailable, simulation, unknown, not_installed) ບໍ່ຢູ່ 3 ຊ່ອງນັບ ແຕ່ສະແດງ "ຊ່ອງສະຖານະອື່ນ: N" ໃຕ້ mascot; ຊື່ກ່ອງຂອງບັດ mock ມາຈາກການຈັບຄູ່ `box_id` (BOX-01…06) ກັບກ່ອງທີ່ລົງທະບຽນ — ຍັງບໍ່ລົງທະບຽນ → "ກ່ອງບໍ່ໄດ້ລົງທະບຽນ" + ລະຫັດ; chip ສະຖານະ (ຈຳລອງ X/6 / ສົດ / ຂໍ້ມູນເກົ່າ) ວາງໃນ TopBar ຜ່ານ portal; ໂຄງໄຟລ໌ໃໝ່: `app/(app)/layout.tsx` (ມີ shell) + `app/not-found.tsx` (shell ຂອງຕົນເອງ ບໍ່ອ່ານ path) + `app/dev-ui` (ບໍ່ມີ shell) — ແກ້ hydration mismatch ຂອງ 404
- ໝາຍເຫດ worker (T7): ຮູບແບບ JSON ຂອງ Sensorclouds ຍັງບໍ່ໄດ້ກວດກັບ API ແທ້ — adapter ຄົ້ນ object `kind:"slot"` ທີ່ຊ້ອນໃນ response ໄດ້ ≤ 4 ຊັ້ນ (ລວມ payload ທີ່ເປັນ string JSON) ແລະອ່ານເວລາຈາກ key `timestamp|time|receivedAt|createdAt|updatedAt|ts|_time`; `history` ສົ່ງ `timeRange=-1h` ເທົ່ານັ້ນ (ບໍ່ສົ່ງ `field`); ຍັງບໍ່ເອີ້ນ `/devices` (ໃຊ້ອາຍຸ snapshot > 90 ວິ → offline ແທນ) — ທັງໝົດຕ້ອງກວດຕອນ W1

**T9 — ໜ້າສະແກນ `/scan`** ✅ ເຮັດແລ້ວ (worker, 13 ທ.ວ. ຮອບ 4; ແກ້ບັ໊ກ 1, 2, 4, 6 ຮອບ 5) — ລໍ tester
- ເສັດເມື່ອ: ຊ່ອງພິມສະແດງເຖິງກ້ອງໃຊ້ບໍ່ໄດ້; ພິມ + Enter ເຮັດວຽກ; ລົງທະບຽນແລ້ວ → ຊື່ + "ຢູ່ຊ່ອງ X" ຫຼື "ບໍ່ພົບໃນຊັ້ນວາງ"; ບໍ່ລົງທະບຽນ → ປຸ່ມໄປ `/register?code=<ລະຫັດ>`; ລະຫັດຜິດຮູບແບບ → ຂໍ້ຄວາມ ບໍ່ສົ່ງ request; ປະຕິເສດສິດກ້ອງ / ບໍ່ມີກ້ອງ / ບໍ່ແມ່ນ HTTPS → ຂໍ້ຄວາມລາວ + ໃຊ້ຊ່ອງພິມ; ປິດກ້ອງເມື່ອອອກໜ້າ; bundle ຂອງ `/` ບໍ່ມີ zxing — **ກ້ອງແທ້ = ກວດບໍ່ໄດ້**

**T10 — ໜ້າລົງທະບຽນ `/register`** ✅ ເຮັດແລ້ວ (worker, 13 ທ.ວ. ຮອບ 4; ແກ້ບັ໊ກ 3, 7, 8 ຮອບ 5) — ລໍ tester (ຍັງບໍ່ມີ field ຈຳນວນ/ຂະໜາດ ລໍ Q4)
- ເສັດເມື່ອ: `?code=` ເຕີມໃຫ້; ກວດ box_id ທັນທີ (error ລຸ່ມຊ່ອງ, `aria-invalid`, `aria-describedby`); 409 → "ລະຫັດນີ້ລົງທະບຽນແລ້ວ" + ລິ້ງ; ກຳລັງບັນທຶກກົດຊ້ຳບໍ່ໄດ້ + `aria-busy`; ສຳເລັດ → ບັດຢືນຢັນ + mascot + "ສະແກນກ່ອງຕໍ່ໄປ"; ເນັດຜິດພາດ → ຂໍ້ມູນບໍ່ຫາຍ; ປຸ່ມບັນທຶກຢູ່ເຄິ່ງລຸ່ມ

**T11 — ໜ້າກ່ອງ `/boxes` + `/boxes/[code]`** ✅ ເຮັດແລ້ວ (worker, 13 ທ.ວ. ຮອບ 4; ແກ້ບັ໊ກ 4, 5, 6, 8 ຮອບ 5) — ລໍ tester
- ເສັດເມື່ອ: ຄົ້ນລະຫັດ ແລະ ຊື່ລາວໄດ້; ວ່າງ → EmptyState; ແຖວ ≥ 48 px; ລະຫັດທີ່ບໍ່ມີ/ຜິດຮູບແບບ → ໜ້າ "ບໍ່ພົບກ່ອງ" (ບໍ່ແມ່ນ 500); ລະຫັດມີ `:` ຫຼື `.` ເປີດໄດ້ (encode URL)
- ໝາຍເຫດ worker (ຮອບ 5 — ແກ້ບັ໊ກ TEST_REPORT ຮອບ 4): (1) `/scan` ຄອມ/ເມົ້າ (`pointer: fine`) → focus ຊ່ອງພິມຕອນເຂົ້າໜ້າ, ຫຼັງຄົ້ນຫາເລືອກຂໍ້ຄວາມທັງຊ່ອງ + `onFocus` ເລືອກທັງໝົດ → ປືນຍິງພິມທັບ; ມືຖື (ນິ້ວມື) ບໍ່ focus ເອງ ເພື່ອບໍ່ໃຫ້ຄີບອດເດັ້ງບັງກ້ອງ; (2) div ຜົນມີ `scroll-mb` = nav + safe-area; (3) `/register` ບໍ່ໃສ່ລະຫັດ → ຂຶ້ນ "ກະລຸນາໃສ່ລະຫັດກ່ອງ" + focus ຊ່ອງທຳອິດທີ່ຜິດ, `?code=` ຖືກ → focus ຊ່ອງຊື່ (ຜິດ → focus ຊ່ອງລະຫັດ); (4) ແຍກ "ອ່ານຊັ້ນວາງບໍ່ໄດ້" (`slotReadable:false`, ຂໍ້ຄວາມ "ຍັງບໍ່ຮູ້ຕຳແໜ່ງຊ່ອງ"/"ບໍ່ຮູ້ຊ່ອງ") ອອກຈາກ "ບໍ່ຢູ່ຊັ້ນ" ແລະ ແຖວ `/boxes` ສະແດງ "ກຳລັງກວດຊ່ອງ..." ຈົນ `/api/slots` ຕອບ; (5) `proxy.ts` ຈັບ URL percent-encoding ພັງ (`/boxes/%E0`, `/api/boxes/%E0`) → ໜ້າ: redirect ໄປ `/boxes/%20` (404 ໜ້າ "ບໍ່ພົບກ່ອງ"), API: 400 JSON; (6) ກອບຜົນສະແກນໃຊ້ສີກຸ່ມສະຖານະ + `SimulatedSlotNote` (ບັນທັດເຕັມ "ຊ່ອງນີ້ເປັນຂໍ້ມູນຈຳລອງ") ເມື່ອ `slotSource:"mock"` ທັງ `/scan` ແລະ `/boxes/[code]`; (7) ກົດຕົວພິມໃຫຍ່-ນ້ອຍ ຢູ່ກົດຂໍ້ 1 + `BoxRepository`; (8) banner ບັນທຶກສຳເລັດໂທນ info, ຂໍ້ຄວາມ 409 ບໍ່ຊ້ຳ, `document.title` ຕ່າງກັນຕໍ່ໜ້າ (`<ຊື່ໜ້າ> · Smart Box Finder`), TopBar ຂອງ 404 ກ່ອງ = "ບໍ່ພົບກ່ອງ", ລຶບ TEXT ທີ່ບໍ່ໃຊ້ (`common.loading`, `slot.droppedEvents`, `scan.resultLabel`)

**T12 — ເນັດຊ້າ/ອອບລາຍ + manifest** ✅ ເຮັດແລ້ວ (worker, 13 ທ.ວ. ຮອບ 5) — ລໍ tester
- ໝາຍເຫດ worker (ຮອບ 5): `app/manifest.ts` (ຊື່ "Smart Box Finder — ຊອກກ່ອງ", short_name "ຊອກກ່ອງ", `lang:"lo"`, standalone, ສີ `#0F172A`, ໄອຄອນ 192/512/maskable); **ໄອຄອນ `public/icons/*.png` ເປັນ placeholder ເລຂາຄະນິດ (ກອບຂຽວ + ສີ່ຫຼ່ຽມ ເທິງພື້ນ `#0F172A`) ບໍ່ແມ່ນ mascot/ໂລໂກ້** — ປ່ຽນເມື່ອ Q1 ຕັດສິນ; `lib/hooks/useOnline.ts` (ຟັງ `online`/`offline`); cache ຊັ້ນວາງໃນ `localStorage` ຜ່ານ `lib/hooks/pollCache.ts` (key `sbf-slots-cache-v1`; ໃຊ້ເມື່ອໂຫຼດຄັ້ງທຳອິດລົ້ມ) → ສະແດງຂໍ້ມູນ cache + ເວລາ "ສະແດງຂໍ້ມູນເມື່ອ HH:mm" + ປ້າຍ "ຂໍ້ມູນເກົ່າ"; ອອບລາຍ (ຈໍ ⑧): chip "ອອບລາຍ" + banner + mascot ຕາ offline + "ລອງໃໝ່" (ຮອບ 6: ເລີກຈາງບັດ 70% ເພື່ອ contrast; ປຸ່ມຄົ້ນຫາ /scan ປິດຕອນອອບລາຍ; slots ວ່າງ = cache ບໍ່ຖືກຕ້ອງ; maskable icon ມີ safe zone; 404 ມີ title), ເນັດກັບມາ → ໂຫຼດທັນທີ; ໜ້າອື່ນມີແຖບ "ບໍ່ມີອິນເຕີເນັດ" ໃຕ້ TopBar; `/register` ປຸ່ມບັນທຶກ disabled + ເຫດຜົນ (`aria-describedby`); `prefers-reduced-motion` ປິດທຸກ animation/transition (ເພີ່ມກົດ catch-all ໃນ `globals.css`); **ຍັງບໍ່ມີ service worker** (ລໍ Q10) ຈຶ່ງ reload ໜ້າຕອນອອບລາຍບໍ່ໄດ້ — ເຮັດໄດ້ສະເພາະຂະນະເປີດໜ້າຢູ່ແລ້ວ ຫຼື ເຊີບເວີຕໍ່ບໍ່ໄດ້ແຕ່ອຸປະກອນມີເນັດ
- ເສັດເມື່ອ: `/manifest.webmanifest` 200 JSON ຖືກຕ້ອງ (ຊື່ລາວ, `display: standalone`, `background_color` `#0F172A`); ຟັງ `online`/`offline`; API ຕໍ່ບໍ່ໄດ້ແຕ່ມີ cache → ຂໍ້ມູນ cache + ເວລາ + "ຂໍ້ມູນເກົ່າ"; ປຸ່ມບັນທຶກ disabled + ເຫດຜົນເມື່ອອອບລາຍ; ທຸກ animation ມີ `prefers-reduced-motion`

**T13 — ແລ່ນເທິງມືຖືໃນ LAN** — ເຕຣຽມແລ້ວ — ລໍຜູ້ໃຊ້ທົດສອບເທິງມືຖືຈິງ (ຍັງບໍ່ຕິກ)
- ໝາຍເຫດ worker (ຮອບ 6): ສະຄຣິບ `npm run dev:lan` (HTTPS port **3443**, `0.0.0.0`) ແລະ `dev:lan:ca` (ໃຊ້ໃບຮັບຮອງ mkcert ທີ່ມີ IP ໃນ `certificates/lan*.pem`); `allowedDevOrigins` ໃນ `next.config.ts` = `192.168.*.*`, `10.*.*.*`, `172.16–31.*.*` + env `DEV_ALLOWED_ORIGINS`; ກວດແລ້ວວ່າ `https://localhost:3443` ແລະ `https://<IP LAN>:3443` ຕອບ 200 ແລະ origin ແປກປອມຖືກບລັອກ 403; ຄູ່ມືພາສາລາວຢູ່ `web/README.md` ຫົວຂໍ້ "ທົດສອບເທິງມືຖືໃນ LAN"; ໃບຮັບຮອງຂອງ `dev:lan` ອອກໃຫ້ `localhost` ເທົ່ານັ້ນ (ບໍ່ມີ IP) ຈຶ່ງຕ້ອງກົດຂ້າມຄຳເຕືອນເທິງມືຖື — ຖ້າກ້ອງໃຊ້ບໍ່ໄດ້ໃຫ້ໃຊ້ `dev:lan:ca`
- ເສັດເມື່ອ: `npm run dev:lan` ເລີ່ມໄດ້; `certificates/` ໃນ `.gitignore`; README ມີຂັ້ນຕອນພາສາລາວ — **ເປີດກ້ອງເທິງມືຖືແທ້ = ຜູ້ໃຊ້ກວດ**
- 13 ທ.ວ.: ✅ iPhone (Safari) ເປີດເວັບໄດ້ຜ່ານ hotspot ຂອງ iPhone (`https://172.20.10.8:3443`) — ⏳ ຍັງລໍຜົນສະແກນດ້ວຍກ້ອງແທ້
- ⚠️ Wi-Fi ບ້ານ (SAMKET, Huawei HG8145V5 ຂອງ ISP) ມືຖື↔ຄອມ ເຊື່ອມກັນບໍ່ໄດ້ (ຄາດວ່າ AP isolation; ໜ້າຕັ້ງຄ່າບໍ່ມີຕົວເລືອກ isolation) → ວັນ present ໃຊ້ **hotspot ມືຖື**; ESP32 ຕ້ອງເປີດ "Maximize Compatibility" (2.4 GHz)

**T14 — ກວດ UX/accessibility ລວມ (tester + UI/UX Pro Max)**
- ເສັດເມື່ອ: checklist ຂອງ skill (`references/pro-rules.md`) ທຸກໜ້າ ທີ່ 360 / 390 / 430 px **ທັງ 2 ທີມ** ລົງ TEST_REPORT; ບໍ່ມີບັນຫາ "ສຳຄັນຫຼາຍ" ຄ້າງ
- [x] ແກ້ບັ໊ກຮອບ 6 ແລ້ວ (scroll-padding, ຕົວອັກສອນ 200% ບໍ່ລົ້ນ, ຂໍ້ຄວາມ dev, Banner role) — tester ຢືນຢັນແລ້ວ (TEST_REPORT ຮອບ 7)
- [x] ✅ **ຜ່ານ** (13 ທ.ວ.) — ບັ໊ກນ້ອຍທີ່ເຫຼືອ (`/boxes` ຟອນ 200% ຊື່ຫັກແນວຕັ້ງ) ແກ້ແລ້ວໃນ `BoxList.tsx` (ແຖວ `flex-wrap`, ປ້າຍລົງແຖວໃໝ່) — lint + test 173/173 ຜ່ານ, ຍັງບໍ່ໄດ້ກວດດ້ວຍຕາທີ່ 200%

**ວຽກທີ່ລໍ Sensorclouds API key (ຜູ້ໃຊ້ຢືນຢັນວ່າຍັງບໍ່ມີ):**
- W1 ຕັ້ງ `.env.local` (ຜູ້ໃຊ້ໃສ່ key ເອງ) + `SLOT_SOURCE=auto` → ກວດຮູບແບບ JSON ແທ້ຂອງ `/latest`, `/history`, `/devices` ແລ້ວປັບ adapter `sensorclouds` + ອັບເດດຫົວຂໍ້ 5.1 — ເສັດເມື່ອ: ຊ່ອງ 1 ສະແດງ `source:"sensorclouds"` ຈາກບອດແທ້, ສະຖານະກົງກັບ Serial/Sensorclouds dashboard, ບອດປິດ > 90 ວິ → `offline`

**ວຽກອະນາຄົດ (ລໍຄຳຕອບ ຍັງບໍ່ເຮັດ):**
- F1 ຮູບ mascot "ກ່ອງນ້ອຍ" ແທ້ແທນ placeholder (ລໍ Q1: ຜູ້ແຕ້ມ + ຊື່) — ຕ້ອງເປັນ SVG ທີ່ຕາໃຊ້ `fill="var(--mascot-eye)"` ຮັກສາ props `eye`/`size` ເດີມ ≤ 30 KB; ເສັດເມື່ອ: ແທນໄຟລ໌ແລ້ວ `/dev-ui` ສະແດງທຸກສີຕາຖືກທັງ 2 ທີມ ໂດຍບໍ່ແກ້ໄຟລ໌ທີ່ເອີ້ນໃຊ້ Mascot
- F2 adapter `supabase` + script ຍ້າຍຂໍ້ມູນ (ເມື່ອຕັດສິນໃຈ deploy ຄລາວ — Q5)
- F3 adapter `sbf-backend` (ເມື່ອ backend ຂອງໝູ່ຮັບກ່ອງແທ້ບໍ່ແມ່ນແຕ່ `SIM:` + ແລ່ນໄດ້ໃນເຄື່ອງຂອງທີມ; backend ນັ້ນບັງຄັບ Keycloak token — ເວັບນີ້ບໍ່ມີ login ຈຶ່ງຕ້ອງໃຊ້ service account ຝັ່ງ server ຫຼື ຕັດສິນໃໝ່ຕອນນັ້ນ)
- ປຸ່ມ find/store (Q7), ໜ້າແຈ້ງເຕືອນ (Q9), ຈຳນວນ/ຂະໜາດ (Q4), FIFO + ແກ້ໄຂ/ລຶບ (Q11), service worker / offline queue (Q10)

---

**R1 — Responsive ແທັບເລັດ/ຄອມ** (14 ທ.ວ. 2026; ຜູ້ໃຊ້ອະນຸມັດ mockup `web/public/mockup-responsive.html` — ຫ້າມແກ້/ລຶບ mockup)
ໃຊ້ breakpoint ຂອງ Tailwind (md 768 / lg 1024 / xl 1280); ໃຊ້ API ເດີມເທົ່ານັ້ນ (alerts, forecast, slots, orders) ບໍ່ມີຂໍ້ມູນໃໝ່
- [x] ເສັດເມື່ອ (1) **ມືຖື < 768:** ບໍ່ປ່ຽນຫຍັງ (ລວມຟອນ 200% ແລະ 2 ທີມ — ຜ່ານ tester ແລ້ວ)
- [x] (2) **ແທັບເລັດແນວຕັ້ງ 768–1023:** ຍັງມີ TopBar + ☰ + ກະດິ່ງ; ໜ້າ `/` ມີແຖບສະຫຼຸບ 3 ກະເບື້ອງເທິງສຸດ (ໝົດ / ຄວນສັ່ງ / ຊ່ອງຫວ່າງ) ແຕ່ລະອັນເປັນລິ້ງໄປໜ້າຂອງມັນ; ແຊັດກວ້າງ ~640 px ຈັດກາງ; ໜ້າຊັ້ນວາງ ແລະ ລາຍການກ່ອງ 2 ຖັນເທົ່າທີ່ເໝາະ
- [x] (3) **ແນວນອນ/ຄອມນ້ອຍ 1024–1279:** rail ຊ້າຍຄົງທີ່ 76 px ມີແຕ່ icon (≥ 44 px, aria-label + tooltip + ເລກແຈ້ງເຕືອນ); ເຊື່ອງ ☰; ແຊັດຢູ່ກາງ; panel ຂວາ ~300 px ("ໃກ້ໝົດ" + ຊັ້ນວາງຫຍໍ້)
- [x] (4) **ຄອມ ≥ 1280:** sidebar 240 px icon + ຂໍ້ຄວາມທຸກຟີເຈີ (ໃຊ້ `lib/features.ts` ແຫຼ່ງດຽວກັບ FeatureMenuSheet) + ເລກແຈ້ງເຕືອນ + ຊິບຂໍ້ມູນເດໂມ + ສະຫຼັບທີມ; ແຊັດກວ້າງສູງສຸດ 720 px ຈັດກາງ; panel ຂວາ 360 px ("ໃກ້ໝົດ" → /stock, ຊັ້ນວາງຫຍໍ້ → /shelf) ຮີເຟຣດຫຼັງກົດຢືນຢັນຮ່າງ (event) + poll ທຸກ 45 ວິ; ໜ້າ ສະຕັອກ/ໃບສັ່ງຊື້/ກ່ອງ ສະແດງ **ຕາຕະລາງ + ບັດສະຖິຕິ** ແທນລາຍການມືຖື; ເອົາກອບ 480 px ຂອງ body ອອກທີ່ md ຂຶ້ນໄປ
- [x] (ທຸກຂະໜາດ) ບໍ່ມີ scroll ແນວນອນ; keyboard: Tab ໄປ sidebar → ເນື້ອໃນ, focus ເຫັນຊັດ, ໜ້າປັດຈຸບັນມີ `aria-current="page"`; Enter-ສົ່ງເທິງຄອມຄືເກົ່າ
- [x] vitest/lint/tsc/build ຜ່ານ; ມີ test ຂອງ logic ທີ່ເພີ່ມ; ກວດ headless Chrome 360/390/768/1024/1280 × 2 ທີມ + ຟອນ 200% ທີ່ 768 ແລະ 1280 (ໝາຍເຫດ: breakpoint ເປັນໜ່ວຍ rem ຈຶ່ງເລື່ອນຕາມຟອນ — ຟອນ 200% ຈະໄດ້ເລຍ໌ເອົາຕ໌ມືຖືຕາມເດີມ)

**R2 — ປ່ຽນໜ້າຕາທັງແອັບເປັນແບບ iPhone × ໂທນ AIoT Bootcamp** (14 ທ.ວ. 2026; ຜູ້ໃຊ້ອະນຸມັດ `web/public/mockup-ios.html` v3 — ຫ້າມແກ້/ລຶບ mockup; ລາຍພື້ນຫຼັງ = A ລາຍໝີ່)
ຊື່ token ເດີມຄົງໄວ້ (component ບໍ່ພັງ); ປ່ຽນສະເພາະຄ່າ + ໜ້າຕາ. ບໍ່ເອົາແຖບຊິກແຊັກສີເຫຼືອງ (ຜູ້ໃຊ້ບໍ່ເອົາ). ບໍ່ມີ "ອ່ານແລ້ວ" ປອມ (ລະບົບບໍ່ມີສະຖານະອ່ານຈິງ) — ສະແດງແຕ່ເວລາ
- [x] ເສັດເມື່ອ (1) **token 2 ທີມ** ໃນ `app/globals.css`: ຟ້າ royal #1a56ff (ມືດ #2f6bff), ຂຽວໝາກນາວ #c5e33b, ສົ້ມ, ເຫຼືອງເນີຍ #ffe07a, ພື້ນສະຫວ່າງມ່ວງອ່ອນ, ພື້ນມືດກຣົມທ່າ #0a1440; ສີສະຖານະ st-*: ໝົດ = ແດງ, ຄວນສັ່ງ = ສົ້ມ, ພໍ = ຂຽວ (ຄວາມໝາຍຊັດ); **ທຸກຄູ່ ຕົວອັກສອນ/ພື້ນ ຜ່ານ WCAG AA** (≥ 4.5:1 ຕົວອັກສອນປົກກະຕິ, ≥ 3:1 ຕົວໃຫຍ່/icon/ຂອບ control) — ກວດດ້ວຍສະຄຣິບ `web/scripts/contrast-check.mjs` + test `tests/contrast.test.ts`; ສີ lime ໃຊ້ເປັນພື້ນ + ຕົວອັກສອນມືດ ຫຼື ຕົກແຕ່ງ ເທົ່ານັ້ນ (ບໍ່ເປັນຕົວອັກສອນເທິງພື້ນສະຫວ່າງ)
- [x] (2) **ແບບ iOS ທົ່ວແອັບ:** font ລະບົບ (ລາຕິນ) + Noto Sans Lao (ລາວ); ແຖບເທິງໂປ່ງ blur (backdrop-filter, fallback ທຶບ); ຫົວຂໍ້ໃຫຍ່ (large title) ໃນໜ້າທີ່ບໍ່ແມ່ນແຊັດ; ລາຍການແບບ grouped ມຸມມົນ + ເສັ້ນບາງ ແທນຂອບ 2 px; composer ຮູບ pill + ປຸ່ມສົ່ງກົມ; ສະຫຼັບທີມເປັນ segmented control; focus-visible 2 px ເຫັນຊັດ; ເປົ້າກົດ ≥ 44 px
- [x] (3) **ແຊັດແບບ iMessage:** ຫົວ: ຮູບ Sokhen ກາງ + ສະຖານະ ອອນລາຍ (ທີມສະຫວ່າງ = ແຖບຟ້າເຕັມ ຕົວຂາວ); ບັບເບິນ AI ມີຮູບນ້ອຍ + ຫາງ, ບັບເບິນຜູ້ໃຊ້ສີຟ້າ; ຊິບວັນທີ/ເວລາກາງ; ຈຸດ 3 ຈຸດ "ກຳລັງພິມ" ຕອນ stream (ເຄົາລົບ prefers-reduced-motion); ບັດຮ່າງແບບ alert ຂອງ iOS (icon ເຫຼືອງເນີຍ + ປ້າຍ "ຮ່າງ" ສີ lime + ແຖວປຸ່ມ ຍົກເລີກ | ຢືນຢັນ) ໂດຍ logic ເດີມຄົບ (Idempotency-Key, ອອບລາຍ disabled, aria-describedby); quick-reply ເປັນ pill ມີຂອບ
- [x] (4) **ພື້ນຫຼັງ:** gradient ອ່ອນ + ລາຍໝີ່ (SVG) ຈາງໆ ຢູ່ຫຼັງທຸກໜ້າ 2 ທີມ; ບັດ/ບັບເບິນຍັງທຶບ — ບໍ່ກະທົບການອ່ານ
- [x] (5) **Responsive:** ທຸກຂະໜາດຂອງ R1 (360/390, 768, 1024 rail, 1280+ sidebar + panel + ຕາຕະລາງ) ໄດ້ໜ້າຕາໃໝ່; sidebar/rail ແບບແຖບ blur ລາຍການທີ່ເປີດຢູ່ເປັນ pill ສີຟ້າ; ບັດສະຖິຕິ/panel/ຕາຕະລາງແບບ grouped; ຟອນ 200% ແລະ ບໍ່ມີ scroll ແນວນອນ ຄືເກົ່າ
- [x] (6) mascot ແລະ `/dev-ui` ໃຊ້ token ໃໝ່; vitest/lint/tsc/build ຜ່ານ; ກວດ headless Chrome 360/390/768/1024/1280 × 2 ທີມ ທຸກໜ້າ (`/`, /stock, /orders, /boxes, /shelf, /alerts, /scan, /register) + ຟອນ 200% ທີ່ 360 ແລະ 1280 + flow ແຊັດ → ຢືນຢັນ

## 8. ຄວາມສ່ຽງທີ່ຮູ້ແລ້ວ
- ຍັງບໍ່ມີ Sensorclouds API key → ຮູບແບບ JSON ຂອງ `/latest` ແລະ `/history` ຍັງບໍ່ໄດ້ກວດ (ທົດສອບກັບ API ປອມ)
- `/latest` ອາດເປັນ event/diagnostic ບໍ່ແມ່ນ snapshot (ຫົວຂໍ້ 5.1)
- ບອດຮູ້ `box_id` ສະເພາະເມື່ອໄດ້ຄຳສັ່ງ `store` ພ້ອມ `box_id` — ລົງທະບຽນໃນເວັບຢ່າງດຽວບໍ່ພໍ
- JSON file ໃຊ້ບໍ່ໄດ້ເທິງ serverless ແລະ ບໍ່ເໝາະກັບຫຼາຍຄົນຂຽນພ້ອມກັນ
- ຮາດແວມີ 1 ຊ່ອງ (fw ຮັບສະເພາະ slot 1); fw 0.7.1 ມີບັນຫາ cold boot (TEST-010)
- backend ຂອງໝູ່ ແລະ ຖານຂໍ້ມູນໃຊ້ຮູບແບບກ່ອງຕ່າງຈາກເວັບນີ້ (UUID, product/sku, units, sizeClass, dimensions) — ຖ້າຈະຍ້າຍໄປໃຊ້ພາຍຫຼັງ ຕ້ອງແປງຂໍ້ມູນໃນ adapter
- ບໍ່ມີ login: ໃຜກໍໄດ້ທີ່ຢູ່ໃນວົງ LAN ດຽວກັນ ລົງທະບຽນກ່ອງໄດ້ — ຍອມຮັບໄດ້ສຳລັບເດໂມ ແຕ່ຫ້າມເປີດສູ່ອິນເຕີເນັດ
- ຊ່ອງ 2–6 ເປັນ mock — ຕອນນຳສະເໜີຕ້ອງບອກກຳມະການວ່າເປັນຂໍ້ມູນຈຳລອງ (ປ້າຍເທິງບັດຊ່ວຍ)
- ທີມມືດ + ແສງໂຮງງານແຈ້ງ ອາດອ່ານຍາກກວ່າ — ຄວນທົດລອງຢູ່ສະຖານທີ່ແທ້ (ສະຫຼັບໄປ light ໄດ້ທັນທີ)

---

## 9. ຄຳຖາມທີ່ຍັງຕ້ອງຖາມຜູ້ໃຊ້ (ຫ້າມ worker ເດົາ)
ຕອບແລ້ວ ແລະ ຕັດອອກ: ແບບໜ້າຕາຂອງຕົນເອງ (ຍັງບໍ່ມີ), stack (ອະນຸມັດ), clone repo ໝູ່ (ອະນຸຍາດ), dark/light (dark ເລີ່ມຕົ້ນ + light), ແນວຄິດ mascot (A "ກ່ອງນ້ອຍ"), login (ບໍ່ມີ — Q2 ເດີມ), ຊ່ອງ 2–6 (ຈຳລອງ — Q6 ເດີມ), Sensorclouds key (ຍັງບໍ່ມີ → W1 — Q8 ເດີມ)
ເລກຄຳຖາມເດີມຮັກສາໄວ້ ເພື່ອບໍ່ໃຫ້ການອ້າງອີງໃນແຜນຜິດ

| # | ຄຳຖາມ | ກະທົບວຽກ |
|---|---|---|
| Q1 | **Mascot "ກ່ອງນ້ອຍ" (ແນວຄິດ A):** (ກ) ໃຜແຕ້ມ (ທີມແຕ້ມເອງ / ໃຫ້ AI ສ້າງ SVG ແລ້ວທີມກວດ)? (ຂ) ຊື່ຕົວລະຄອນ? (ຄ) ຄຳຕອບ "ແບຣນ A" — ຕ້ອງການໃຫ້ mascot ເປັນໂລໂກ້/ແບຣນຂອງແອັບນຳບໍ່ (ເຊັ່ນ ໃຊ້ເປັນ icon PWA)? (ງ) ຟອນ: Noto Sans Lao ທຳມະດາ ຫຼື Noto Sans Lao Looped (ເປັນມິດກວ່າ)? (ຈ) ທີມເລີ່ມຕົ້ນ dark ສະເໝີ ຫຼື ຕາມການຕັ້ງຄ່າຂອງມືຖື? — (ງ)(ຈ) ບໍ່ຕອບກໍໃຊ້ຄ່າໃນແຜນ (Noto Sans Lao, dark ສະເໝີ) | F1 (ບໍ່ຂວາງ T1–T14) |
| Q3 | ຜູ້ຈັດການຝ່າຍຜະລິດໃຊ້ແອັບເຮັດຫຍັງຫຼາຍທີ່ສຸດ: ເບິ່ງພາບລວມ / ຊອກວັດຖຸດິບ / ລົງທະບຽນເອງ / ຮັບແຈ້ງເຕືອນ? ໃຊ້ມືຖືລຸ່ນໃດ (iPhone / Android)? ມີປືນຍິງ barcode ບໍ່? | ລຳດັບໜ້າ, T9 |
| Q4 | ຂໍ້ມູນກ່ອງ: ຊື່/ປະເພດຢ່າງດຽວ ຫຼື ເພີ່ມ **ຈຳນວນ** + **ຂະໜາດ ນ້ອຍ/ກາງ/ໃຫຍ່** (ເອກະສານທີມ §3.1; backend ໝູ່ມີ units + sizeClass + ຂະໜາດ mm)? ຊື່ທີມ/ຊື່ແອັບທີ່ສະແດງ ແລະ ໂລໂກ້? | T6, T10 |
| Q5 | ຕັດສິນໃຈທີ່ແລ່ນເວັບເມື່ອໃດ: ຖ້າຈະຂຶ້ນຄລາວ ເລືອກ Supabase ຫຼື ລໍ backend ຂອງໝູ່? (ຕອນນີ້ເຮັດ JSON ກ່ອນ ສະຫຼັບໄດ້ພາຍຫຼັງ) | F2, F3 |
| Q7 | ສັ່ງ find/store ຈາກເວັບ: (ກ) ຍັງບໍ່ເຮັດ ສັ່ງຜ່ານ Sensorclouds dashboard ໄປກ່ອນ ຫຼື (ຂ) server ເວັບ publish MQTT ໄປ topic `cmd` (ຕ້ອງການ credential MQTT + ທີມຕັດສິນ PROJECT_NOTES §5 ຂໍ້ 3)? | ວຽກໃໝ່ |
| Q9 | ຢາກມີໜ້າ/ການແຈ້ງເຕືອນ (ຫຍິບຜິດ, ກ່ອງຫາຍ, ບອດ offline) ໃນເວັບ ຫຼື Telegram? | ວຽກໃໝ່ |
| Q10 | ອອບລາຍ: ເບິ່ງຂໍ້ມູນລ່າສຸດພໍບໍ່ ຫຼື ຕ້ອງລົງທະບຽນຕອນອອບລາຍໄດ້? ຢາກຕິດຕັ້ງເປັນແອັບ (PWA) ແທ້ບໍ່? | T12 |
| Q11 | ຮອບນີ້ຕ້ອງມີ ແກ້ໄຂ/ລຶບກ່ອງ, FIFO, ຫຼື KPI dashboard ຈໍໃຫຍ່ບໍ່? | T11, ວຽກໃໝ່ |
| Q12 | ມີຄົນລາວໃນທີມກວດຂໍ້ຄວາມ `lib/text.ts` ໄດ້ບໍ່? | ທຸກໜ້າ |
