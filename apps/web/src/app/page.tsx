import { redirect } from 'next/navigation';

/**
 * Halaman root — arahkan ke /dashboard.
 * Bila belum ada sesi, layout (app) yang akan redirect ke /login (lihat useRequireAuth).
 */
export default function HomePage() {
  redirect('/dashboard');
}
