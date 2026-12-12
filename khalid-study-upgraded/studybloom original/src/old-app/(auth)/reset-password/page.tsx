import type { Metadata } from "next";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold text-text">Choose a new password</h1>
        <p className="text-muted">You will stay signed in after saving it.</p>
      </div>
      <ResetPasswordForm />
    </div>
  );
}
