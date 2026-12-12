import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { PasswordRecoveryForm } from '@/components/password-recovery-form';

export default function ResetPasswordPage() {
  return <main className="auth-screen"><section className="auth-card"><Link href="/" className="brand auth-card-brand"><span className="brand-mark">✿</span>Khalid Study</Link><div className="auth-icon"><KeyRound size={23}/></div><div className="eyebrow">SECURE YOUR ACCOUNT</div><h1>Choose a new password.</h1><p className="muted auth-intro">Create a new password with at least 8 characters. You’ll be able to sign in with it right away.</p><PasswordRecoveryForm mode="reset"/></section></main>;
}
