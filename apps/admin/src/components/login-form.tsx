'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  staffLoginSchema,
  type StaffLoginInput,
} from '@mensah-rentals/validation';
import { LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { PasswordInput } from './password-input';

const GENERIC_LOGIN_ERROR = 'Unable to sign in with those credentials.';

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<StaffLoginInput>({ resolver: zodResolver(staffLoginSchema) });

  const onSubmit = handleSubmit(async (input) => {
    setServerError(null);
    const response = await fetch('/api/auth/login', {
      body: JSON.stringify(input),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });

    if (!response.ok) {
      setServerError(
        response.status === 503
          ? 'The Admin API is temporarily unavailable. Please try again shortly.'
          : GENERIC_LOGIN_ERROR,
      );
      return;
    }

    queryClient.clear();
    router.replace('/');
    router.refresh();
  });

  return (
    <form className="mt-8 space-y-5" noValidate onSubmit={onSubmit}>
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="email">
          Email address
        </label>
        <input
          aria-describedby={errors.email ? 'email-error' : undefined}
          aria-invalid={Boolean(errors.email)}
          autoComplete="username"
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:ring-2 focus:ring-ring"
          id="email"
          placeholder="staff@example.com"
          type="email"
          {...register('email')}
        />
        {errors.email ? (
          <p className="mt-2 text-sm text-rose-400" id="email-error">
            Enter a valid staff email address.
          </p>
        ) : null}
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="password">
          Password
        </label>
        <PasswordInput
          label="Password"
          aria-describedby={errors.password ? 'password-error' : undefined}
          aria-invalid={Boolean(errors.password)}
          autoComplete="current-password"
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition focus:ring-2 focus:ring-ring"
          id="password"
          {...register('password')}
        />
        {errors.password ? (
          <p className="mt-2 text-sm text-rose-400" id="password-error">
            Enter your password.
          </p>
        ) : null}
      </div>

      {serverError ? (
        <p
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          role="alert"
        >
          {serverError}
        </p>
      ) : null}

      <button
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60"
        disabled={isSubmitting}
        type="submit"
      >
        <LockKeyhole aria-hidden="true" size={18} />
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
