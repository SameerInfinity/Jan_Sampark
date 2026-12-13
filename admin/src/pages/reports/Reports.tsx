import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { api, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { COMPLAINT_STATUS, COMPLAINT_STATUSES, INTERNSHIP_STATUS, TONE } from '@/lib/status';
import { addDaysInput, fmtDate, fmtNumber, todayInput } from '@/lib/format';
import type { InternshipReport, LocalityBreakdown, ReportsOverview, StaffPerformance } from '@/lib/types';
import { Card, CardHeader, Docket, ErrorState, PageHeader, Segmented, Skeleton, StatusDot, Tag, TableSkeleton, cx } from '@/components/ui';
import { ExportButton } from '@/components/domain';
import { CategoryChart } from './CategoryChart';

const DEFAULTS = { from: '', to: '' };

type Preset = 'all' | '30d' | 'month' | 'fy' | 'custom';

function presetRange(p: Exclude<Preset, 'custom'>): { from: string; to: string } {
  const today = todayInput();
  const [y, m] = today.split('-').map(Number);
  switch (p) {
    case 'all':
      return { from: '', to: '' };
    case '30d':
      return { from: addDaysInput(today, -29), to: today };
    case 'month':
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case 'fy':
      // Indian financial year: 1 April to 31 March.
      return { from: `${m >= 4 ? y : y - 1}-04-01`, to: today };
  }
}

function currentPreset(from: string, to: string): Preset {
  for (const p of ['all', '30d', 'month', 'fy'] as const) {
    const r = presetRange(p);
    if (r.from === from && r.to === to) return p;
  }
  return 'custom';
}

export default function Reports() {
  usePage({ label: 'Office' }, { label: 'Reports' });
  const { can } = useAuth();
  const { values: f, set } = useUrlFilters(DEFAULTS);
  const period = { from: f.from, to: f.to };
  const preset = currentPreset(f.from, f.to);
  const canExport = can(P.REPORTS_EXPORT);

  const overview = useQuery({
    queryKey: ['reports', 'overview', period],
    queryFn: ({ signal }) => api.get<ReportsOverview>('/admin/reports/overview', period, signal),
    placeholderData: keepPreviousData,
  });
  const internships = useQuery({
    queryKey: ['reports', 'internships'],
    queryFn: ({ signal }) => api.get<InternshipReport>('/admin/reports/internships', undefined, signal),
  });
  const o = overview.data;
  const hideInternships = internships.isError && isApiError(internships.error) && internships.error.status === 403;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Grievance figures for the period you choose, village by village, ward by ward and officer by officer. Downloads use the same period."
      />

      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Segmented<Preset>
          label="Period"
          value={preset}
          onChange={(p) => p !== 'custom' && set(presetRange(p))}
          options={[
            { value: 'all', label: 'All time' },
            { value: '30d', label: 'Last 30 days' },
            { value: 'month', label: 'This month' },
            { value: 'fy', label: 'This financial year' },
            ...(preset === 'custom' ? [{ value: 'custom' as const, label: 'Custom' }] : []),
          ]}
        />
        <div className="flex items-center gap-2 text-sm text-ink-2">
          <label className="flex items-center gap-2">
            From
            <input type="date" className="control h-8 w-auto" value={f.from} max={f.to || todayInput()} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="flex items-center gap-2">
            to
            <input type="date" className="control h-8 w-auto" value={f.to} min={f.from || undefined} max={todayInput()} onChange={(e) => set({ to: e.target.value })} />
          </label>
        </div>
        {o && (
          <span className={cx('text-sm text-ink-3 transition-opacity', overview.isPlaceholderData && 'opacity-50')}>
            Showing <span className="font-mono text-xs text-ink-2">{o.period.label}</span>
          </span>
        )}
      </div>

      {overview.isError ? (
        <Card>
          <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
        </Card>
      ) : !o ? (
        <OverviewSkeleton />
      ) : (
        <div className={cx('flex flex-col gap-6 transition-opacity', overview.isPlaceholderData && 'opacity-60')}>
          <Figures
            items={[
              { label: 'Complaints received', value: fmtNumber(o.summary.total) },
              { label: 'Pending', value: fmtNumber(o.summary.open) },
              { label: 'Resolved or closed', value: fmtNumber(o.summary.resolved) },
              { label: 'Overdue now', value: fmtNumber(o.summary.overdue), tone: o.summary.overdue > 0 ? 'negative' : undefined },
              { label: 'Resolution rate', value: `${o.summary.resolutionRate}%` },
              { label: 'Days to resolve', value: o.summary.avgResolutionDays ?? '—', hint: 'On average' },
              {
                label: 'Citizen rating',
                value: o.summary.avgRating ? `${o.summary.avgRating} / 5` : '—',
                hint: o.summary.ratingCount ? `from ${fmtNumber(o.summary.ratingCount)} ratings` : 'No ratings yet',
              },
            ]}
          />

          <StatusBreakdown byStatus={o.summary.byStatus} total={o.summary.total} />
          {canExport && <Downloads period={period} label={o.period.label} />}

          <div className="grid items-start gap-6 2xl:grid-cols-2">
            <LocalityTable title="Village-wise" kind="Village" rows={o.villages} />
            <LocalityTable title="Ward-wise" kind="Ward" rows={o.wards} />
          </div>

          <Card>
            <CardHeader title="Category-wise" description="Sorted by number of complaints. Target days are the time allowed before a complaint is overdue." />
            <div className="grid items-start xl:grid-cols-[minmax(0,1fr)_420px]">
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th className="text-right">Target</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Pending</th>
                      <th className="text-right">Resolved</th>
                      <th className="text-right">Overdue</th>
                      <th className="text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {o.categories.map((c) => (
                      <tr key={c.id} className={c.total === 0 ? 'text-ink-4' : undefined}>
                        <td className="max-w-[240px] truncate">{c.name}</td>
                        <td className="text-right text-sm whitespace-nowrap text-ink-3 tabular-nums">{c.slaDays} days</td>
                        <Num v={c.total} strong />
                        <Num v={c.open} />
                        <Num v={c.resolved} />
                        <Num v={c.overdue} negative />
                        <td className="text-right text-sm whitespace-nowrap text-ink-2 tabular-nums">{c.total ? `${c.resolutionRate}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-line px-5 py-4 xl:border-t-0 xl:border-l">
                <CategoryChart rows={o.categories} />
              </div>
            </div>
          </Card>

          <OfficerTable rows={o.staff} hasStart={!!f.from} />
        </div>
      )}

      {!hideInternships && (
        <section className="mt-10 flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl text-ink">Internships</h2>
            <p className="text-sm text-ink-3">All time. The period above does not apply here.</p>
          </div>
          {internships.isError ? (
            <Card>
              <ErrorState error={internships.error} onRetry={() => void internships.refetch()} />
            </Card>
          ) : !internships.data ? (
            <>
              <FiguresSkeleton count={7} />
              <Card>
                <TableSkeleton rows={5} cols={6} />
              </Card>
            </>
          ) : (
            <InternshipSection r={internships.data} />
          )}
        </section>
      )}
    </>
  );
}

// ── Figures ─────────────────────────────────────────────────────────────────

function Figures({ items }: { items: { label: string; value: ReactNode; hint?: string; tone?: 'negative' }[] }) {
  return (
    <Card className="overflow-hidden">
      {/* Cells draw their right and bottom hairlines; the wrapper hides the outer ones. */}
      <div className="-mr-px -mb-px grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7">
        {items.map((i) => (
          <div key={i.label} className="flex flex-col gap-2 border-r border-b border-line px-5 py-4">
            <p className="text-sm text-ink-3">{i.label}</p>
            <p className={cx('text-2xl leading-none font-medium tabular-nums', i.tone === 'negative' ? 'text-negative-ink' : 'text-ink')}>{i.value}</p>
            {i.hint && <p className="text-xs text-ink-3">{i.hint}</p>}
          </div>
        ))}
      </div>
    </Card>
  );
}

function FiguresSkeleton({ count }: { count: number }) {
  return (
    <Card className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 px-5 py-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-14" />
        </div>
      ))}
    </Card>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading reports">
      <FiguresSkeleton count={7} />
      <Card className="flex flex-col gap-3 p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </Card>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <TableSkeleton rows={6} cols={5} />
        </Card>
        <Card>
          <TableSkeleton rows={6} cols={5} />
        </Card>
      </div>
    </div>
  );
}

// ── Status ──────────────────────────────────────────────────────────────────

function StatusBreakdown({ byStatus, total }: { byStatus: ReportsOverview['summary']['byStatus']; total: number }) {
  return (
    <Card>
      <CardHeader title="By status" description={`${fmtNumber(total)} complaints in the period`} />
      <div className="flex flex-col gap-4 px-5 py-4">
        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-raised" aria-hidden>
          {total > 0 &&
            COMPLAINT_STATUSES.filter((s) => byStatus[s] > 0).map((s) => (
              <span key={s} style={{ width: `${(byStatus[s] / total) * 100}%`, background: TONE[COMPLAINT_STATUS[s].tone] }} />
            ))}
        </div>
        <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-3 2xl:grid-cols-6">
          {COMPLAINT_STATUSES.map((s) => (
            <li key={s} className="flex items-center justify-between gap-3">
              <StatusDot meta={COMPLAINT_STATUS[s]} />
              <span className="text-sm tabular-nums">
                <span className="text-ink">{fmtNumber(byStatus[s])}</span>
                <span className="ml-2 inline-block w-10 text-right text-ink-3">{total ? `${Math.round((byStatus[s] / total) * 100)}%` : '—'}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

// ── Downloads ───────────────────────────────────────────────────────────────

function Downloads({ period, label }: { period: { from: string; to: string }; label: string }) {
  const files: { title: string; detail: string; format: 'Excel' | 'PDF'; path: string; query?: typeof period }[] = [
    {
      title: 'Complaints register',
      detail: 'Every complaint filed in the period, with status, officer and due date.',
      format: 'Excel',
      path: '/admin/reports/export/complaints.xlsx',
      query: period,
    },
    {
      title: 'Village and ward report',
      detail: 'Totals, pending, resolved and overdue for each village and ward.',
      format: 'Excel',
      path: '/admin/reports/export/localities.xlsx',
      query: period,
    },
    {
      title: 'Grievance summary',
      detail: 'A printable summary of the period for the MLA’s review.',
      format: 'PDF',
      path: '/admin/reports/export/summary.pdf',
      query: period,
    },
    {
      title: 'Internship applications',
      detail: 'All applications with student, status, placement and certificate. All time.',
      format: 'Excel',
      path: '/admin/reports/export/applications.xlsx',
    },
  ];
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Downloads" description={<>Files for the period <span className="font-mono text-xs">{label}</span>, except where noted.</>} />
      <ul className="-mr-px -mb-px grid sm:grid-cols-2 xl:grid-cols-4">
        {files.map((file) => (
          <li key={file.path} className="flex flex-col gap-3 border-r border-b border-line px-5 py-4">
            <div className="flex items-center gap-2">
              {file.format === 'PDF' ? <FileText className="shrink-0 text-ink-3" /> : <FileSpreadsheet className="shrink-0 text-ink-3" />}
              <span className="text-base text-ink">{file.title}</span>
              <Tag>{file.format}</Tag>
            </div>
            <p className="flex-1 text-sm text-ink-3">{file.detail}</p>
            <div>
              <ExportButton path={file.path} query={file.query} size="sm">
                Download
              </ExportButton>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ── Tables ──────────────────────────────────────────────────────────────────

function Num({ v, strong, negative }: { v: number; strong?: boolean; negative?: boolean }) {
  return (
    <td className={cx('text-right tabular-nums', v === 0 ? 'text-ink-4' : negative ? 'text-negative-ink' : strong ? 'text-ink' : 'text-ink-2')}>
      {fmtNumber(v)}
    </td>
  );
}

function Rate({ value, total }: { value: number; total: number }) {
  if (!total) return <td className="text-right text-sm text-ink-4">—</td>;
  return (
    <td className="text-right">
      <span className="inline-flex items-center justify-end gap-2">
        <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-raised sm:inline-block" aria-hidden>
          <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, value)}%` }} />
        </span>
        <span className="w-12 text-sm text-ink-2 tabular-nums">{value}%</span>
      </span>
    </td>
  );
}

function LocalityTable({ title, kind, rows }: { title: string; kind: 'Village' | 'Ward'; rows: LocalityBreakdown[] }) {
  const sum = rows.reduce(
    (a, r) => ({ total: a.total + r.total, open: a.open + r.open, resolved: a.resolved + r.resolved, overdue: a.overdue + r.overdue }),
    { total: 0, open: 0, resolved: 0, overdue: 0 },
  );
  const rate = sum.total ? Math.round((sum.resolved / sum.total) * 1000) / 10 : 0;
  return (
    <Card>
      <CardHeader title={title} description={`${rows.length} ${kind === 'Village' ? 'villages' : 'wards'} · ${fmtNumber(sum.total)} complaints`} />
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-3">No {kind === 'Village' ? 'villages' : 'wards'} are set up. Add them in Settings.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>{kind}</th>
                <th className="text-right">Total</th>
                <th className="text-right">Pending</th>
                <th className="text-right">Resolved</th>
                <th className="text-right">Overdue</th>
                <th className="text-right">Resolution rate</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.total === 0 ? 'text-ink-4' : undefined}>
                  <td className="max-w-[240px]">
                    <span className="flex items-baseline gap-2">
                      {r.code && <span className="w-8 shrink-0 font-mono text-xs text-ink-3">{r.code}</span>}
                      <span className="truncate">{r.name}</span>
                    </span>
                  </td>
                  <Num v={r.total} strong />
                  <Num v={r.open} />
                  <Num v={r.resolved} />
                  <Num v={r.overdue} negative />
                  <Rate value={r.resolutionRate} total={r.total} />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="[&>td]:h-11 [&>td]:border-t [&>td]:border-line [&>td]:bg-page [&>td]:px-3 [&>td:first-child]:pl-4 [&>td:last-child]:pr-4">
                <td className="text-sm text-ink-2">All {kind === 'Village' ? 'villages' : 'wards'}</td>
                <td className="text-right font-medium text-ink tabular-nums">{fmtNumber(sum.total)}</td>
                <td className="text-right text-ink-2 tabular-nums">{fmtNumber(sum.open)}</td>
                <td className="text-right text-ink-2 tabular-nums">{fmtNumber(sum.resolved)}</td>
                <td className={cx('text-right tabular-nums', sum.overdue ? 'text-negative-ink' : 'text-ink-4')}>{fmtNumber(sum.overdue)}</td>
                <td className="text-right text-sm text-ink-2 tabular-nums">{sum.total ? `${rate}%` : '—'}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}

function OfficerTable({ rows, hasStart }: { rows: StaffPerformance[]; hasStart: boolean }) {
  return (
    <Card>
      <CardHeader
        title="Officer workload"
        description={
          hasStart
            ? 'Open and overdue counts are as of today. Resolved counts fall within the period.'
            : 'Open and overdue counts are as of today. With no start date, resolved counts cover the last 30 days.'
        }
      />
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-3">No officer has complaints assigned or resolved in this period.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Officer</th>
                <th>Department</th>
                <th className="text-right">Open now</th>
                <th className="text-right">Resolved</th>
                <th className="text-right">Overdue</th>
                <th className="text-right">Average days to resolve</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="max-w-[280px] py-2">
                    <div className="flex flex-col">
                      <span className="truncate text-ink">{s.name}</span>
                      {s.designation && <span className="truncate text-sm text-ink-3">{s.designation}</span>}
                    </div>
                  </td>
                  <td className="max-w-[240px] truncate text-sm text-ink-2">{s.department ?? 'Office-wide'}</td>
                  <Num v={s.openAssigned} strong />
                  <Num v={s.resolvedInPeriod} />
                  <Num v={s.overdue} negative />
                  <td className="text-right text-ink-2 tabular-nums">{s.avgResolutionDays ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ── Internships ─────────────────────────────────────────────────────────────

function InternshipSection({ r }: { r: InternshipReport }) {
  const { can } = useAuth();
  const canOpen = can(P.INTERNSHIPS_MANAGE, P.APPLICATIONS_REVIEW);
  const pl = r.placements;
  return (
    <>
      <Figures
        items={[
          { label: 'Open opportunities', value: fmtNumber(r.openOpportunities) },
          { label: 'Applications', value: fmtNumber(r.totalApplications), hint: 'Not counting withdrawn' },
          { label: 'Awaiting review', value: fmtNumber(r.pendingReview) },
          { label: 'Shortlisted', value: fmtNumber(r.shortlisted) },
          { label: 'Selected', value: fmtNumber(r.selected) },
          { label: 'Completed', value: fmtNumber(r.completed) },
          { label: 'Rejected', value: fmtNumber(r.rejected) },
        ]}
      />
      <p className="text-sm text-ink-3">
        Placements: <span className="text-ink-2 tabular-nums">{fmtNumber(pl.offered)}</span> {pl.offered === 1 ? 'offer' : 'offers'} waiting for the student ·{' '}
        <span className="text-ink-2 tabular-nums">{fmtNumber(pl.confirmed)}</span> confirmed ·{' '}
        <span className="text-ink-2 tabular-nums">{fmtNumber(pl.ongoing)}</span> ongoing ·{' '}
        <span className="text-ink-2 tabular-nums">{fmtNumber(pl.completed)}</span> completed ·{' '}
        <span className="text-ink-2 tabular-nums">{fmtNumber(pl.declined)}</span> declined
      </p>
      <Card>
        <CardHeader title="By opportunity" description="Archived opportunities are left out." />
        {r.internships.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-3">No internship opportunities yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[130px]">Code</th>
                  <th>Opportunity</th>
                  <th>Status</th>
                  <th>Apply by</th>
                  <th className="text-right">Openings</th>
                  <th className="text-right">Applications</th>
                  <th className="text-right">Selected</th>
                  <th className="text-right">Completed</th>
                </tr>
              </thead>
              <tbody>
                {r.internships.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <Docket value={i.code} />
                    </td>
                    <td className="max-w-[360px] truncate">
                      {canOpen ? (
                        <Link to={`/internships/${i.id}`} className="text-ink hover:text-accent">
                          {i.title}
                        </Link>
                      ) : (
                        <span className="text-ink">{i.title}</span>
                      )}
                    </td>
                    <td>
                      <StatusDot meta={INTERNSHIP_STATUS[i.status]} />
                    </td>
                    <td className="text-sm whitespace-nowrap text-ink-3 tabular-nums">{fmtDate(i.applicationDeadline)}</td>
                    <Num v={i.openings} />
                    <Num v={i.applications} strong />
                    <Num v={i.selected} />
                    <Num v={i.completed} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
