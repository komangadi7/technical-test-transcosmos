/** Gabungkan className (filter nilai falsy). */
export const cn = (...classes: Array<string | false | null | undefined>): string =>
  classes.filter(Boolean).join(' ');

const parseDate = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value: string | null | undefined, locale = 'id-ID'): string => {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value: string | null | undefined, locale = 'id-ID'): string => {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** 'IN_PROGRESS' → 'In Progress' */
export const humanizeEnum = (value: string): string =>
  value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export const initials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
};

/** True bila dueDate sudah lewat (hari ini dihitung belum lewat) dan task belum DONE. */
export const isOverdue = (dueDate: string | null | undefined, status?: string): boolean => {
  if (!dueDate || status === 'DONE') return false;
  const date = parseDate(dueDate);
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date.getTime() < today.getTime();
};

/** ISO string → 'YYYY-MM-DD' untuk <input type="date">. */
export const toDateInputValue = (iso: string | null | undefined): string => {
  const date = parseDate(iso);
  return date ? date.toISOString().slice(0, 10) : '';
};

/** 'YYYY-MM-DD' (input date) → ISO string; siang hari agar tidak bergeser zona waktu. */
export const fromDateInputValue = (value: string): string | null => {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Potong id UUID untuk ditampilkan singkat: '00000000-…-000000000003' → '…000003'. */
export const shortId = (id: string | null | undefined): string => {
  if (!id) return '—';
  return id.length > 10 ? `…${id.slice(-6)}` : id;
};
