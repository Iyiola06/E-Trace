'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

const field =
  'w-full rounded-xl bg-[var(--bg-raised)] px-4 py-3.5 text-[16px] text-[var(--text-primary)] border border-transparent focus:border-[var(--focus-ring)] outline-none';

export function LoginForm() {
  const params = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong.');
        return;
      }
      const next = params.get('next');
      // Full navigation so the workspace re-hydrates from the server as this user.
      window.location.assign(next && next.startsWith('/') && !next.startsWith('//') ? next : '/overview');
    } catch {
      setError('Network error. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] px-4">
      <div className="w-full max-w-[400px]">
        <Link href="/" className="flex justify-center items-center gap-2 mb-8 text-[22px] font-semibold tracking-tight">
          <span aria-hidden="true" className="flex flex-col gap-[3px]">
            <span className="block h-[2.5px] w-3 bg-[var(--accent-verified)] rounded-sm" />
            <span className="block h-[2.5px] w-4 bg-[var(--text-primary)] rounded-sm" />
            <span className="block h-[2.5px] w-5 bg-[var(--text-muted)] rounded-sm" />
          </span>
          E-TRACE
        </Link>
        <form onSubmit={submit} className="surface-card rounded-[24px] p-7 space-y-4">
          <h1 className="text-[26px] font-semibold tracking-tight">
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </h1>
          {mode === 'register' && (
            <input
              aria-label="Full name"
              placeholder="Full name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
          )}
          <input
            aria-label="Email"
            type="email"
            placeholder="Email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
          />
          <input
            aria-label="Password"
            type="password"
            placeholder={mode === 'register' ? 'Password (10+ characters)' : 'Password'}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
          />
          {error && (
            <p role="alert" className="text-[14px] text-[var(--accent-critical)]">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[var(--accent-verified)] py-3.5 text-[16px] font-semibold disabled:opacity-50"
          >
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="w-full text-[14px] text-[var(--accent-evidence)]"
          >
            {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </button>
          {mode === 'register' && (
            <p className="text-[12px] text-[var(--text-muted)] text-center">
              The first account becomes the administrator. Others start with read-only access until promoted.
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
