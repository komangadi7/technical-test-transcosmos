import type { EventStats } from '@/types/api';

export interface EventSummaryProps {
  stats: EventStats;
}

/** Ringkasan agregat event: total, unique user, per nama event, dan tren per hari. */
export function EventSummary({ stats }: EventSummaryProps) {
  const maxByName = Math.max(1, ...stats.byName.map((row) => row.count));
  const maxByDay = Math.max(1, ...stats.byDay.map((row) => row.count));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-1 lg:grid-cols-1">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total event</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">User unik</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.uniqueUsers}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Jenis event</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.byName.length}</p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Event per nama</h3>
        {stats.byName.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Belum ada data.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {stats.byName.map((row) => (
              <li key={row.eventName} className="text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-slate-600">{row.eventName}</span>
                  <span className="font-semibold text-slate-900">{row.count}</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                  <div
                    className="h-1.5 rounded-full bg-slate-800"
                    style={{ width: `${Math.round((row.count / maxByName) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Event per hari</h3>
        {stats.byDay.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Belum ada data.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {stats.byDay.slice(-10).map((row) => (
              <li key={row.date} className="flex items-center gap-3 text-xs">
                <span className="w-24 shrink-0 font-mono text-slate-600">{row.date}</span>
                <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                  <div
                    className="h-1.5 rounded-full bg-blue-500"
                    style={{ width: `${Math.round((row.count / maxByDay) * 100)}%` }}
                  />
                </div>
                <span className="w-8 text-right font-semibold text-slate-900">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
