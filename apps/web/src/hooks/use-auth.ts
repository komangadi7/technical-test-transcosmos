'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { api, ApiError } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import type { User } from '@/types/api';

export const ME_QUERY_KEY = ['auth', 'me'] as const;

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

/** Profil user yang sedang login; 401 dipetakan ke `null` (belum login, bukan error). */
export function useMe() {
  return useQuery<User | null>({
    queryKey: ME_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await api.get<{ user: User }>('/auth/me');
        return res.user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: LoginInput) => api.post<{ user: User }>('/auth/login', input),
    onSuccess: (res) => {
      queryClient.setQueryData(ME_QUERY_KEY, res.user);
      trackEvent('auth.logged_in', { role: res.user.role });
      router.replace('/dashboard');
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: RegisterInput) => api.post<{ user: User }>('/auth/register', input),
    onSuccess: (res) => {
      queryClient.setQueryData(ME_QUERY_KEY, res.user);
      trackEvent('auth.registered', { role: res.user.role });
      router.replace('/dashboard');
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => api.post<{ success: boolean }>('/auth/logout'),
    onSuccess: () => {
      trackEvent('auth.logged_out');
      queryClient.clear();
      router.replace('/login');
    },
    onError: () => {
      // Sesi lokal tetap dibersihkan walau request logout gagal (mis. token sudah kedaluwarsa).
      queryClient.clear();
      router.replace('/login');
    },
  });
}

/**
 * Guard halaman terproteksi: redirect ke /login bila belum ada sesi.
 * Mengembalikan query `useMe()` agar halaman bisa memakai `data` (user).
 */
export function useRequireAuth() {
  const router = useRouter();
  const query = useMe();

  useEffect(() => {
    if (!query.isPending && !query.data) router.replace('/login');
  }, [query.isPending, query.data, router]);

  return query;
}

/** Redirect ke /dashboard bila sudah login (dipakai di halaman login/register). */
export function useRedirectIfAuthenticated(): void {
  const router = useRouter();
  const { data } = useMe();

  useEffect(() => {
    if (data) router.replace('/dashboard');
  }, [data, router]);
}
