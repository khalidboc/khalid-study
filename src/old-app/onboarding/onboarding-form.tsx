"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";
import { LEVELS, onboardingSchema, type OnboardingInput, type OnboardingOutput } from "@/lib/validation";

export function OnboardingForm({ userId, defaultSession }: { userId: string; defaultSession: string }) {
  const router = useRouter();
  const [zones, setZones] = useState<string[]>(["Africa/Lagos"]);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingInput, unknown, OnboardingOutput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { session: defaultSession, timezone: "Africa/Lagos", level: undefined, semester: undefined },
  });

  // Full time-zone list is browser-provided, so load it after mount to keep server and client markup identical.
  useEffect(() => {
    try {
      setZones(Intl.supportedValuesOf("timeZone"));
    } catch {
      // Older browsers: keep the single default.
    }
  }, []);

  useEffect(() => {
    try {
      const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (local && zones.includes(local)) setValue("timezone", local);
    } catch {
      // Keep the default.
    }
  }, [zones, setValue]);

  async function onSubmit(v: OnboardingOutput) {
    // RLS limits this update to the signed-in student's own profile row.
    const { error } = await createClient()
      .from("profiles")
      .update({
        university_name: v.university,
        faculty: v.faculty,
        department: v.department,
        level: v.level,
        current_session: v.session,
        current_semester: v.semester,
        timezone: v.timezone,
      })
      .eq("id", userId);
    if (error) {
      setError("root", { message: "We could not save your details. Please check them and try again." });
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7"
    >
      {errors.root && (
        <p role="alert" className="rounded-xl bg-coral-soft px-4 py-3 text-sm text-coral">
          {errors.root.message}
        </p>
      )}
      <TextField label="University" autoComplete="organization" error={errors.university?.message} {...register("university")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Faculty" error={errors.faculty?.message} {...register("faculty")} />
        <TextField label="Department" error={errors.department?.message} {...register("department")} />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <SelectField label="Level" defaultValue="" error={errors.level?.message} {...register("level")}>
          <option value="" disabled>
            Select
          </option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {l} level
            </option>
          ))}
        </SelectField>
        <TextField
          label="Academic session"
          placeholder="2026/2027"
          inputMode="numeric"
          error={errors.session?.message}
          {...register("session")}
        />
        <SelectField label="Semester" defaultValue="" error={errors.semester?.message} {...register("semester")}>
          <option value="" disabled>
            Select
          </option>
          <option value="1">First semester</option>
          <option value="2">Second semester</option>
        </SelectField>
      </div>
      <SelectField
        label="Time zone"
        hint="Used for your timetable, reminders and exam countdowns."
        error={errors.timezone?.message}
        {...register("timezone")}
      >
        {zones.map((z) => (
          <option key={z} value={z}>
            {z.replaceAll("_", " ")}
          </option>
        ))}
      </SelectField>
      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={isSubmitting}>
        Continue to dashboard
      </Button>
    </form>
  );
}
