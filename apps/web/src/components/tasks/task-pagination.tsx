'use client';

import { Button } from '@/components/ui/button';
import type { PageMeta } from '@/types/api';

export interface TaskPaginationProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  isFetching?: boolean;
}

export function TaskPagination({ meta, onPageChange, isFetching = false }: TaskPaginationProps) {
  return (
    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-xs text-slate-500">
        Halaman {meta.totalPages === 0 ? 0 : meta.page} dari {meta.totalPages} · total {meta.total} data
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={!meta.hasPreviousPage || isFetching}
          onClick={() => onPageChange(meta.page - 1)}
        >
          ← Sebelumnya
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!meta.hasNextPage || isFetching}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Berikutnya →
        </Button>
      </div>
    </div>
  );
}
