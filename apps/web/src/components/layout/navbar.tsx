'use client';

import { Role } from '@task-platform/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, initials } from '@/lib/utils';
import type { User } from '@/types/api';

interface NavItem {
  href: string;
  label: string;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/tasks', label: 'Tasks' },
  { href: '/events', label: 'Events', adminOnly: true },
];

export interface NavbarProps {
  user: User;
  onLogout: () => void;
  isLoggingOut?: boolean;
  onOpenMobileNav: () => void;
}

export function Navbar({ user, onLogout, isLoggingOut = false, onOpenMobileNav }: NavbarProps) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === Role.ADMIN);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
            TP
          </span>
          <span className="hidden sm:inline">Task Platform</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700"
            >
              {initials(user.name)}
            </span>
            <div className="leading-tight">
              <p className="text-sm font-medium text-slate-900">{user.name}</p>
              <Badge tone={user.role === Role.ADMIN ? 'violet' : user.role === Role.MANAGER ? 'blue' : 'slate'}>
                {user.role}
              </Badge>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={onLogout} isLoading={isLoggingOut}>
            Logout
          </Button>

          <button
            type="button"
            aria-label="Buka menu navigasi"
            onClick={onOpenMobileNav}
            className="rounded-md border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
