"use client";

import { useId, type ComponentProps } from "react";

// ComponentProps ລວມ ref (React 19) — ໃຫ້ໜ້າຟອມ focus ຊ່ອງໄດ້
type TextFieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: string; // ປ້າຍເຫັນຕະຫຼອດ (ບໍ່ໃຊ້ placeholder ແທນ)
  hint?: string;
  error?: string;
};

export function TextField({
  label,
  hint,
  error,
  className = "",
  ...rest
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base leading-[1.4] font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`h-12 rounded-button border-2 bg-card px-4 text-base text-fg ${
          error ? "border-destructive" : "border-border"
        } ${className}`}
        {...rest}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-muted-fg">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm font-semibold text-st-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}
