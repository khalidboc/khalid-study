'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, LoaderCircle, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase';

export function PasswordRecoveryForm({ mode }: { mode: 'request' | 'reset' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const supabase = createClient();
      if (mode === 'request') {
        const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` });
        if (requestError) throw requestError;
        setSuccess('If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.');
      } else {
        if (password.length < 8) throw new Error('Your new password must contain at least 8 characters.');
        if (password !== confirm) throw new Error('The passwords do not match.');
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setSuccess('Your password has been updated. You can now sign in with your new password.');
        window.setTimeout(() => { router.replace('/login'); router.refresh(); }, 1400);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Something went wrong. Please try again.';
      setError(message.toLowerCase().includes('supabase is not configured') ? 'The app is not connected to its database yet.' : message);
    } finally { setBusy(false); }
  }

  return <form className="auth-form" onSubmit={submit}>
    {mode === 'request' ? <div className="auth-field-wrap"><label className="label" htmlFor="recovery-email">Email address</label><div className="auth-input-wrap"><Mail size={17}/><input className="field auth-field" id="recovery-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div></div> : <>
      <div className="auth-field-wrap"><label className="label" htmlFor="new-password">New password</label><div className="auth-input-wrap"><input className="field auth-field" id="new-password" type={visible ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required/><button type="button" className="password-toggle" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></div>
      <div className="auth-field-wrap"><label className="label" htmlFor="confirm-password">Confirm new password</label><input className="field" id="confirm-password" type={visible ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Enter it again" required/></div>
    </>}
    {error && <div className="auth-alert error" role="alert">{error}</div>}
    {success && <div className="auth-alert success" role="status"><CheckCircle2 size={17}/>{success}</div>}
    <button className="btn auth-submit" disabled={busy || Boolean(success)}>{busy ? <><LoaderCircle size={17} className="spin"/> Please wait…</> : mode === 'request' ? 'Send reset link' : 'Update password'}</button>
    <p className="auth-switch"><Link href="/login"><ArrowLeft size={14}/> Back to sign in</Link></p>
  </form>;
}
