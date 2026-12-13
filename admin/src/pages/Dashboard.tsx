import { useMemo, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, CalendarClock, Inbox } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { COMPLAINT_STATUS, COMPLAINT_STATUSES, TONE } from '@/lib/status';
import { fmtDate, fmtDateTime, fmtDue, fmtNumber, fmtRelative, fmtShortDate, fmtTime, fmtWeekday, plural } from '@/lib/format';
import type { ComplaintListItem, ComplaintStatus, Dashboard as DashboardData, Paged, WithStatusCounts } from '@/lib/types';
import { Card, CardHeader, Delta, Docket, EmptyState, ErrorState, PageHeader, Segmented, Skeleton, Stat, StatusDot, Tag, cx } from '@/components/ui';

type Days = 7 | 30 | 90;
const PERIODS: { value: Days; label: string }[] = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

// Chart colours mirror the theme tokens. Received is the neutral series, resolved carries the accent.
const C_ACCENT = '#2f4bb8';
const C_RECEIVED = '#737373';
const C_GRID = '#ececee';
const C_TICK = '#737373';

export default function Dashboard() {
  usePage({ label: 'Overview' });
  const { user, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const days = (PERIODS.find((p) => String(p.value) === params.get('days'))?.value ?? 30) as Days;

  const query = useQuery({
    queryKey: ['dashboard', days],
    queryFn: () => api.get<DashboardData>('/admin/dashboard', { days }),
    placeholderData: keepPreviousData,
    refetchInterval: 5 * 60_000,
  });
  const data = query.data;
  const mine = useMyCounts(!!data && data.myQueue !== null);
  const periodLabel = `previous ${days} days`;

  const setDays = (d: Days) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (d === 30) next.delete('days');
        else next.set('days', String(d));
        return next;
      },
      { replace: true },
    );

  // "Hon. Sanjay Patil" reads better whole; "Priya Jadhav" becomes "Priya".
  const parts = user?.name.split(' ') ?? [];
  const firstName = parts[0]?.endsWith('.') ? user?.name : parts[0];
  // Only complaint and registration figures depend on the period.
  const periodMatters = !data || !!data.complaints || !!data.citizens;
  const header = (
    <PageHeader
      title={`${greeting()}, ${firstName}`}
      description={
        data && !periodMatters ? (
          <>As of {fmtDateTime(data.generatedAt)}.</>
        ) : data ? (
          <>
            Figures for the last {days} days, as of {fmtDateTime(data.generatedAt)}.
          </>
        ) : (
          <>Figures for the last {days} days.</>
        )
      }
      actions={periodMatters ? <Segmented label="Period" options={PERIODS} value={days} onChange={setDays} /> : undefined}
    />
  );

  if (query.isError && !data)
    return (
      <>
        {header}
        <Card>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </Card>
      </>
    );

  if (!data)
    return (
      <>
        {header}
        <DashboardSkeleton />
      </>
    );

  const c = data.complaints;
  const showQueue = data.myQueue !== null && (data.myQueue.length > 0 || !isAdmin);
  const nothing = !c && !data.internships && !data.appointments && !data.citizens && !data.myQueue;

  return (
    <>
      {header}
      <div className={cx('flex flex-col gap-6 transition-opacity', query.isFetching && query.isPlaceholderData && 'opacity-60')}>
        <Kpis data={data} periodLabel={periodLabel} mine={mine} />

        {nothing && (
          <Card>
            <EmptyState icon={<Inbox size={18} />} title="Nothing to show on your overview yet">
              Your account has no sections with figures. Use the menu on the left to open the registers you work with.
            </EmptyState>
          </Card>
        )}

        {c && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <TrendCard trend={c.trend} days={days} submitted={c.period.submitted} resolved={c.period.resolved} className="xl:col-span-2" />
            <StatusCard byStatus={c.byStatus} total={c.total} overdue={c.overdue} />
          </div>
        )}

        {(showQueue || data.appointments) && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {showQueue && <QueueCard items={data.myQueue ?? []} total={mine?.open} className={data.appointments ? 'xl:col-span-2' : 'xl:col-span-3'} />}
            {data.appointments && <AppointmentsCard data={data.appointments} className={showQueue ? '' : 'xl:col-span-3'} wide={!showQueue} />}
          </div>
        )}

        {c && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <LocalitiesCard rows={c.byLocality} />
            <CategoriesCard rows={c.byCategory} />
          </div>
        )}

        {(c || data.internships) && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {c && <RecentCard items={c.recent} className={data.internships ? 'xl:col-span-2' : 'xl:col-span-3'} />}
            {data.internships && <InternshipsCard data={data.internships} />}
          </div>
        )}

        {c && c.workload.length > 0 && <WorkloadCard rows={c.workload} days={days} />}
      </div>
    </>
  );
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()));
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── KPI row ─────────────────────────────────────────────────────────────────

/** Totals for the signed-in officer's own queue (the overview lists only the six due soonest). */
function useMyCounts(enabled: boolean) {
  const counts = useQuery({
    queryKey: ['complaints', 'mine', 'counts'],
    queryFn: () => api.get<Paged<ComplaintListItem> & WithStatusCounts<ComplaintStatus>>('/admin/complaints', { assignedToId: 'me', pageSize: 1 }),
    enabled,
  });
  const overdue = useQuery({
    queryKey: ['complaints', 'mine', 'overdue'],
    queryFn: () => api.get<Paged<ComplaintListItem>>('/admin/complaints', { assignedToId: 'me', overdue: 'true', pageSize: 1 }),
    enabled,
  });
  if (!counts.data || !overdue.data) return null;
  const sc = counts.data.statusCounts;
  return { open: (sc.ASSIGNED ?? 0) + (sc.IN_PROGRESS ?? 0), overdue: overdue.data.total };
}

function Kpis({ data, periodLabel, mine }: { data: DashboardData; periodLabel: string; mine: { open: number; overdue: number } | null }) {
  const c = data.complaints;
  const stats: ReactNode[] = [];

  if (c) {
    stats.push(
      <Stat
        key="received"
        label="Complaints received"
        value={fmtNumber(c.period.submitted)}
        delta={<Delta current={c.period.submitted} previous={c.period.submittedPrevious} period={periodLabel} upIsGood={null} />}
      />,
      <Stat
        key="resolved"
        label="Complaints resolved"
        value={fmtNumber(c.period.resolved)}
        delta={<Delta current={c.period.resolved} previous={c.period.resolvedPrevious} period={periodLabel} />}
      />,
      <Stat
        key="open"
        label="Open now"
        value={fmtNumber(c.open)}
        hint={
          c.overdue > 0 ? (
            <Link to="/grievances?overdue=true" className="text-negative-ink hover:underline">
              {fmtNumber(c.overdue)} past their due date
            </Link>
          ) : (
            'None past their due date'
          )
        }
      />,
    );
  }
  if (data.citizens) {
    stats.push(
      <Stat
        key="citizens"
        label="New registrations"
        value={fmtNumber(data.citizens.joined)}
        delta={<Delta current={data.citizens.joined} previous={data.citizens.joinedPrevious} period={periodLabel} />}
      />,
    );
  }
  if (!c && data.internships) {
    stats.push(
      <Stat key="review" label="Applications to review" value={fmtNumber(data.internships.pendingReview)} hint={`${plural(data.internships.totalApplications, 'application')} in all`} />,
      <Stat key="openings" label="Open opportunities" value={fmtNumber(data.internships.openOpportunities)} hint={`${fmtNumber(data.internships.placements.ongoing)} interns working now`} />,
    );
  }
  if (!c && data.appointments) {
    stats.push(
      <Stat key="requests" label="Appointment requests waiting" value={fmtNumber(data.appointments.requested)} hint={`${plural(data.appointments.upcoming.length, 'meeting')} coming up`} />,
    );
  }
  if (!c && data.myQueue) {
    stats.unshift(
      <Stat
        key="queue"
        label="Assigned to you and open"
        value={mine ? fmtNumber(mine.open) : '—'}
        hint={
          !mine ? ' ' : mine.overdue > 0 ? (
            <Link to="/grievances?assignedToId=me&overdue=true" className="text-negative-ink hover:underline">
              {fmtNumber(mine.overdue)} past their due date
            </Link>
          ) : (
            'None past their due date'
          )
        }
      />,
    );
  }

  if (stats.length === 0) return null;
  return <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{stats.slice(0, 4)}</div>;
}

// ── Trend chart ─────────────────────────────────────────────────────────────

interface Point {
  key: string;
  label: string;
  tooltip: string;
  submitted: number;
  resolved: number;
}

function toPoints(trend: { date: string; submitted: number; resolved: number }[], days: Days): Point[] {
  // `date` is an IST calendar day (YYYY-MM-DD); anchor at IST noon so formatting never slips a day.
  const at = (d: string) => `${d}T12:00:00+05:30`;
  if (days !== 90) {
    return trend.map((t) => ({
      key: t.date,
      label: fmtShortDate(at(t.date)),
      tooltip: `${fmtWeekday(at(t.date))}, ${fmtDate(at(t.date))}`,
      submitted: t.submitted,
      resolved: t.resolved,
    }));
  }
  // 90 days: weekly totals read better than 90 jagged points. Weeks end on the latest day.
  const weeks: Point[] = [];
  for (let end = trend.length; end > 0; end -= 7) {
    const slice = trend.slice(Math.max(0, end - 7), end);
    const first = slice[0];
    const last = slice[slice.length - 1];
    weeks.unshift({
      key: first.date,
      label: fmtShortDate(at(first.date)),
      tooltip: `${fmtShortDate(at(first.date))} to ${fmtDate(at(last.date))}`,
      submitted: slice.reduce((n, t) => n + t.submitted, 0),
      resolved: slice.reduce((n, t) => n + t.resolved, 0),
    });
  }
  return weeks;
}

function TrendCard({
  trend,
  days,
  submitted,
  resolved,
  className,
}: {
  trend: { date: string; submitted: number; resolved: number }[];
  days: Days;
  submitted: number;
  resolved: number;
  className?: string;
}) {
  const points = useMemo(() => toPoints(trend, days), [trend, days]);
  const ticks = useMemo(() => {
    const step = Math.max(1, Math.ceil(points.length / 7));
    return points.filter((_, i) => (points.length - 1 - i) % step === 0).map((p) => p.key);
  }, [points]);
  const byKey = useMemo(() => new Map(points.map((p) => [p.key, p])), [points]);

  return (
    <Card className={cx('flex flex-col', className)}>
      <CardHeader
        title="Complaints received and resolved"
        description={days === 90 ? 'Weekly totals' : 'Per day'}
        actions={
          <div className="flex items-center gap-4 text-sm">
            <LegendKey color={C_RECEIVED} label="Received" value={submitted} />
            <LegendKey color={C_ACCENT} label="Resolved" value={resolved} />
          </div>
        }
      />
      <div className="min-h-[260px] flex-1 px-3 pt-4 pb-3" role="img" aria-label={`Line chart: ${fmtNumber(submitted)} complaints received and ${fmtNumber(resolved)} resolved in the last ${days} days.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={C_GRID} strokeWidth={1} />
            <XAxis
              dataKey="key"
              ticks={ticks}
              tickFormatter={(k: string) => byKey.get(k)?.label ?? ''}
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              tick={{ fontSize: 11, fill: C_TICK, fontFamily: 'IBM Plex Mono, monospace' }}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              width={36}
              tick={{ fontSize: 11, fill: C_TICK, fontFamily: 'IBM Plex Mono, monospace' }}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{ stroke: '#d4d4d4', strokeWidth: 1 }}
              content={({ active, payload }) => {
                const p = active && payload?.[0] ? (payload[0].payload as Point) : null;
                if (!p) return null;
                return (
                  <div className="flex min-w-[170px] flex-col gap-1.5 rounded-md border border-line bg-card px-3 py-2.5 text-sm shadow-pop">
                    <span className="text-ink-2">{p.tooltip}</span>
                    <TipRow color={C_RECEIVED} label="Received" value={p.submitted} />
                    <TipRow color={C_ACCENT} label="Resolved" value={p.resolved} />
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="submitted"
              stroke={C_RECEIVED}
              strokeWidth={2}
              fill="none"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: C_RECEIVED }}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="resolved"
              stroke={C_ACCENT}
              strokeWidth={2}
              fill={C_ACCENT}
              fillOpacity={0.08}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: C_ACCENT }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function LegendKey({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink-3">
      <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: color }} />
      {label}
      <span className="text-ink tabular-nums">{fmtNumber(value)}</span>
    </span>
  );
}

function TipRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="flex items-center justify-between gap-4">
      <span className="inline-flex items-center gap-2 text-ink-3">
        <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: color }} />
        {label}
      </span>
      <span className="text-ink tabular-nums">{fmtNumber(value)}</span>
    </span>
  );
}

// ── Status breakdown ────────────────────────────────────────────────────────

function StatusCard({ byStatus, total, overdue }: { byStatus: Record<ComplaintStatus, number>; total: number; overdue: number }) {
  const rows = COMPLAINT_STATUSES.map((s) => ({ status: s, count: byStatus[s] ?? 0 }));
  return (
    <Card>
      <CardHeader title="Where complaints stand" description={`All ${fmtNumber(total)} on record`} />
      <div className="flex flex-col gap-4 px-5 py-4">
        {total > 0 && (
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {rows
              .filter((r) => r.count > 0)
              .map((r) => (
                <span key={r.status} style={{ flexGrow: r.count, background: TONE[COMPLAINT_STATUS[r.status].tone] }} className="min-w-1" />
              ))}
          </div>
        )}
        <ul className="flex flex-col">
          {rows.map((r) => (
            <li key={r.status}>
              <Link
                to={`/grievances?status=${r.status}`}
                className="-mx-2 flex h-9 items-center justify-between gap-3 rounded-md px-2 hover:bg-raised"
              >
                <StatusDot meta={COMPLAINT_STATUS[r.status]} />
                <span className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-ink">{fmtNumber(r.count)}</span>
                  <span className="w-10 text-right text-sm text-ink-3">{total > 0 ? `${Math.round((r.count / total) * 100)}%` : '—'}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {overdue > 0 && (
          <Link to="/grievances?overdue=true" className="flex items-center justify-between border-t border-line pt-3 text-sm text-negative-ink hover:underline">
            {plural(overdue, 'open complaint')} past the due date
            <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </Card>
  );
}

// ── Complaint tables ────────────────────────────────────────────────────────

function ComplaintRows({ items, show }: { items: ComplaintListItem[]; show: 'due' | 'filed' }) {
  const navigate = useNavigate();
  return (
    <div className="overflow-x-auto">
      <table className="table-base">
        <thead>
          <tr>
            <th className="w-[150px]">Docket</th>
            <th>Complaint</th>
            <th>Status</th>
            <th className="text-right">{show === 'due' ? 'Due' : 'Filed'}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => {
            const open = c.status !== 'RESOLVED' && c.status !== 'CLOSED';
            return (
              <tr key={c.id} className="row-link" onClick={() => navigate(`/grievances/${c.trackingId}`)}>
                <td>
                  <Link to={`/grievances/${c.trackingId}`} onClick={(e) => e.stopPropagation()} className="rounded-xs">
                    <Docket value={c.trackingId} />
                  </Link>
                </td>
                <td className="w-full max-w-0 py-2">
                  <div className="flex flex-col">
                    <span className="truncate text-ink">{c.title}</span>
                    <span className="truncate text-sm text-ink-3">
                      {c.category.name} · {c.locality.name}
                    </span>
                  </div>
                </td>
                <td>
                  <StatusDot meta={COMPLAINT_STATUS[c.status]} />
                </td>
                <td className="text-right text-sm whitespace-nowrap tabular-nums">
                  {show === 'filed' ? (
                    <span className="text-ink-2" title={fmtDateTime(c.createdAt)}>
                      {fmtRelative(c.createdAt)}
                    </span>
                  ) : !open ? (
                    <span className="text-ink-4">—</span>
                  ) : c.isOverdue ? (
                    <span className="text-negative-ink">{fmtDue(c.dueAt)}</span>
                  ) : (
                    <span className="text-ink-2">{c.dueAt ? fmtDate(c.dueAt) : '—'}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function QueueCard({ items, total, className }: { items: ComplaintListItem[]; total?: number; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="My queue"
        description={
          total !== undefined && total > items.length
            ? `The ${items.length} due soonest of ${fmtNumber(total)} assigned to you and not yet resolved`
            : 'Complaints assigned to you and not yet resolved, earliest due first'
        }
        actions={
          <Link to="/grievances?assignedToId=me" className="text-sm text-accent hover:underline">
            Open all
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={<Inbox size={18} />} title="Nothing assigned to you right now">
          New assignments appear here and in your notifications.
        </EmptyState>
      ) : (
        <ComplaintRows items={items} show="due" />
      )}
    </Card>
  );
}

function RecentCard({ items, className }: { items: ComplaintListItem[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="Latest complaints"
        actions={
          <Link to="/grievances" className="text-sm text-accent hover:underline">
            Open register
          </Link>
        }
      />
      {items.length === 0 ? <EmptyState icon={<Inbox size={18} />} title="No complaints yet" /> : <ComplaintRows items={items} show="filed" />}
    </Card>
  );
}

// ── Localities and categories ───────────────────────────────────────────────

function LocalitiesCard({ rows }: { rows: NonNullable<DashboardData['complaints']>['byLocality'] }) {
  const navigate = useNavigate();
  return (
    <Card>
      <CardHeader
        title="Villages and wards with the most complaints"
        actions={
          <Link to="/reports" className="text-sm text-accent hover:underline">
            Full report
          </Link>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="No complaints yet" />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Village or ward</th>
                <th className="text-right">Total</th>
                <th className="text-right">Open</th>
                <th className="text-right">Overdue</th>
                <th className="text-right">Resolved</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 7).map((l) => (
                <tr key={l.id} className="row-link" onClick={() => navigate(`/grievances?localityId=${l.id}`)}>
                  <td className="h-11">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-ink">{l.name}</span>
                      <span className="text-xs text-ink-3">{l.type === 'WARD' ? 'Ward' : 'Village'}</span>
                    </span>
                  </td>
                  <td className="h-11 text-right tabular-nums">{fmtNumber(l.total)}</td>
                  <td className="h-11 text-right text-ink-2 tabular-nums">{fmtNumber(l.open)}</td>
                  <td className={cx('h-11 text-right tabular-nums', l.overdue > 0 ? 'text-negative-ink' : 'text-ink-4')}>{fmtNumber(l.overdue)}</td>
                  <td className="h-11 text-right text-ink-2 tabular-nums">{l.resolutionRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function CategoriesCard({ rows }: { rows: NonNullable<DashboardData['complaints']>['byCategory'] }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <Card>
      <CardHeader
        title="Complaints by category"
        actions={
          <div className="flex items-center gap-4 text-sm text-ink-3">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="size-2 rounded-xs" style={{ background: C_ACCENT }} />
              Resolved
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden className="size-2 rounded-xs bg-line-2" />
              Open
            </span>
          </div>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="No complaints yet" />
      ) : (
        <ul className="flex flex-col px-5 py-3">
          {rows.slice(0, 8).map((r) => (
            <li key={r.id}>
              <Link
                to={`/grievances?categoryId=${r.id}`}
                className="-mx-2 grid grid-cols-[minmax(120px,180px)_1fr_auto] items-center gap-4 rounded-md px-2 py-2 hover:bg-raised"
                title={`${r.name}: ${fmtNumber(r.resolved)} resolved, ${fmtNumber(r.open)} open, ${fmtNumber(r.overdue)} overdue`}
              >
                <span className="truncate text-ink-2">{r.name}</span>
                <span className="flex h-2 items-center gap-0.5" aria-hidden>
                  {r.resolved > 0 && <span className="h-full rounded-l-xs" style={{ width: `${(r.resolved / max) * 100}%`, background: C_ACCENT }} />}
                  {r.open > 0 && <span className="h-full rounded-r-xs bg-line-2" style={{ width: `${(r.open / max) * 100}%` }} />}
                </span>
                <span className="w-24 text-right text-sm tabular-nums">
                  <span className="text-ink">{fmtNumber(r.total)}</span>
                  {r.overdue > 0 && <span className="text-negative-ink"> · {fmtNumber(r.overdue)} late</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ── Appointments and internships ────────────────────────────────────────────

function AppointmentsCard({ data, className, wide }: { data: NonNullable<DashboardData['appointments']>; className?: string; wide?: boolean }) {
  const meta = useMeta();
  const reason = (r: string) => meta.data?.appointmentReasons.find((x) => x.value === r)?.label ?? r;
  return (
    <Card className={className}>
      <CardHeader
        title="Appointments"
        actions={
          <Link to="/appointments" className="text-sm text-accent hover:underline">
            Open requests
          </Link>
        }
      />
      <Link
        to="/appointments?status=REQUESTED"
        className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 hover:bg-raised"
      >
        <span className="text-ink-2">Requests waiting for a reply</span>
        <span className="flex items-center gap-2 text-lg text-ink tabular-nums">
          {fmtNumber(data.requested)}
          <ArrowRight size={14} className="text-ink-3" />
        </span>
      </Link>
      {data.upcoming.length === 0 ? (
        <EmptyState icon={<CalendarClock size={18} />} title="No confirmed meetings coming up" />
      ) : (
        <ul className={cx('grid px-5 py-2', wide && 'md:grid-cols-2 md:gap-x-8')}>
          {data.upcoming.map((a) => (
            <li key={a.id} className="border-b border-line last:border-b-0">
              <Link to={`/appointments/${a.referenceNo}`} className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2.5 hover:bg-raised">
                <span className="flex w-14 shrink-0 flex-col items-center rounded-md border border-line bg-card py-1 text-center leading-tight">
                  <span className="text-xs text-ink-3">{fmtWeekday(a.scheduledAt)}</span>
                  <span className="text-sm text-ink tabular-nums">{fmtShortDate(a.scheduledAt)}</span>
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-ink">{a.citizen.name}</span>
                  <span className="truncate text-sm text-ink-3">
                    {fmtTime(a.scheduledAt)} · {reason(a.reason)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function InternshipsCard({ data }: { data: NonNullable<DashboardData['internships']> }) {
  const rows: { label: string; value: number; to: string; tone?: 'warning' }[] = [
    { label: 'Waiting for first review', value: data.byStatus.APPLIED ?? 0, to: '/applications?status=APPLIED', tone: 'warning' },
    { label: 'Under review', value: data.byStatus.UNDER_REVIEW ?? 0, to: '/applications?status=UNDER_REVIEW' },
    { label: 'Shortlisted', value: data.shortlisted, to: '/applications?status=SHORTLISTED' },
    { label: 'Selected', value: data.selected, to: '/applications?status=SELECTED' },
    { label: 'Completed', value: data.completed, to: '/applications?status=COMPLETED' },
  ];
  return (
    <Card>
      <CardHeader
        title="Internships"
        description={`${plural(data.openOpportunities, 'opportunity', 'opportunities')} open · ${plural(data.totalApplications, 'application')}`}
        actions={
          <Link to="/applications" className="text-sm text-accent hover:underline">
            Open
          </Link>
        }
      />
      <ul className="flex flex-col px-5 py-2">
        {rows.map((r) => (
          <li key={r.label}>
            <Link to={r.to} className="-mx-2 flex h-9 items-center justify-between rounded-md px-2 hover:bg-raised">
              <span className="text-ink-2">{r.label}</span>
              <span className={cx('tabular-nums', r.tone === 'warning' && r.value > 0 ? 'text-warning-ink' : 'text-ink')}>{fmtNumber(r.value)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-5 py-3 text-sm text-ink-3">
        <span>Interns working now <span className="text-ink tabular-nums">{fmtNumber(data.placements.ongoing)}</span></span>
        <span>Joining soon <span className="text-ink tabular-nums">{fmtNumber(data.placements.confirmed)}</span></span>
        {data.placements.offered > 0 && (
          <span>Offers awaiting reply <span className="text-ink tabular-nums">{fmtNumber(data.placements.offered)}</span></span>
        )}
      </div>
    </Card>
  );
}

// ── Officer workload ────────────────────────────────────────────────────────

function WorkloadCard({ rows, days }: { rows: NonNullable<DashboardData['complaints']>['workload']; days: Days }) {
  return (
    <Card>
      <CardHeader title="Officer workload" description={`Open assignments now, and complaints resolved in the last ${days} days`} />
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Officer</th>
              <th>Department</th>
              <th className="text-right">Open</th>
              <th className="text-right">Overdue</th>
              <th className="text-right">Resolved</th>
              <th className="text-right">Average time to resolve</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td className="py-2">
                  <div className="flex flex-col">
                    <span className="text-ink">{s.name}</span>
                    {s.designation && <span className="text-sm text-ink-3">{s.designation}</span>}
                  </div>
                </td>
                <td className="text-sm text-ink-2">{s.department ?? <span className="text-ink-4">Office-wide</span>}</td>
                <td className="text-right tabular-nums">{fmtNumber(s.openAssigned)}</td>
                <td className="text-right tabular-nums">
                  {s.overdue > 0 ? <Tag tone="negative">{fmtNumber(s.overdue)}</Tag> : <span className="text-ink-4">0</span>}
                </td>
                <td className="text-right tabular-nums">{fmtNumber(s.resolvedInPeriod)}</td>
                <td className="text-right text-ink-2 tabular-nums">{s.avgResolutionDays === null ? '—' : `${s.avgResolutionDays} days`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ── Loading ─────────────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-xl border border-line bg-card px-5 py-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-4 w-40" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-line bg-card xl:col-span-2">
          <div className="border-b border-line px-5 py-4">
            <Skeleton className="h-5 w-64" />
          </div>
          <div className="h-[260px] p-5">
            <Skeleton className="h-full w-full" />
          </div>
        </div>
        <div className="rounded-xl border border-line bg-card">
          <div className="border-b border-line px-5 py-4">
            <Skeleton className="h-5 w-48" />
          </div>
          <div className="flex flex-col gap-4 p-5">
            <Skeleton className="h-2 w-full" />
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
