# Smart Box Finder

ຊັ້ນວາງອັດສະລິຍະ ບອກວ່າກ່ອງຢູ່ຊ່ອງໃດ ແລະ ເຕືອນເມື່ອຫຍິບ/ວາງຜິດ (ໂຄງການແຂ່ງຂັນ AIoT)

## ເລີ່ມຕົ້ນ
ດັບເບິນຄລິກ **`SmartBox.code-workspace`** → VS Code ຈະເປີດທຸກສ່ວນໃຫ້ພ້ອມກັນ

## ໂຄງສ້າງໂຟນເດີ

```
AiotTreamSH/
├─ README.md                ← ໄຟລ໌ນີ້
├─ SmartBox.code-workspace  ← ເປີດໂຄງການໃນ VS Code
├─ docs/                    ← ເອກະສານທັງໝົດ
│  ├─ PROJECT_NOTES.md      ← ບົດບັນທຶກວຽກ (ອ່ານກ່ອນ)
│  └─ Smart-Box-Finder-ສະຫຼຸບໂຄງການ.md  ← ເອກະສານທີມ
├─ firmware/                ← ໂຄດໃນບອດ SSN32 (PlatformIO)
│  ├─ include/pins.h        ← ຜັງຂາທັງໝົດ
│  └─ src/main.cpp          ← ໂປຣແກຣມຫຼັກ
└─ hardware/
   └─ 3d/                   ← ໄຟລ໌ 3D (.3mf, ສະຄຣິບ Fusion 360)
```

## ແຕ່ລະສ່ວນເຮັດວຽກແນວໃດ

```
ບອດ SSN32 (firmware) ⇄ Sensorclouds (MQTT) ⇄ ໜ້າເວັບ (ກຳລັງອອກແບບໃໝ່)
```

| ສ່ວນ | ສະຖານະ |
|---|---|
| firmware | ✅ ຂັ້ນ 1–4 ຜ່ານ (fw 0.4.0), fw 0.5.0 build ຜ່ານ |
| web | 🔄 ລຶບອອກແລ້ວ 12 ທ.ວ. ຜູ້ໃຊ້ຈະອອກແບບ frontend ໃໝ່ເອງ |
| Sensorclouds / ຖານຂໍ້ມູນ | ⏸️ ຍັງບໍ່ເລີ່ມ |
| 3D | ✅ ກ່ອງຄວບຄຸມ v2 ສົ່ງ .3mf ແລ້ວ (11 ທ.ວ.) ຍັງບໍ່ໄດ້ພິມທົດລອງ |
