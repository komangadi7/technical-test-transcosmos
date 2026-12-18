'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
  onLogout: () => void;
}

/** Drawer navigasi untuk layar kecil. */
export function MobileNav({ open, onClose, isAdmin, onLogout }: MobileNavProps) {
  const pathname = usePathname();
  if (!open) return null;

  const items = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/tasks', label: 'Tasks' },
    ...(isAdmin ? [{ href: '/events', label: 'Events' }] : []),
  ];

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/40 md:hidden" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu navigasi"
        className="absolute right-0 top-0 h-full w-64 bg-white p-4 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="font-semibold text-slate-900">Menu</p>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Navigasi mobile">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'rounded-md px-3 py-2 text-sm font-medium',
                  active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => {
              onClose();
              onLogout();
            }}
          >
            Logout
          </Button>
        </div>
      </div>
    </div>
  );
}
