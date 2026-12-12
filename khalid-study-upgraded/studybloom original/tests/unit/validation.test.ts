import { describe, expect, it } from "vitest";
import { onboardingSchema, passwordSchema, registerSchema, sessionLabelSchema } from "@/lib/validation";

describe("passwordSchema", () => {
  it.each([
    ["short1", false],
    ["longbutnonumbers", false],
    ["12345678", false],
    ["goodpass1", true],
    ["x".repeat(73) + "1", false],
  ])("%s -> %s", (pw, ok) => {
    expect(passwordSchema.safeParse(pw).success).toBe(ok);
  });
});

describe("registerSchema", () => {
  const valid = { fullName: "Ada Obi", email: " ADA@Example.com ", password: "goodpass1", confirmPassword: "goodpass1" };
  it("normalises the email and accepts valid input", () => {
    const r = registerSchema.safeParse(valid);
    expect(r.success && r.data.email).toBe("ada@example.com");
  });
  it("rejects mismatched passwords on the confirm field", () => {
    const r = registerSchema.safeParse({ ...valid, confirmPassword: "different1" });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0].path).toEqual(["confirmPassword"]);
  });
  it("rejects an invalid email and a one-letter name", () => {
    expect(registerSchema.safeParse({ ...valid, email: "nope" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, fullName: "A" }).success).toBe(false);
  });
});

describe("sessionLabelSchema", () => {
  it.each([
    ["2026/2027", true],
    ["2026/2028", false],
    ["2026-2027", false],
    ["26/27", false],
  ])("%s -> %s", (v, ok) => {
    expect(sessionLabelSchema.safeParse(v).success).toBe(ok);
  });
});

describe("onboardingSchema", () => {
  const valid = {
    university: "Adekunle Ajasin University",
    faculty: "Science",
    department: "Computer Science",
    level: "400",
    session: "2026/2027",
    semester: "1",
    timezone: "Africa/Lagos",
  };
  it("converts level and semester to numbers", () => {
    const r = onboardingSchema.safeParse(valid);
    expect(r.success && [r.data.level, r.data.semester]).toEqual([400, 1]);
  });
  it("rejects a level outside the allowed set and a bogus time zone", () => {
    expect(onboardingSchema.safeParse({ ...valid, level: "450" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...valid, timezone: "Mars/Olympus" }).success).toBe(false);
  });
});
