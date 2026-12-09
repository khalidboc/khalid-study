import Link from 'next/link';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { PasswordRecoveryForm } from '@/components/password-recovery-form';

export default function ForgotPasswordPage() {
  return <main className="auth-screen"><section className="auth-card"><Link href="/" className="brand auth-card-brand"><span className="brand-mark">✿</span>Khalid Study</Link><div className="auth-icon"><KeyRound size={23}/></div><div className="eyebrow">ACCOUNT RECOVERY</div><h1>Forgot your password?</h1><p className="muted auth-intro">No worries. Enter the email address linked to your account and we’ll send you a reset link.</p><PasswordRecoveryForm mode="request"/><Link href="/" className="auth-back"><ArrowLeft size={14}/> Back to homepage</Link></section></main>;
}
