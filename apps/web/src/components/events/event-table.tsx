import { Badge } from '@/components/ui/badge';
import { formatDateTime, shortId } from '@/lib/utils';
import type { EventRecord } from '@/types/api';

export interface EventTableProps {
  events: EventRecord[];
}

/** Tabel review event (khusus ADMIN). */
export function EventTable({ events }: EventTableProps) {
  if (events.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        Belum ada event yang cocok dengan filter.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-4 py-3">Waktu kejadian</th>
            <th scope="col" className="px-4 py-3">Event</th>
            <th scope="col" className="px-4 py-3">User</th>
            <th scope="col" className="px-4 py-3">Path</th>
            <th scope="col" className="px-4 py-3">Properti</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {events.map((event) => (
            <tr key={event.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(event.occurredAt)}</td>
              <td className="px-4 py-3">
                <Badge tone="violet">{event.eventName}</Badge>
              </td>
              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                {shortId(event.userId)}
              </td>
              <td className="max-w-[10rem] truncate px-4 py-3 text-slate-600" title={event.path ?? undefined}>
                {event.path ?? '—'}
              </td>
              <td className="max-w-xs px-4 py-3">
                <code className="block truncate rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                  {JSON.stringify(event.properties)}
                </code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
