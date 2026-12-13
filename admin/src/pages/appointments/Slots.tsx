import { useMemo, useState, type FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CalendarPlus, CirclePause, CirclePlay, MapPin, Pencil, Trash2 } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useFieldErrors, useOffice, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { addDaysInput, fmtDate, fmtNumber, fmtShortDate, fmtTime, fmtWeekday, fromDateInput, plural, toDateInput, toDateTimeInput, todayInput } from '@/lib/format';
import type { Slot } from '@/lib/types';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FieldError,
  Input,
  MenuItem,
  MenuSeparator,
  PageHeader,
  Popover,
  Skeleton,
  cx,
  useToast,
} from '@/components/ui';
import { FilterBar } from '@/components/domain';

const DAY_MS = 86_400_000;
const IST_MS = 330 * 60_000;
/** Monday first, as on an office wall calendar. Values are JS weekdays (Sunday = 0). */
const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

/** '10:00 – 10:30 am', keeping both suffixes when the range crosses noon. */
function timeRange(start: string, end: string) {
  const a = fmtTime(start);
  const b = fmtTime(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`;
}

const istWeekday = (iso: string) => new Date(new Date(iso).getTime() + IST_MS).getUTCDay();
const istClock = (iso: string) => toDateTimeInput(iso).slice(11);
const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

type SlotsResponse = { items: Slot[] };

function useSlots(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ['appointment-slots', from, to],
    queryFn: ({ signal }) =>
      api.get<SlotsResponse>('/admin/appointment-slots', { from: fromDateInput(from), to: fromDateInput(to, '23:59') }, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export default function Slots() {
  usePage({ label: 'Appointments' }, { label: 'Office hours' });
  const today = todayInput();
  const { values: f, set, reset, active } = useUrlFilters({ from: today, to: addDaysInput(today, 28) });
  // A cleared date falls back to the default range.
  const from = f.from || today;
  const to = f.to || addDaysInput(from, 28);
  const slots = useSlots(from, to, from <= to);
  const [creating, setCreating] = useState(false);
  const items = useMemo(() => slots.data?.items ?? [], [slots.data]);

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of items) {
      const key = toDateInput(s.startsAt);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [items]);

  const live = items.filter((s) => s.isActive);
  const seats = live.reduce((n, s) => n + s.capacity, 0);
  const booked = items.reduce((n, s) => n + (s.booked ?? 0), 0);
  const inactive = items.length - live.length;

  return (
    <>
      <PageHeader
        title="Office hours"
        description="Time slots citizens can pick when they ask to meet the MLA. Times are in IST."
        actions={
          <Button variant="primary" icon={<CalendarPlus />} onClick={() => setCreating(true)}>
            Create weekly slots
          </Button>
        }
      />

      <Card>
        <FilterBar className="justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
              Showing
              <input type="date" className="control h-9 w-auto" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
              to
              <input type="date" className="control h-9 w-auto" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })} />
            </label>
            {active > 0 && (
              <button type="button" onClick={reset} className="h-9 px-2 text-sm text-ink-3 transition-colors hover:text-ink">
                Next four weeks
              </button>
            )}
          </div>
          {slots.data && items.length > 0 && (
            <p className="text-sm text-ink-3 tabular-nums">
              {plural(items.length, 'slot')} · {plural(seats, 'place')} · <span className="text-ink-2">{fmtNumber(booked)} booked</span>
              {inactive > 0 && ` · ${fmtNumber(inactive)} inactive`}
            </p>
          )}
        </FilterBar>

        {slots.isLoading ? (
          <DaysSkeleton />
        ) : slots.isError ? (
          <ErrorState error={slots.error} onRetry={() => void slots.refetch()} />
        ) : days.length === 0 ? (
          <EmptyState
            icon={<CalendarClock size={18} />}
            title="No office hours in these dates"
            action={
              <Button size="sm" icon={<CalendarPlus />} onClick={() => setCreating(true)}>
                Create weekly slots
              </Button>
            }
          >
            Citizens can still ask for a date without a slot. Add slots so they can pick a time.
          </EmptyState>
        ) : (
          <div className={cx('transition-opacity', slots.isPlaceholderData && 'opacity-60')}>
            {days.map(([day, list]) => (
              <DayRow key={day} day={day} slots={list} />
            ))}
          </div>
        )}
      </Card>

      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title="Create weekly slots"
        description="Repeat the same hours on chosen weekdays. Times are in IST. Times already past are skipped."
        size="lg"
        bare
      >
        {creating && (
          <BulkForm
            existing={items}
            onClose={() => setCreating(false)}
            onCreated={(a, b) => set({ from: a < from ? a : from, to: b > to ? b : to })}
          />
        )}
      </Dialog>
    </>
  );
}

function DaysSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading office hours">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid grid-cols-[132px_1fr] gap-4 border-b border-line px-4 py-4 last:border-b-0">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <Skeleton key={j} className="h-[58px] w-[128px] rounded-md" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function DayRow({ day, slots }: { day: string; slots: Slot[] }) {
  const first = slots[0].startsAt;
  const places = [...new Set(slots.map((s) => s.location))];
  const booked = slots.reduce((n, s) => n + (s.booked ?? 0), 0);
  const isToday = day === todayInput();
  const lengths = [...new Set(slots.map((s) => (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / 60_000))];
  return (
    <section aria-label={fmtDate(first)} className="grid grid-cols-[132px_1fr] gap-4 border-b border-line px-4 py-4 last:border-b-0">
      <div className="flex flex-col gap-0.5 pt-1">
        <span className={cx('text-sm', isToday ? 'text-accent' : 'text-ink-3')}>{isToday ? 'Today' : fmtWeekday(first)}</span>
        <span className="text-md font-medium text-ink tabular-nums">{fmtShortDate(first)}</span>
        <span className="mt-1 text-xs text-ink-3 tabular-nums">
          {plural(slots.length, 'slot')}
          {lengths.length === 1 ? ` · ${lengths[0]} min` : ''}
        </span>
        <span className={cx('text-xs tabular-nums', booked > 0 ? 'text-ink-2' : 'text-ink-3')}>{booked > 0 ? `${fmtNumber(booked)} booked` : 'No bookings'}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {slots.map((s) => (
            <SlotTile key={s.id} slot={s} showPlace={places.length > 1} />
          ))}
        </div>
        {places.length === 1 && (
          <p className="inline-flex items-center gap-1.5 text-xs text-ink-3">
            <MapPin size={12} aria-hidden />
            {places[0]}
          </p>
        )}
      </div>
    </section>
  );
}

function SlotTile({ slot, showPlace }: { slot: Slot; showPlace: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<null | 'capacity' | 'delete'>(null);
  const booked = slot.booked ?? 0;
  const past = new Date(slot.startsAt) < new Date();
  const full = booked >= slot.capacity;
  const when = `${fmtWeekday(slot.startsAt)}, ${fmtDate(slot.startsAt)}, ${timeRange(slot.startsAt, slot.endsAt)}`;

  const toggle = useMutation({
    mutationFn: () => api.patch<Slot>(`/admin/appointment-slots/${slot.id}`, { isActive: !slot.isActive }),
    onSuccess: () => {
      toast.success(slot.isActive ? 'Slot deactivated. Citizens can no longer choose it.' : 'Slot active again');
      void qc.invalidateQueries({ queryKey: ['appointment-slots'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <Popover
        align="start"
        trigger={(props) => (
          <button
            type="button"
            {...props}
            aria-label={`${when}. ${booked} of ${slot.capacity} booked${slot.isActive ? '' : ', inactive'}`}
            className={cx(
              'flex w-[128px] flex-col gap-1.5 rounded-md border px-3 py-2 text-left transition-colors',
              slot.isActive ? 'border-line bg-card hover:border-line-2 hover:bg-page' : 'border-dashed border-line-2 bg-page',
              (past || !slot.isActive) && 'text-ink-3',
              props['aria-expanded'] && 'border-accent-line bg-accent-soft/50',
            )}
          >
            <span className={cx('text-base whitespace-nowrap tabular-nums', slot.isActive && !past ? 'text-ink' : 'text-ink-3')}>
              {fmtTime(slot.startsAt)}
            </span>
            <span className="flex w-full items-center gap-2">
              <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-sunken" aria-hidden>
                <span
                  className={cx('absolute inset-y-0 left-0 rounded-full', full ? 'bg-warning' : 'bg-accent', (!slot.isActive || past) && 'opacity-50')}
                  style={{ width: `${Math.min(100, (booked / slot.capacity) * 100)}%` }}
                />
              </span>
              <span className={cx('text-xs whitespace-nowrap tabular-nums', full && slot.isActive && !past ? 'text-warning-ink' : 'text-ink-3')}>
                {!slot.isActive ? 'Inactive' : full ? 'Full' : `${booked} of ${slot.capacity}`}
              </span>
            </span>
            {showPlace && <span className="truncate text-xs text-ink-3">{slot.location}</span>}
          </button>
        )}
      >
        {(close) => (
          <div role="menu" className="w-60">
            <div className="flex flex-col gap-0.5 px-2.5 pt-1.5 pb-2">
              <span className="text-sm text-ink tabular-nums">{when}</span>
              <span className="text-xs text-ink-3">
                {booked} of {slot.capacity} booked{past ? ' · Past' : ''}
              </span>
            </div>
            <MenuSeparator />
            <MenuItem
              icon={<Pencil />}
              onClick={() => {
                close();
                setDialog('capacity');
              }}
            >
              Change capacity
            </MenuItem>
            <MenuItem
              icon={slot.isActive ? <CirclePause /> : <CirclePlay />}
              disabled={toggle.isPending}
              onClick={() => {
                close();
                toggle.mutate();
              }}
            >
              {slot.isActive ? 'Deactivate' : 'Activate'}
            </MenuItem>
            <MenuItem
              icon={<Trash2 />}
              danger
              onClick={() => {
                close();
                setDialog('delete');
              }}
            >
              Delete
            </MenuItem>
          </div>
        )}
      </Popover>

      <Dialog open={dialog === 'capacity'} onClose={() => setDialog(null)} title="Change capacity" description={when} size="sm" bare>
        {dialog === 'capacity' && <CapacityForm slot={slot} onClose={() => setDialog(null)} />}
      </Dialog>
      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title="Delete this slot"
        description={`${when}. Slots with bookings cannot be deleted; deactivate them instead.`}
        confirmLabel="Delete slot"
        danger
        onConfirm={async () => {
          await api.del(`/admin/appointment-slots/${slot.id}`);
          toast.success('Slot deleted');
          await qc.invalidateQueries({ queryKey: ['appointment-slots'] });
        }}
      />
    </>
  );
}

function CapacityForm({ slot, onClose }: { slot: Slot; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const booked = slot.booked ?? 0;
  const [value, setValue] = useState(String(slot.capacity));
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api.patch<Slot>(`/admin/appointment-slots/${slot.id}`, { capacity: Number(value) }),
    onSuccess: () => {
      toast.success('Capacity updated');
      void qc.invalidateQueries({ queryKey: ['appointment-slots'] });
      onClose();
    },
    onError: (err) => setError(isApiError(err) && err.fields.capacity ? err.fields.capacity : errorMessage(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 50) return setError('Enter a whole number from 1 to 50');
    if (n < booked) return setError(`${booked} requests already use this slot. Keep at least ${booked}.`);
    setError(null);
    save.mutate();
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <Field label="Requests per slot" error={error ?? undefined} hint={booked ? `${booked} already booked` : 'No bookings yet'}>
        {(id, d) => (
          <Input id={id} aria-describedby={d} type="number" min={Math.max(1, booked)} max={50} value={value} invalid={!!error} onChange={(e) => setValue(e.target.value)} className="w-28" />
        )}
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}

// ── Weekly pattern ──────────────────────────────────────────────────────────

interface Pattern {
  fromDate: string;
  toDate: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  durationMinutes: string;
  capacity: string;
  location: string;
}

/** The slot start times the API will create, computed the same way (IST, past times skipped). */
function planSlots(p: Pattern): Date[] | null {
  const dur = Number(p.durationMinutes);
  if (!p.fromDate || !p.toDate || p.toDate < p.fromDate) return null;
  if (!/^\d{2}:\d{2}$/.test(p.startTime) || !/^\d{2}:\d{2}$/.test(p.endTime) || !Number.isInteger(dur) || dur < 10) return null;
  const start = Date.parse(`${p.fromDate}T00:00:00Z`);
  const end = Date.parse(`${p.toDate}T00:00:00Z`);
  if (end - start > 92 * DAY_MS) return null;
  const now = Date.now();
  const out: Date[] = [];
  for (let t = start; t <= end; t += DAY_MS) {
    if (!p.weekdays.includes(new Date(t).getUTCDay())) continue;
    const dayStart = t - IST_MS;
    for (let m = minutes(p.startTime); m + dur <= minutes(p.endTime); m += dur) {
      const s = dayStart + m * 60_000;
      if (s >= now) out.push(new Date(s));
    }
  }
  return out;
}

const mostCommon = <T,>(list: T[]) => {
  const counts = new Map<T, number>();
  for (const v of list) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

/** Prefill from the office hours already on screen, continuing after the last one. */
function initialPattern(existing: Slot[], officeAddress: string | undefined): Pattern {
  const today = todayInput();
  const active = existing.filter((s) => s.isActive);
  if (active.length === 0) {
    return { fromDate: today, toDate: addDaysInput(today, 6), weekdays: [1, 3, 5], startTime: '10:00', endTime: '13:00', durationMinutes: '30', capacity: '3', location: officeAddress ?? '' };
  }
  const last = toDateInput(active[active.length - 1].startsAt);
  const fromDate = last >= today ? addDaysInput(last, 1) : today;
  return {
    fromDate,
    toDate: addDaysInput(fromDate, 6),
    weekdays: [...new Set(active.map((s) => istWeekday(s.startsAt)))],
    startTime: active.map((s) => istClock(s.startsAt)).sort()[0],
    endTime: active.map((s) => istClock(s.endsAt)).sort().at(-1)!,
    durationMinutes: String(mostCommon(active.map((s) => (Date.parse(s.endsAt) - Date.parse(s.startsAt)) / 60_000))),
    capacity: String(mostCommon(active.map((s) => s.capacity))),
    location: mostCommon(active.map((s) => s.location)) ?? officeAddress ?? '',
  };
}

function BulkForm({ existing, onClose, onCreated }: { existing: Slot[]; onClose: () => void; onCreated: (from: string, to: string) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const office = useOffice();
  const [p, setP] = useState<Pattern>(() => initialPattern(existing, office.data?.officeAddress));
  const { errors, setErrors, clear } = useFieldErrors();
  const set = (patch: Partial<Pattern>) => {
    setP((prev) => ({ ...prev, ...patch }));
    for (const k of Object.keys(patch)) clear(k);
    clear('_');
  };

  const planned = useMemo(() => planSlots(p), [p]);
  const plannedDays = planned ? new Set(planned.map((d) => toDateInput(d))).size : 0;

  // Slots already in these dates, to warn about creating the same hours twice.
  const rangeOk = !!planned && planned.length > 0;
  const current = useSlots(p.fromDate, p.toDate, rangeOk);
  const duplicates = useMemo(() => {
    if (!planned || !current.data) return 0;
    const taken = new Set(current.data.items.map((s) => Date.parse(s.startsAt)));
    return planned.filter((d) => taken.has(d.getTime())).length;
  }, [planned, current.data]);

  const save = useMutation({
    mutationFn: () =>
      api.post<{ created: number }>('/admin/appointment-slots/bulk', {
        fromDate: p.fromDate,
        toDate: p.toDate,
        weekdays: p.weekdays,
        startTime: p.startTime,
        endTime: p.endTime,
        durationMinutes: Number(p.durationMinutes),
        capacity: Number(p.capacity),
        location: p.location.trim(),
      }),
    onSuccess: (data) => {
      toast.success(`Created ${plural(data.created, 'slot')}`);
      void qc.invalidateQueries({ queryKey: ['appointment-slots'] });
      onCreated(p.fromDate, p.toDate);
      onClose();
    },
    onError: (err) => {
      if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ _: errorMessage(err) });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!p.fromDate) local.fromDate = 'Choose the first date';
    if (!p.toDate) local.toDate = 'Choose the last date';
    else if (p.fromDate && p.toDate < p.fromDate) local.toDate = 'End date must be on or after the start date';
    else if (p.fromDate && Date.parse(p.toDate) - Date.parse(p.fromDate) > 92 * DAY_MS) local.toDate = 'Create at most three months at a time';
    if (p.weekdays.length === 0) local.weekdays = 'Choose at least one day';
    if (!p.startTime) local.startTime = 'Enter a start time';
    if (!p.endTime) local.endTime = 'Enter an end time';
    else if (p.startTime && p.endTime <= p.startTime) local.endTime = 'End time must be after start time';
    const dur = Number(p.durationMinutes);
    if (!Number.isInteger(dur) || dur < 10 || dur > 240) local.durationMinutes = 'From 10 to 240 minutes';
    const cap = Number(p.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 50) local.capacity = 'From 1 to 50';
    if (p.location.trim().length < 3) local.location = 'Enter where citizens should come';
    if (!Object.keys(local).length && planned && planned.length === 0) local._ = 'No future slots fall within these dates and weekdays';
    if (!Object.keys(local).length && planned && planned.length > 1000) local._ = 'That would create more than 1,000 slots. Narrow the range.';
    setErrors(local);
    if (Object.keys(local).length) return;
    save.mutate();
  };

  const firstDay = planned?.[0];
  const lastDay = planned?.at(-1);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From" error={errors.fromDate}>
          {(id, d) => <Input id={id} aria-describedby={d} type="date" min={todayInput()} invalid={!!errors.fromDate} value={p.fromDate} onChange={(e) => set({ fromDate: e.target.value })} />}
        </Field>
        <Field label="Until" error={errors.toDate} hint="Up to three months at a time">
          {(id, d) => <Input id={id} aria-describedby={d} type="date" min={p.fromDate || todayInput()} invalid={!!errors.toDate} value={p.toDate} onChange={(e) => set({ toDate: e.target.value })} />}
        </Field>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-ink">On these days</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((w) => {
            const on = p.weekdays.includes(w.value);
            return (
              <label
                key={w.value}
                className={cx(
                  'flex h-9 w-14 cursor-pointer items-center justify-center rounded-md border text-base transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
                  on ? 'border-accent bg-accent-soft text-accent' : 'border-line-2 bg-card text-ink-2 hover:bg-raised',
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  onChange={(e) => set({ weekdays: e.target.checked ? [...p.weekdays, w.value] : p.weekdays.filter((d) => d !== w.value) })}
                />
                {w.label}
              </label>
            );
          })}
        </div>
        {errors.weekdays && <FieldError>{errors.weekdays}</FieldError>}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Start time" error={errors.startTime}>
          {(id, d) => <Input id={id} aria-describedby={d} type="time" step={300} invalid={!!errors.startTime} value={p.startTime} onChange={(e) => set({ startTime: e.target.value })} />}
        </Field>
        <Field label="End time" error={errors.endTime}>
          {(id, d) => <Input id={id} aria-describedby={d} type="time" step={300} invalid={!!errors.endTime} value={p.endTime} onChange={(e) => set({ endTime: e.target.value })} />}
        </Field>
        <Field label="Each slot, minutes" error={errors.durationMinutes}>
          {(id, d) => (
            <Input id={id} aria-describedby={d} type="number" min={10} max={240} step={5} invalid={!!errors.durationMinutes} value={p.durationMinutes} onChange={(e) => set({ durationMinutes: e.target.value })} />
          )}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <Field label="Requests per slot" error={errors.capacity}>
          {(id, d) => <Input id={id} aria-describedby={d} type="number" min={1} max={50} invalid={!!errors.capacity} value={p.capacity} onChange={(e) => set({ capacity: e.target.value })} />}
        </Field>
        <Field label="Place" error={errors.location}>
          {(id, d) => <Input id={id} aria-describedby={d} invalid={!!errors.location} value={p.location} onChange={(e) => set({ location: e.target.value })} />}
        </Field>
      </div>

      <div aria-live="polite" className="flex flex-col gap-1 rounded-lg border border-line bg-page px-4 py-3 text-sm">
        {planned === null ? (
          <span className="text-ink-3">Fill in the dates and times to see how many slots this creates.</span>
        ) : planned.length === 0 ? (
          <span className="text-ink-2">No future slots fall within these dates and weekdays.</span>
        ) : (
          <>
            <span className="text-ink">
              This creates <span className="font-medium tabular-nums">{plural(planned.length, 'slot')}</span> on {plural(plannedDays, 'day')}
              {firstDay && lastDay && (
                <span className="text-ink-3 tabular-nums">
                  {' '}
                  · {fmtShortDate(firstDay)} to {fmtShortDate(lastDay)}
                </span>
              )}
            </span>
            <span className="text-ink-3 tabular-nums">
              {fmtTime(fromDateInput(p.fromDate, p.startTime))} to {fmtTime(fromDateInput(p.fromDate, p.endTime))}, {p.durationMinutes}-minute slots,{' '}
              {plural(Number(p.capacity) || 0, 'request')} each
            </span>
            {duplicates > 0 && (
              <span className="mt-1 text-warning-ink">
                {plural(duplicates, 'slot')} already {duplicates === 1 ? 'exists' : 'exist'} at the same time and would be added twice.
              </span>
            )}
            {planned.length > 1000 && <span className="text-negative-ink">More than 1,000 slots. Narrow the range.</span>}
          </>
        )}
      </div>

      {errors._ && <FieldError>{errors._}</FieldError>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          {planned && planned.length > 0 ? `Create ${plural(planned.length, 'slot')}` : 'Create slots'}
        </Button>
      </div>
    </form>
  );
}
