import { eyeColorVar, STATUS_META, type MascotEye } from "@/lib/statusMeta";

// Mascot "ກ່ອງນ້ອຍ" — placeholder ຮູບຊົງເລຂາຄະນິດເທົ່ານັ້ນ (ບໍ່ແມ່ນການອອກແບບຕົວລະຄອນ)
// ຮູບແທ້ (F1) ຕ້ອງໃຊ້ fill="var(--mascot-eye)" ກັບຕາ ແລະ ຮັກສາ props ເດີມ
// ກົດ: ຕ້ອງມີຂໍ້ຄວາມຂ້າງໆສະເໝີ — mascot ບໍ່ແທນຂໍ້ຄວາມສະຖານະ

const SIZES = { xs: 32, sm: 48, md: 96, lg: 160 } as const;

type MascotProps = {
  eye: MascotEye;
  size: keyof typeof SIZES;
  className?: string;
};

export function Mascot({ eye, size, className = "" }: MascotProps) {
  const px = SIZES[size];
  const blink =
    eye !== "happy" && eye !== "neutral" && STATUS_META[eye].blink;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={px}
      height={px}
      viewBox="0 0 96 96"
      className={`shrink-0 ${className}`}
      style={{ ["--mascot-eye" as string]: eyeColorVar(eye) }}
    >
      <rect
        x="8"
        y="14"
        width="80"
        height="72"
        rx="18"
        className="fill-card stroke-border"
        strokeWidth="4"
      />
      <rect x="8" y="30" width="80" height="4" className="fill-border" />
      <circle
        cx="34"
        cy="58"
        r="9"
        fill="var(--mascot-eye)"
        className={blink ? "sb-blink" : undefined}
      />
      <circle
        cx="62"
        cy="58"
        r="9"
        fill="var(--mascot-eye)"
        className={blink ? "sb-blink" : undefined}
      />
    </svg>
  );
}
