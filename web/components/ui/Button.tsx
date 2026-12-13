import { Loader } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "destructive";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary",
  // ແບບມີຂອບ (outline): ພື້ນ card + ຂອບ border 2 px + ຕົວອັກສອນ fg — ຂອບ ≥ 3:1 ທັງເທິງພື້ນປຸ່ມ ແລະ ພື້ນຫຼັງ ທັງ 2 ທີມ
  // (ຮອບ 4: ແທນພື້ນ secondary ເຂັ້ມ ທີ່ຂອບມີ contrast ຕ່ຳ 2.37 / 2.16)
  secondary: "border-2 border-border bg-card text-fg",
  destructive: "bg-destructive text-on-destructive",
};

// class ຂອງປຸ່ມ (ໃຊ້ຮ່ວມກັບ LinkButton ໃຫ້ໜ້າຕາຄືກັນ)
export function buttonClass(variant: ButtonVariant, extra = ""): string {
  return `sb-press inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-button px-6 text-base leading-[1.4] font-semibold disabled:cursor-not-allowed disabled:border-2 disabled:border-border disabled:bg-muted disabled:text-muted-fg ${VARIANT_CLASSES[variant]} ${extra}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  // ກຳລັງເຮັດວຽກ: ກົດຊ້ຳບໍ່ໄດ້ + aria-busy
  loading?: boolean;
};

export function Button({
  variant = "primary",
  loading = false,
  disabled,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, className)}
      {...rest}
    >
      {loading ? (
        <Loader aria-hidden="true" className="size-5 animate-spin" />
      ) : null}
      {children}
    </button>
  );
}
