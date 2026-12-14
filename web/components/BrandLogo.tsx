// โลโก้ "SCOT" (แบรนด์) — 2 ไฟล์ตามธีม (public/brand/scot-logo-light|dark .webp + .png สำรอง; ແກ້ບໍ່ໄດ້)
// ສະຫຼັບດ້ວຍ CSS ຕາມ [data-theme] (ເບິ່ງ .sb-logo-* ໃນ globals.css) ບໍ່ຕ້ອງລໍ JS → ບໍ່ກະພິບ ແລະ ປ່ຽນທັນທີເມື່ອສະຫຼັບທີມ
// a11y: ຊື່ "SCOT" ຢູ່ທີ່ role="img" ຂອງຕົວຫໍ່ ອັນດຽວ; ຮູບຂ້າງໃນ alt="" + aria-hidden (ຮູບທີ່ຖືກເຊື່ອງ display:none ອີກ ບໍ່ຖືກອ່ານຊ້ຳ)
// ຕັ້ງ width/height ກັນ layout ຂະຍັບ (CLS); ຊື່ແອັບ/ຊື່ Agent ບໍ່ປ່ຽນ
const RATIO = 365 / 640;

// decorative: ໂລໂກ້ຊ້ຳໃນໜ້າດຽວ (ເຊັ່ນ ໜ້າແຊັດວ່າງ ທີ່ sidebar ມີໂລໂກ້ແລ້ວ) → ບໍ່ອ່ານຊື່ຊ້ຳ
export function BrandLogo({
  width,
  className = "",
  decorative = false,
}: {
  width: number;
  className?: string;
  decorative?: boolean;
}) {
  const height = Math.round(width * RATIO);
  return (
    <span
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "SCOT" })}
      className={`shrink-0 leading-none ${className}`}>
      {(["light", "dark"] as const).map((t) => (
        <picture key={t} className={`sb-logo sb-logo-${t}`}>
          <source srcSet={`/brand/scot-logo-${t}.webp`} type="image/webp" />
          <img
            src={`/brand/scot-logo-${t}.png`}
            alt=""
            aria-hidden="true"
            width={width}
            height={height}
            decoding="async"
            style={{ width, height, maxWidth: "none" }}
            data-brand-logo={t}
          />
        </picture>
      ))}
    </span>
  );
}
