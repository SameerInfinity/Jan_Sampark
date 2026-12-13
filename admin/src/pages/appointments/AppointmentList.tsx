import { Link, useNavigate } from 'react-router';
import { CalendarClock, CalendarDays, Users } from 'lucide-react';
import { useList, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { APPOINTMENT_STATUS, APPOINTMENT_STATUSES } from '@/lib/status';
import { fmtDate, fmtNumber, fmtTime, fmtWeekday, fromDateInput } from '@/lib/format';
import type { Appointment, AppointmentStatus, Paged, WithStatusCounts } from '@/lib/types';
import { Card, Docket, EmptyState, ErrorState, LinkButton, PageHeader, Pagination, StatusDot, TableSkeleton, Tabs, cx } from '@/components/ui';
import { ClearFilters, FilterBar, SearchInput } from '@/components/domain';

const DEFAULTS = { status: '', q: '', from: '', to: '', page: '1' };
const PAGE_SIZE = 25;

export default function AppointmentList() {
  usePage({ label: 'Appointments' }, { label: 'Requests' });
  const navigate = useNavigate();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);

  const query = {
    status: f.status || undefined,
    q: f.q,
    // The API compares against the scheduled time, or the preferred date if none is set yet.
    from: fromDateInput(f.from) ?? undefined,
    to: fromDateInput(f.to) ?? undefined,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  };
  const list = useList<Paged<Appointment> & WithStatusCounts<AppointmentStatus>>(['appointments'], '/admin/appointments', query);
  const counts = list.data?.statusCounts ?? {};
  const all = APPOINTMENT_STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Appointment requests"
        description="Citizens ask to meet the MLA from the app. Confirm a time, suggest another one, or decline with a reason."
        actions={
          <LinkButton to="/appointments/slots" icon={<CalendarClock />}>
            Office hours
          </LinkButton>
        }
      />

      <Card>
        <Tabs
          value={(f.status || 'ALL') as AppointmentStatus | 'ALL'}
          onChange={(v) => set({ status: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'All', count: list.data ? all : undefined },
            ...APPOINTMENT_STATUSES.map((s) => ({
              value: s,
              label: APPOINTMENT_STATUS[s].label,
              tone: APPOINTMENT_STATUS[s].tone,
              count: list.data ? (counts[s] ?? 0) : undefined,
            })),
          ]}
        />

        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Reference, citizen or purpose" className="w-72" />
          <div className="flex items-center gap-2 xl:ml-2">
            <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
              Date from
              <input type="date" className="control h-9 w-auto" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
              to
              <input type="date" className="control h-9 w-auto" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })} />
            </label>
          </div>
          <div className="ml-auto">
            <ClearFilters active={active} onClear={reset} />
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={10} cols={7} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState icon={<CalendarDays size={18} />} title={active ? 'No requests match these filters' : 'No appointment requests yet'}>
            {active ? 'Clear a filter or widen the dates.' : 'Requests made from the Jan Sampark app appear here, with the time the citizen chose.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[140px]">Reference</th>
                  <th>Citizen</th>
                  <th>Reason</th>
                  <th className="text-right">People</th>
                  <th>Asked for</th>
                  <th>Scheduled</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((a) => (
                  <tr key={a.id} className="row-link" onClick={() => navigate(`/appointments/${a.referenceNo}`)}>
                    <td>
                      <Link to={`/appointments/${a.referenceNo}`} onClick={(e) => e.stopPropagation()} className="rounded-xs">
                        <Docket value={a.referenceNo} />
                      </Link>
                    </td>
                    <td className="max-w-[160px] py-2 xl:max-w-[200px]">
                      <div className="flex flex-col">
                        <span className="truncate text-ink">{a.citizen.name}</span>
                        {a.citizen.citizenProfile && <span className="truncate text-sm text-ink-3">{a.citizen.citizenProfile.locality.name}</span>}
                      </div>
                    </td>
                    <td className="max-w-[200px] py-2 xl:max-w-[340px]">
                      <div className="flex flex-col">
                        <span className="truncate text-ink-2">{a.reasonLabel}</span>
                        <span className="truncate text-sm text-ink-3" title={a.purpose}>
                          {a.purpose}
                        </span>
                      </div>
                    </td>
                    <td className="text-right tabular-nums">
                      {a.peopleCount > 1 ? (
                        <span className="inline-flex items-center gap-1.5 text-ink-2">
                          <Users size={14} className="text-ink-3" aria-hidden />
                          {fmtNumber(a.peopleCount)}
                        </span>
                      ) : (
                        <span className="text-ink-3">1</span>
                      )}
                    </td>
                    <td className="text-sm whitespace-nowrap tabular-nums">
                      <WhenCell date={a.slot?.startsAt ?? a.preferredDate} withTime={!!a.slot} />
                    </td>
                    <td className="text-sm whitespace-nowrap tabular-nums">
                      {a.scheduledAt ? <WhenCell date={a.scheduledAt} withTime strong /> : <span className="text-ink-4">—</span>}
                    </td>
                    <td>
                      <StatusDot meta={APPOINTMENT_STATUS[a.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {list.data && list.data.total > 0 && (
          <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} busy={list.isFetching} onPage={(p) => set({ page: String(p) })} />
        )}
      </Card>
      {list.data && (
        <p className="mt-3 text-xs text-ink-3">
          {fmtNumber(list.data.total)} {list.data.total === 1 ? 'request matches' : 'requests match'}. Open requests are listed first. Times are shown in IST.
        </p>
      )}
    </>
  );
}

/** "Mon, 14 Dec 2026" over "12:00 pm" (or "Any time" when only a date was asked for). */
function WhenCell({ date, withTime, strong }: { date: string; withTime: boolean; strong?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className={strong ? 'text-ink' : 'text-ink-2'}>
        {fmtWeekday(date)}, {fmtDate(date)}
      </span>
      <span className="text-xs text-ink-3">{withTime ? fmtTime(date) : 'Any time that day'}</span>
    </div>
  );
}
