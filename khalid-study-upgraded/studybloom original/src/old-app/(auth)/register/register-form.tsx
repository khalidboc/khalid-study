"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { friendlyAuthError } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { registerSchema, type RegisterInput, type RegisterOutput } from "@/lib/validation";

export function RegisterForm() {
  const router = useRouter();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput, unknown, RegisterOutput>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterOutput) {
    const { data, error } = await createClient().auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    });
    if (error) {
      setError("root", { message: friendlyAuthError(error) });
      return;
    }
    if (data.session) {
      // Email confirmation is switched off in Supabase: the student is already signed in.
      router.replace("/onboarding");
      router.refresh();
      return;
    }
    setSentTo(values.email);
  }

  if (sentTo) {
    return (
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-6 text-center shadow-card" role="status">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-mint">
          <MailCheck className="size-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-semibold text-text">Check your email</h2>
        <p className="text-sm text-muted">
          If this address can be used, a confirmation link is on its way to <strong className="text-text">{sentTo}</strong>.
          Open it to finish setting up your account.
        </p>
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
      <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
      <TextField
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <PasswordField
        label="Password"
        autoComplete="new-password"
        hint="At least 8 characters, with a letter and a number."
        error={errors.password?.message}
        {...register("password")}
      />
      <PasswordField
        label="Confirm password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
        Create account
      </Button>
    </form>
  );
}
