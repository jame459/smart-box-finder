import type { NextConfig } from "next";

// ອະນຸຍາດໃຫ້ມືຖືໃນ LAN ເຂົ້າ dev server (ໃຊ້ສະເພາະ `next dev`; ບໍ່ມີຜົນກັບ production)
// ໃຊ້ wildcard ຂອງ IP ເຄືອຂ່າຍພາຍໃນ (RFC 1918) ແທນການຜູກ IP ດຽວ — `*` = ໜຶ່ງສ່ວນຂອງ hostname
// ເພີ່ມ host ອື່ນໄດ້ຜ່ານ env DEV_ALLOWED_ORIGINS (ຄັ່ນດ້ວຍ comma, ບໍ່ໃສ່ https:// ແລະ port)
const privateLanOrigins = [
  "192.168.*.*",
  "10.*.*.*",
  // 172.16.0.0 – 172.31.255.255 (ລວມ hotspot ຂອງ iPhone 172.20.10.x)
  ...Array.from({ length: 16 }, (_, i) => `172.${16 + i}.*.*`),
];
const extraOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: [...privateLanOrigins, ...extraOrigins],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
