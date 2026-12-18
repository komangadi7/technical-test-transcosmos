import { redirect } from 'next/navigation';

/**
 * Halaman root — arahkan ke /dashboard.
 * TODO(phase-4): redirect ke /login bila belum ada sesi.
 */
export default function HomePage() {
  redirect('/dashboard');
}
