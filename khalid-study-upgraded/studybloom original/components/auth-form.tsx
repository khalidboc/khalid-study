
'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  LockKeyhole,
  UserRound,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { createClient } from '@/lib/supabase';

type AuthMode = 'login' | 'register';

function friendlyAuthError(error: unknown, mode: AuthMode): string {
  const value = error as {
    message?: string;
    status?: number;
    code?: string;
  } | null;

  const message = (value?.message || '').toLowerCase();
  const code = (value?.code || '').toLowerCase();

  if (message.includes('supabase is not configured')) {
    return 'Khalid Study is not connected to its database yet. Please contact the administrator.';
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'You appear to be offline. Check your internet connection and try again.';
  }

  if (
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('load failed') ||
    value?.status === 0
  ) {
    return 'We could not reach the server. Check your connection and try again.';
  }

  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'Please confirm your email address using the link sent to your inbox before signing in.';
  }

  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return 'That email and password combination does not match. Check your details or reset your password.';
  }

  if (code === 'user_already_exists' || message.includes('already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }

  if (code === 'weak_password' || message.includes('password should')) {
    return 'Choose a stronger password with at least 8 characters.';
  }

  if (code.includes('rate_limit') || value?.status === 429) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }

  if (code === 'signup_disabled' || message.includes('signups not allowed')) {
    return 'New account registration is temporarily unavailable.';
  }

  if (value?.status && value.status >= 500) {
    return 'Our server is having a moment. Please try again shortly.';
  }

  return mode === 'login'
    ? 'We could not sign you in. Please check your details and try again.'
    : 'We could not create your account. Please check your details and try again.';
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');

  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '').trim().toLowerCase();
    const enteredPassword = String(form.get('password') || '');

    try {
      const supabase = createClient();

      if (mode === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email,
          password: enteredPassword,
        });

        if (authError) throw authError;

        router.replace('/dashboard');
        router.refresh();
      } else {
        const { error: authError, data } = await supabase.auth.signUp({
          email,
          password: enteredPassword,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              full_name: String(form.get('full_name') || '').trim(),
            },
          },
        });

        if (authError) throw authError;

        if (data.session) {
          setMessage('Your account is ready. Taking you to your study space…');

          window.setTimeout(() => {
            router.replace('/dashboard');
            router.refresh();
          }, 900);
        } else {
          setPendingEmail(email);
        }
      }
    } catch (caught) {
      console.error('[Khalid Study authentication]', caught);
      setError(friendlyAuthError(caught, mode));
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!pendingEmail || resending) return;

    setResending(true);
    setError('');
    setMessage('');

    try {
      const supabase = createClient();

      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (resendError) throw resendError;

      setMessage('A new confirmation email has been sent. Please check your inbox.');
    } catch (caught) {
      console.error('[Khalid Study confirmation resend]', caught);
      setError(
        friendlyAuthError(caught, 'register') ||
        'We could not resend your confirmation email. Please try again.'
      );
    } finally {
      setResending(false);
    }
  }

  const passwordLength = password.length >= 8;

  if (mode === 'register' && pendingEmail) {
    return (
      <div className="auth-form" style={{ textAlign: 'center' }}>
        <div
          style={{
            width: 68,
            height: 68,
            margin: '0 auto 22px',
            borderRadius: 22,
            background: '#eee9ff',
            display: 'grid',
            placeItems: 'center',
            color: '#7658df',
          }}
        >
          <Mail size={30} />
        </div>

        <h2 style={{ fontSize: 25, marginBottom: 12 }}>
          Check your inbox!
        </h2>

        <p className="muted" style={{ fontSize: 14, lineHeight: 1.8 }}>
          We've created your account. Please open the confirmation link
          sent to:
        </p>

        <p style={{ fontWeight: 700, margin: '14px 0 20px', wordBreak: 'break-word' }}>
          {pendingEmail}
        </p>

        <div
          style={{
            background: '#f7f5ff',
            padding: 18,
            borderRadius: 14,
            fontSize: 13,
            color: '#68647c',
            lineHeight: 1.8,
            marginBottom: 20,
          }}
        >
          After confirming your email, you'll be able to sign in and
          access your personal study space.
        </div>

        {error && (
          <div className="auth-alert error" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="auth-alert success" role="status">
            {message}
          </div>
        )}

        <button
          type="button"
          className="btn auth-submit"
          onClick={resendConfirmation}
          disabled={resending}
        >
          {resending ? (
            <>
              <LoaderCircle size={17} className="spin" />
              Sending email…
            </>
          ) : (
            'Resend confirmation email'
          )}
        </button>

        <p className="auth-switch" style={{ marginTop: 22 }}>
          Already confirmed? <Link href="/login">Sign in</Link>
        </p>

        <p style={{ marginTop: 18 }}>
          <Link
            href="/register"
            className="auth-inline-link"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <ArrowLeft size={14} />
            Back to registration
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="auth-form">
      {mode === 'register' && (
        <div className="auth-field-wrap">
          <label className="label" htmlFor="full_name">
            Full name
          </label>

          <div className="auth-input-wrap">
            <UserRound size={17} aria-hidden="true" />
            <input
              className="field auth-field"
              id="full_name"
              name="full_name"
              placeholder="Enter your full name"
              autoComplete="name"
              required
              maxLength={80}
            />
          </div>
        </div>
      )}

      <div className="auth-field-wrap">
        <label className="label" htmlFor="email">
          Email address
        </label>

        <div className="auth-input-wrap">
          <Mail size={17} aria-hidden="true" />
          <input
            className="field auth-field"
            id="email"
            name="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
            maxLength={254}
          />
        </div>
      </div>

      <div className="auth-field-wrap">
        <div className="auth-label-row">
          <label className="label" htmlFor="password">
            Password
          </label>

          {mode === 'login' && (
            <Link className="auth-inline-link" href="/forgot-password">
              Forgot password?
            </Link>
          )}
        </div>

        <div className="auth-input-wrap">
          <LockKeyhole size={17} aria-hidden="true" />

          <input
            className="field auth-field"
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            placeholder={
              mode === 'register'
                ? 'Create a strong password'
                : 'Enter your password'
            }
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <Eye size={19} aria-hidden="true" />
            ) : (
              <EyeOff size={19} aria-hidden="true" />
            )}
          </button>
        </div>

        {mode === 'register' && (
          <div className="password-hint">
            <span className={passwordLength ? 'password-check passed' : 'password-check'}>
              <CheckCircle2 size={13} />
              At least 8 characters
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="auth-alert error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="auth-alert success" role="status">
          {message}
        </div>
      )}

      <button
        className="btn auth-submit"
        disabled={busy || (mode === 'register' && !passwordLength)}
        type="submit"
      >
        {busy ? (
          <>
            <LoaderCircle size={17} className="spin" />
            Please wait…
          </>
        ) : mode === 'login' ? (
          'Sign in to your account'
        ) : (
          'Create my free account'
        )}
      </button>

      <p className="auth-switch">
        {mode === 'login' ? (
          <>
            New to Khalid Study? <Link href="/register">Create an account</Link>
          </>
        ) : (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        )}
      </p>

      <p className="auth-legal">
        By continuing, you agree to use Khalid Study responsibly and keep your
        account details secure.
      </p>
    </form>
  );
}
