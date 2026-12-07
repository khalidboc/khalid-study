"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { friendlyAuthError } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { forgotPasswordSchema, type ForgotPasswordInput, type ForgotPasswordOutput } from "@/lib/validation";

export function ForgotPasswordForm() {
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput, unknown, ForgotPasswordOutput>({ resolver: zodResolver(forgotPasswordSchema) });

  async function onSubmit({ email }: ForgotPasswordOutput) {
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    // Only surface rate limiting. Any other outcome looks identical, so the form cannot be
    // used to discover which email addresses have accounts.
    if (error && (error.status === 429 || error.code?.includes("rate_limit"))) {
      setError("root", { message: friendlyAuthError(error) });
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-6 text-center shadow-card" role="status">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-mint">
          <MailCheck className="size-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-semibold text-text">Check your email</h2>
        <p className="text-sm text-muted">If an account exists for that address, a reset link is on its way.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {errors.root && (
        <p role="alert" className="rounded-xl bg-coral-soft px-4 py-3 text-sm text-coral">
          {errors.root.message}
        </p>
      )}
      <TextField
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
        Send reset link
      </Button>
    </form>
  );
}
