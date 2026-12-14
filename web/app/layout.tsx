import type { Metadata, Viewport } from "next";
import { Noto_Sans_Lao } from "next/font/google";
import "./globals.css";
import { ThemeSync } from "@/components/ThemeSync";
import { TEXT } from "@/lib/text";
import { DEFAULT_THEME, THEME_COLORS, THEME_INIT_SCRIPT } from "@/lib/theme";

// ຟອນດຽວ ຫຼາຍນ້ຳໜັກ (variable) — ໂຫຼດຜ່ານ next/font ບໍ່ມີ request ໄປ Google ຕອນໃຊ້ງານ
const notoLao = Noto_Sans_Lao({
  subsets: ["lao", "latin"],
  variable: "--font-noto-lao",
  display: "swap",
});

// ຊື່ແທັບຕ່າງກັນຕໍ່ໜ້າ: "<ຊື່ໜ້າ> · Smart Box Finder" (ແຕ່ລະໜ້າຕັ້ງ metadata.title ຂອງຕົນເອງ)
// manifest (app/manifest.ts) ຖືກໃສ່ <link rel="manifest"> ໂດຍ Next ອັດຕະໂນມັດ
export const metadata: Metadata = {
  title: { default: TEXT.appName, template: `%s · ${TEXT.appName}` },
  description: TEXT.manifest.description,
  applicationName: TEXT.appName,
  // ໄອຄອນ apple/favicon ມາຈາກ file convention: app/apple-icon.png + app/favicon.ico (ໄອຄອນກະດຸມ SCOT)
};

// ບໍ່ປິດ zoom; viewport-fit=cover ສຳລັບ safe area
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME_COLORS[DEFAULT_THEME],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: script ດ້ານລຸ່ມອາດປ່ຽນ data-theme ກ່ອນ hydrate
    <html
      lang="lo"
      data-theme={DEFAULT_THEME}
      className={notoLao.variable}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="mx-auto min-h-dvh w-full max-w-120 md:max-w-none">
        {/* ພື້ນຫຼັງ R2: gradient + ລາຍໝີ່ ຈາງໆ ຢູ່ຫຼັງທຸກໜ້າ (ບັດ/ບັບເບິນທຶບ) */}
        <div className="sb-bgfx" aria-hidden="true" />
        <div className="sb-pat" aria-hidden="true" />
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
