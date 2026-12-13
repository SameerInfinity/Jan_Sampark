/** Dates are always shown in India Standard Time with en-IN conventions. */
const TZ = 'Asia/Kolkata';
const IST_OFFSET_MS = 330 * 60 * 1000;

type DateInput = string | number | Date | null | undefined;

const toDate = (d: DateInput) => (d === null || d === undefined || d === '' ? null : d instanceof Date ? d : new Date(d));

const dateFmt = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFmt = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
const weekdayFmt = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short' });
const numberFmt = new Intl.NumberFormat('en-IN');

export const fmtDate = (d: DateInput, fallback = '—') => {
  const v = toDate(d);
  return v ? dateFmt.format(v) : fallback;
};

export const fmtShortDate = (d: DateInput, fallback = '—') => {
  const v = toDate(d);
  return v ? shortDateFmt.format(v) : fallback;
};

export const fmtTime = (d: DateInput, fallback = '—') => {
  const v = toDate(d);
  return v ? timeFmt.format(v).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toLowerCase()}`) : fallback;
};

export const fmtDateTime = (d: DateInput, fallback = '—') => {
  const v = toDate(d);
  return v ? `${fmtDate(v)}, ${fmtTime(v)}` : fallback;
};

export const fmtWeekday = (d: DateInput) => {
  const v = toDate(d);
  return v ? weekdayFmt.format(v) : '';
};

export const fmtNumber = (n: number | null | undefined, fallback = '—') =>
  n === null || n === undefined || Number.isNaN(n) ? fallback : numberFmt.format(n);

export const fmtPercent = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n}%`);

export const fmtMoney = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `₹${numberFmt.format(n)}`);

/** 919876543210 → +91 98765 43210 */
export function fmtPhone(phone: string | null | undefined) {
  if (!phone) return '—';
  const m = /^91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}

export function fmtBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const DAY = 86400000;

/** "just now", "12 min ago", "3 h ago", "yesterday", "4 days ago", then the date. */
export function fmtRelative(d: DateInput) {
  const v = toDate(d);
  if (!v) return '—';
  const diff = Date.now() - v.getTime();
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < DAY) return `${Math.floor(diff / 3_600_000)} h ago`;
  if (diff < 2 * DAY) return 'yesterday';
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} days ago`;
  return fmtDate(v);
}

/** "Due in 3 days", "Due today", "Overdue by 2 days" */
export function fmtDue(dueAt: DateInput) {
  const v = toDate(dueAt);
  if (!v) return null;
  const days = Math.round((v.getTime() - Date.now()) / DAY);
  if (days > 1) return `Due in ${days} days`;
  if (days === 1) return 'Due tomorrow';
  if (days === 0) return v.getTime() >= Date.now() ? 'Due today' : 'Overdue today';
  const late = Math.abs(days);
  return `Overdue by ${late} ${late === 1 ? 'day' : 'days'}`;
}

/** UNDER_REVIEW → "Under review" */
export const humanize = (value: string | null | undefined) =>
  value ? value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ') : '';

export const plural = (n: number, one: string, many = `${one}s`) => `${fmtNumber(n)} ${n === 1 ? one : many}`;

// ── Form helpers: <input type="date"> and "datetime-local" in IST ──────────

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO → "YYYY-MM-DD" as seen in IST */
export function toDateInput(d: DateInput) {
  const v = toDate(d);
  if (!v) return '';
  const ist = new Date(v.getTime() + IST_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}`;
}

/** ISO → "YYYY-MM-DDTHH:mm" as seen in IST */
export function toDateTimeInput(d: DateInput) {
  const v = toDate(d);
  if (!v) return '';
  const ist = new Date(v.getTime() + IST_OFFSET_MS);
  return `${toDateInput(v)}T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
}

/** "YYYY-MM-DDTHH:mm" in IST → ISO string */
export const fromDateTimeInput = (value: string) => (value ? new Date(`${value}:00+05:30`).toISOString() : null);

/** "YYYY-MM-DD" + a clock time in IST → ISO string */
export const fromDateInput = (value: string, time = '00:00') => (value ? new Date(`${value}T${time}:00+05:30`).toISOString() : null);

/** Today in IST as "YYYY-MM-DD" */
export const todayInput = () => toDateInput(new Date());

export const addDaysInput = (value: string, days: number) => {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const initials = (name: string) =>
  name
    .replace(/^(Hon\.|Dr\.|Shri|Smt\.)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
