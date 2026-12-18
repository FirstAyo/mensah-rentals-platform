'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PasswordInput } from '../../components/password-input';

export function StaffSetupForm() {
  const token = useRef<string | null>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fragment = window.location.hash;
    if (!fragment) return;
    token.current = new URLSearchParams(fragment.slice(1)).get('token');
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname,
    );
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    setError('');
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = values.get('password');
    if (!token.current || !/^[A-Za-z0-9_-]{43}$/.test(token.current)) {
      setError('Open the setup link from your invitation or recovery message.');
      return;
    }
    if (
      typeof password !== 'string' ||
      password.length < 12 ||
      !/\S/.test(password)
    ) {
      setError('Enter a password with at least 12 characters.');
      return;
    }
    if (password !== values.get('confirm')) {
      setError('The passwords do not match.');
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const response = await fetch('/api/auth/staff-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, token: token.current }),
        redirect: 'error',
      });
      if (response.status !== 204) {
        setError(
          response.status === 400
            ? 'This setup link is invalid, expired, or already used.'
            : response.status === 429
              ? 'Too many attempts. Please wait and try again.'
              : 'Staff setup is temporarily unavailable. Please try again.',
        );
        return;
      }
      form.reset();
      token.current = null;
      setDone(true);
    } catch {
      setError('Could not contact the staff setup service. Please try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className="mt-6 space-y-3">
        <p role="status">Your password was set successfully.</p>
        <Link href="/login" className="font-semibold underline">
          Continue to staff sign-in
        </Link>
      </div>
    );
  const input =
    'min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';
  return (
    <form onSubmit={submit} className="mt-6 space-y-4" aria-busy={busy}>
      <div>
        <label
          className="mb-1 block text-sm font-medium"
          htmlFor="setup-password"
        >
          New password
        </label>
        <PasswordInput
          className={input}
          id="setup-password"
          label="New password"
          minLength={12}
          maxLength={128}
          required
          autoComplete="new-password"
          name="password"
        />
      </div>
      <div>
        <label
          className="mb-1 block text-sm font-medium"
          htmlFor="setup-confirm"
        >
          Confirm password
        </label>
        <PasswordInput
          className={input}
          id="setup-confirm"
          label="Confirm password"
          minLength={12}
          maxLength={128}
          required
          autoComplete="new-password"
          name="confirm"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      <button
        disabled={busy}
        type="submit"
        className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60"
      >
        {busy ? 'Saving password…' : 'Save password'}
      </button>
    </form>
  );
}
