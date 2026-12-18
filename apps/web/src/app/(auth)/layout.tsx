import type { ReactNode } from 'react';

/** Layout halaman auth (login/register): kartu terpusat. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Task Platform</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Technical Test · Transcosmos</h1>
          <p className="mt-1 text-sm text-slate-500">Manajemen task dengan RBAC, komentar, dan event tracking.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">{children}</div>
      </div>
    </div>
  );
}
