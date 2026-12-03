"use client";
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { inr, inrWords } from "@/lib/format";
import { cn } from "./ui";

export const inputClass =
  "min-h-11 w-full rounded-s border border-line-strong bg-sheet px-3 py-2.5 text-base text-ink placeholder:text-muted focus:border-ink focus:outline-none focus:ring-3 focus:ring-line aria-[invalid=true]:border-brick";

interface FieldProps { label: string; error?: string; hint?: ReactNode; className?: string; children: (a: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode }

/** Label, control, hint and inline error in one fixed arrangement, so every form lines up the same way. */
export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId();
  const desc = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children({ id, "aria-describedby": desc, "aria-invalid": error ? true : undefined })}
      {error ? <p id={`${id}-e`} role="alert" className="text-xs font-medium text-brick">{error}</p>
        : hint ? <p id={`${id}-h`} className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput({ className, ...p }, ref) {
  return <input ref={ref} {...p} className={cn(inputClass, className)} />;
});

export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function PasswordInput(p, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input ref={ref} {...p} type={show ? "text" : "password"} className={cn(inputClass, "pr-16")} />
      <button type="button" aria-pressed={show} onClick={() => setShow(!show)} className="absolute right-1 top-1 grid min-h-9 place-items-center px-3 text-xs font-semibold text-ink-2 underline">
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
});

/** ₹1,25,00,000 (one crore twenty-five lakh). Shown under any money field so a wrong zero is obvious. */
export const moneyHint = (n: number | undefined | null, suffix = "") =>
  n && n >= 1 ? <>{inr(n)} ({inrWords(n)}){suffix}</> : undefined;

export function Check({ children, error, ...p }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-sm">
        <input id={id} type="checkbox" {...p} aria-invalid={error ? true : undefined} className="mt-0.5 size-5 accent-[var(--cta)]" />
        <span>{children}</span>
      </label>
      {error && <p role="alert" className="text-xs font-medium text-brick">{error}</p>}
    </div>
  );
}
