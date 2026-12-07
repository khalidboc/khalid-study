"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";

type BaseProps = { label: string; error?: string; hint?: string };

const control =
  "h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-[15px] text-text " +
  "placeholder:text-muted/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 " +
  "disabled:opacity-60";

function Shell({
  id,
  label,
  error,
  hint,
  children,
}: BaseProps & { id: string; children: React.ReactNode }) {
  const descId = `${id}-desc`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={descId} role={error ? "alert" : undefined} className={cn("text-sm", error ? "text-coral" : "text-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string) {
  return error || hint ? `${id}-desc` : undefined;
}

export function TextField({ label, error, hint, className, id, ...props }: BaseProps & React.ComponentProps<"input">) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <Shell id={inputId} label={label} error={error} hint={hint}>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, error, hint)}
        className={cn(control, error && "border-coral", className)}
        {...props}
      />
    </Shell>
  );
}

export function PasswordField({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: BaseProps & Omit<React.ComponentProps<"input">, "type">) {
  const auto = useId();
  const inputId = id ?? auto;
  const [visible, setVisible] = useState(false);
  return (
    <Shell id={inputId} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, error, hint)}
          className={cn(control, "pr-11", error && "border-coral", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted hover:text-text"
        >
          {visible ? <EyeOff className="size-4.5" aria-hidden="true" /> : <Eye className="size-4.5" aria-hidden="true" />}
        </button>
      </div>
    </Shell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  id,
  className,
  children,
  ...props
}: BaseProps & React.ComponentProps<"select">) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <Shell id={selectId} label={label} error={error} hint={hint}>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(selectId, error, hint)}
        className={cn(control, "appearance-none bg-no-repeat pr-9", error && "border-coral", className)}
        {...props}
      >
        {children}
      </select>
    </Shell>
  );
}
