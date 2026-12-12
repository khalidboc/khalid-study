
import { z } from "zod";

// These rules mirror the CHECK constraints in supabase/migrations/0001_schema.sql.
// The database is the final authority; this gives people fast, readable feedback.

export const LEVELS = ["100", "200", "300", "400", "500", "600", "700"] as const;

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Zod 3-compatible email validation
const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

const passwordsMatch = (d: {
  password: string;
  confirmPassword: string;
}) => d.password === d.confirmPassword;

const mismatch = {
  path: ["confirmPassword"],
  message: "Passwords do not match",
};

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name")
      .max(120, "Use 120 characters or fewer"),
    email,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine(passwordsMatch, mismatch);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine(passwordsMatch, mismatch);

export const sessionLabelSchema = z
  .string()
  .trim()
  .regex(/^\d{4}\/\d{4}$/, "Use the format 2026/2027")
  .refine((v) => {
    const [a, b] = v.split("/").map(Number);
    return b === a + 1;
  }, "The two years must be consecutive, for example 2026/2027");

const requiredText = (label: string) =>
  z
    .string()
    .trim()
    .min(2, `Enter your ${label}`)
    .max(200, "Use 200 characters or fewer");

export const onboardingSchema = z.object({
  university: requiredText("university"),
  faculty: requiredText("faculty"),
  department: requiredText("department"),
  level: z
    .enum(LEVELS, {
      required_error: "Choose your level",
      invalid_type_error: "Choose your level",
    })
    .transform(Number),
  session: sessionLabelSchema,
  semester: z
    .enum(["1", "2"], {
      required_error: "Choose a semester",
      invalid_type_error: "Choose a semester",
    })
    .transform(Number),
  timezone: z.string().refine(isValidTimeZone, "Choose a valid time zone"),
});

export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterOutput = z.output<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type LoginOutput = z.output<typeof loginSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ForgotPasswordOutput = z.output<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;
export type ResetPasswordOutput = z.output<typeof resetPasswordSchema>;
export type OnboardingInput = z.input<typeof onboardingSchema>;
export type OnboardingOutput = z.output<typeof onboardingSchema>;
