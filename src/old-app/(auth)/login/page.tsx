import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/lib/safe-redirect";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold text-text">Welcome back</h1>
        <p className="text-muted">Log in to pick up where you left off.</p>
      </div>
      {params.error === "link" && (
        <p role="alert" className="rounded-xl bg-coral-soft px-4 py-3 text-sm text-coral">
          That link is invalid or has expired. Please request a new one.
        </p>
      )}
      <LoginForm next={safeNext(params.next)} />
      <p className="text-center text-sm text-muted">
        New to StudyBloom?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
