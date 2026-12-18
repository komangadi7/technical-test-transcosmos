'use client';

import { Role } from '@task-platform/shared';
import { useState, type ReactNode } from 'react';
import { MobileNav } from '@/components/layout/mobile-nav';
import { Navbar } from '@/components/layout/navbar';
import { useLogout, useRequireAuth } from '@/hooks/use-auth';

function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-sm text-slate-500">
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700"
      />
      {label}
    </div>
  );
}

/**
 * Layout halaman terproteksi: menunggu sesi (GET /auth/me), redirect ke /login bila belum login,
 * lalu menampilkan navbar + konten.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useRequireAuth();
  const logout = useLogout();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (isPending) return <FullPageLoader label="Memeriksa sesi…" />;
  if (!user) return <FullPageLoader label="Mengarahkan ke halaman login…" />;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        user={user}
        onLogout={() => logout.mutate()}
        isLoggingOut={logout.isPending}
        onOpenMobileNav={() => setMobileNavOpen(true)}
      />
      <MobileNav
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        isAdmin={user.role === Role.ADMIN}
        onLogout={() => logout.mutate()}
      />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
