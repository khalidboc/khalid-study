import { describe, expect, it } from "vitest";
import { formatHours, studyStreak, totalStudyMinutes } from "@/lib/dashboard-stats";
import { dateKey, daysUntil, defaultAcademicSession, greeting } from "@/lib/dates";

const LAGOS = "Africa/Lagos"; // UTC+1, no daylight saving

describe("dates in the student's time zone", () => {
  it("counts calendar days, not 24-hour blocks", () => {
    // 23:30 Lagos on 7 Dec vs 00:30 Lagos on 8 Dec: 1 calendar day apart despite being 1 hour apart.
    const now = new Date("2026-12-07T22:30:00Z"); // 23:30 Lagos
    const exam = new Date("2026-12-07T23:30:00Z"); // 00:30 Lagos, 8 Dec
    expect(daysUntil(exam, now, LAGOS)).toBe(1);
  });
  it("returns 0 for later today and counts across a month end", () => {
    const now = new Date("2026-12-07T08:00:00Z");
    expect(daysUntil(new Date("2026-12-07T15:00:00Z"), now, LAGOS)).toBe(0);
    expect(daysUntil(new Date("2027-01-03T09:00:00Z"), now, LAGOS)).toBe(27);
  });
  it("uses the student's zone for the date key", () => {
    expect(dateKey(new Date("2026-12-07T23:30:00Z"), LAGOS)).toBe("2026-12-08");
    expect(dateKey(new Date("2026-12-07T23:30:00Z"), "UTC")).toBe("2026-12-07");
  });
  it("greets by local hour", () => {
    expect(greeting(new Date("2026-12-07T06:00:00Z"), LAGOS)).toBe("Good morning");
    expect(greeting(new Date("2026-12-07T12:00:00Z"), LAGOS)).toBe("Good afternoon");
    expect(greeting(new Date("2026-12-07T20:00:00Z"), LAGOS)).toBe("Good evening");
  });
  it("picks the academic session by September rollover", () => {
    expect(defaultAcademicSession(new Date("2026-12-07T10:00:00Z"), LAGOS)).toBe("2026/2027");
    expect(defaultAcademicSession(new Date("2027-03-01T10:00:00Z"), LAGOS)).toBe("2026/2027");
    expect(defaultAcademicSession(new Date("2026-08-31T10:00:00Z"), LAGOS)).toBe("2025/2026");
  });
});

describe("dashboard stats", () => {
  const s = (start: string, end: string, done: boolean) => ({
    starts_at: start,
    ends_at: end,
    completed_at: done ? end : null,
  });

  it("sums only completed sessions", () => {
    const rows = [
      s("2026-12-01T10:00:00Z", "2026-12-01T11:30:00Z", true),
      s("2026-12-02T10:00:00Z", "2026-12-02T12:00:00Z", false),
    ];
    expect(totalStudyMinutes(rows)).toBe(90);
  });
  it("formats durations", () => {
    expect(formatHours(0)).toBe("0 h");
    expect(formatHours(45)).toBe("45 min");
    expect(formatHours(120)).toBe("2 h");
    expect(formatHours(135)).toBe("2 h 15 min");
  });
  it("computes a streak ending today", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    const rows = [
      s("2026-12-07T08:00:00Z", "2026-12-07T09:00:00Z", true),
      s("2026-12-06T08:00:00Z", "2026-12-06T09:00:00Z", true),
      s("2026-12-05T08:00:00Z", "2026-12-05T09:00:00Z", true),
      s("2026-12-03T08:00:00Z", "2026-12-03T09:00:00Z", true), // gap on the 4th
    ];
    expect(studyStreak(rows, now, LAGOS)).toBe(3);
  });
  it("keeps the streak alive when today has nothing yet but yesterday does", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    const rows = [s("2026-12-06T08:00:00Z", "2026-12-06T09:00:00Z", true)];
    expect(studyStreak(rows, now, LAGOS)).toBe(1);
  });
  it("is zero when the last completed session was two or more days ago, or none exist", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    expect(studyStreak([s("2026-12-05T08:00:00Z", "2026-12-05T09:00:00Z", true)], now, LAGOS)).toBe(0);
    expect(studyStreak([], now, LAGOS)).toBe(0);
  });
  it("ignores uncompleted sessions for the streak", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    expect(studyStreak([s("2026-12-07T08:00:00Z", "2026-12-07T09:00:00Z", false)], now, LAGOS)).toBe(0);
  });
});
