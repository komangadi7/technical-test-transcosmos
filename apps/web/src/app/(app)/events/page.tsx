'use client';

import { EVENT_NAMES, Role } from '@task-platform/shared';
import { useState } from 'react';
import { EventSummary } from '@/components/events/event-summary';
import { EventTable } from '@/components/events/event-table';
import { TaskPagination } from '@/components/tasks/task-pagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useMe } from '@/hooks/use-auth';
import { useEventStats, useEvents } from '@/hooks/use-events';
import { usePageView } from '@/hooks/use-page-view';
import { toErrorMessage } from '@/lib/api';

const PAGE_SIZE = 20;

const toIsoStart = (date: string): string | undefined =>
  date ? new Date(`${date}T00:00:00`).toISOString() : undefined;
const toIsoEnd = (date: string): string | undefined =>
  date ? new Date(`${date}T23:59:59`).toISOString() : undefined;

/** Event Explorer (ADMIN): ringkasan agregat + tabel event dengan filter. */
export default function EventsPage() {
  usePageView('events');
  const { data: user, isPending: userPending } = useMe();
  const isAdmin = user?.role === Role.ADMIN;

  const [eventName, setEventName] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const baseQuery = {
    eventName: eventName || undefined,
    from: toIsoStart(from),
    to: toIsoEnd(to),
  };

  const eventsQuery = useEvents({ ...baseQuery, page, limit: PAGE_SIZE }, { enabled: isAdmin });
  const statsQuery = useEventStats(baseQuery, { enabled: isAdmin });

  if (userPending) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Memeriksa akses…
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Akses ditolak</h1>
        <p className="mt-1 text-sm text-slate-500">
          Event Explorer hanya untuk role ADMIN. Login sebagai <code>admin@taskplatform.test</code> untuk melihat
          event tracking.
        </p>
      </div>
    );
  }

  const hasFilter = Boolean(eventName || from || to);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Event Explorer</h1>
        <p className="text-sm text-slate-500">
          Review event tracking yang tersimpan di MongoDB (khusus ADMIN). Sumber: <code>POST /api/events</code>.
        </p>
      </div>

      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Nama event"
          name="eventName"
          value={eventName}
          onChange={(event) => {
            setEventName(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Semua event</option>
          {EVENT_NAMES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>

        <Input
          label="Dari tanggal"
          name="from"
          type="date"
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
            setPage(1);
          }}
        />

        <Input
          label="Sampai tanggal"
          name="to"
          type="date"
          value={to}
          onChange={(event) => {
            setTo(event.target.value);
            setPage(1);
          }}
        />

        <div className="flex items-end">
          <Button
            variant="ghost"
            size="sm"
            disabled={!hasFilter}
            onClick={() => {
              setEventName('');
              setFrom('');
              setTo('');
              setPage(1);
            }}
          >
            Reset filter
          </Button>
        </div>
      </div>

      {statsQuery.isError || eventsQuery.isError ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {toErrorMessage(statsQuery.error ?? eventsQuery.error, 'Gagal memuat event.')}
        </div>
      ) : null}

      {statsQuery.data ? (
        <EventSummary stats={statsQuery.data} />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Memuat ringkasan…
        </div>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-900">Daftar event</h2>
        {eventsQuery.isPending ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Memuat event…
          </div>
        ) : (
          <EventTable events={eventsQuery.data?.data ?? []} />
        )}
        {eventsQuery.data?.meta ? (
          <TaskPagination
            meta={eventsQuery.data.meta}
            onPageChange={setPage}
            isFetching={eventsQuery.isFetching}
          />
        ) : null}
      </section>
    </div>
  );
}
