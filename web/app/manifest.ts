import type { MetadataRoute } from "next";
import { TEXT } from "@/lib/text";
import { THEME_COLORS } from "@/lib/theme";

// PWA manifest → /manifest.webmanifest (Next ໃສ່ <link rel="manifest"> ໃຫ້ເອງ)
// ຍັງບໍ່ມີ service worker (ລໍຄຳຕອບ Q10) — manifest ນີ້ເຮັດໃຫ້ "ເພີ່ມໄປໜ້າຈໍຫຼັກ" ເປີດແບບ standalone ໄດ້ເທົ່ານັ້ນ
// ໄອຄອນ /icons/* = ໄອຄອນ "ກະດຸມ" ຂອງ SCOT (ກະດຸມສີເຫຼືອງ 4 ຮູ + ຕໍ່ໄໝ ເທິງພື້ນຂຽວມືດ); favicon.ico + apple-icon.png ຢູ່ໃນ app/ (file convention ຂອງ Next)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: TEXT.manifest.name,
    short_name: TEXT.manifest.shortName,
    description: TEXT.manifest.description,
    lang: "lo",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // ຄືກັບ token --color-bg ຂອງທີມມືດ (ທີມເລີ່ມຕົ້ນ)
    background_color: THEME_COLORS.dark,
    theme_color: THEME_COLORS.dark,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
