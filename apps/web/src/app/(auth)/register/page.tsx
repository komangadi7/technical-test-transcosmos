'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRedirectIfAuthenticated, useRegister } from '@/hooks/use-auth';
import { usePageView } from '@/hooks/use-page-view';
import { ApiError } from '@/lib/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).+$/;

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function RegisterPage() {
  usePageView('register');
  useRedirectIfAuthenticated();

  const register = useRegister();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    const errors: FieldErrors = {};
    if (name.trim().length < 2) errors.name = 'Nama minimal 2 karakter';
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Format email tidak valid';
    if (password.length < 8) errors.password = 'Password minimal 8 karakter';
    else if (!PASSWORD_PATTERN.test(password)) errors.password = 'Password harus mengandung huruf dan angka';
    if (confirmPassword !== password) errors.confirmPassword = 'Konfirmasi password tidak sama';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    register.mutate({ name: name.trim(), email: email.trim(), password });
  };

  const errorMessage =
    register.error instanceof ApiError
      ? register.error.message
      : register.error
        ? 'Registrasi gagal, silakan coba lagi.'
        : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Daftar akun</h2>
        <p className="text-sm text-slate-500">Akun baru otomatis mendapat role MEMBER.</p>
      </div>

      {errorMessage ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Nama"
          name="name"
          autoComplete="name"
          placeholder="Nama lengkap"
          value={name}
          error={fieldErrors.name}
          onChange={(event) => setName(event.target.value)}
        />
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
          autoComplete="new-password"
          placeholder="Minimal 8 karakter, huruf + angka"
          value={password}
          error={fieldErrors.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          label="Konfirmasi password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Ulangi password"
          value={confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
        <Button type="submit" isLoading={register.isPending} className="w-full">
          Daftar
        </Button>
      </form>

      <p className="text-center text-sm text-slate-500">
        Sudah punya akun?{' '}
        <Link href="/login" className="font-medium text-slate-900 hover:underline">
          Masuk di sini
        </Link>
      </p>
    </div>
  );
}
