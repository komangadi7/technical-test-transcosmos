import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Task Platform',
  description: 'Technical test — task management platform with event tracking',
};

/**
 * Root layout.
 * TODO(phase-4): bungkus children dengan QueryProvider (TanStack Query).
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
