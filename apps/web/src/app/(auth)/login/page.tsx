'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLogin, useRedirectIfAuthenticated } from '@/hooks/use-auth';
import { usePageView } from '@/hooks/use-page-view';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEMO_PASSWORD = 'Password123!';
const DEMO_ACCOUNTS = [
  { label: 'ADMIN', email: 'admin@taskplatform.test' },
  { label: 'MANAGER', email: 'manager@taskplatform.test' },
  { label: 'MEMBER', email: 'member@taskplatform.test' },
  { label: 'MEMBER 2', email: 'member2@taskplatform.test' },
];

export default function LoginPage() {
  usePageView('login');
  useRedirectIfAuthenticated();

  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const errors: { email?: string; password?: string } = {};
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Format email tidak valid';
    if (password.length === 0) errors.password = 'Password wajib diisi';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    login.mutate({ email: email.trim(), password });
  };

  const errorMessage =
    login.error instanceof ApiError
      ? login.error.message
      : login.error
        ? 'Login gagal, silakan coba lagi.'
        : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Masuk</h2>
        <p className="text-sm text-slate-500">Gunakan akun demo atau akun yang sudah terdaftar.</p>
      </div>

      {errorMessage ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nama@taskplatform.test"
          value={email}
          error={fieldErrors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          error={fieldErrors.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" isLoading={login.isPending} className="w-full">
          Masuk
        </Button>
      </form>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Akun demo (password {DEMO_PASSWORD})</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => {
                setEmail(account.email);
                setPassword(DEMO_PASSWORD);
                setFieldErrors({});
              }}
              className={cn(
                'rounded-md border border-slate-200 bg-white px-2 py-1.5 text-left text-xs transition-colors hover:border-slate-400',
                email === account.email ? 'border-slate-900' : '',
              )}
            >
              <span className="block font-semibold text-slate-900">{account.label}</span>
              <span className="block truncate text-slate-500">{account.email}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-center text-sm text-slate-500">
        Belum punya akun?{' '}
        <Link href="/register" className="font-medium text-slate-900 hover:underline">
          Daftar di sini
        </Link>
      </p>
    </div>
  );
}
