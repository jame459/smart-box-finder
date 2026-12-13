import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonClass, type ButtonVariant } from "@/components/ui/Button";

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: ButtonVariant };

// ລິ້ງໜ້າຕາຄືປຸ່ມ (ຂະໜາດ ≥ 48 px ເທົ່າ Button)
export function LinkButton({
  variant = "primary",
  className = "",
  ...rest
}: LinkButtonProps) {
  return <Link className={buttonClass(variant, className)} {...rest} />;
}
