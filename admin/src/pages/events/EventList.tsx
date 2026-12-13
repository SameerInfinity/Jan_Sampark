import { Link, useNavigate } from 'react-router';
import { CalendarRange, Plus } from 'lucide-react';
import { useList, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { EVENT_STATUS, EVENT_STATUSES, EVENT_TYPE } from '@/lib/status';
import { fmtDate, fmtNumber, fmtTime, fmtWeekday } from '@/lib/format';
import type { EventStatus, OfficeEvent, Paged } from '@/lib/types';
import { Card, EmptyState, ErrorState, LinkButton, PageHeader, Pagination, Segmented, StatusDot, TableSkeleton, Tabs, cx } from '@/components/ui';
import { FilterBar } from '@/components/domain';
import { registrationState } from './shared';

const DEFAULTS = { status: '', when: 'upcoming', page: '1' };
const PAGE_SIZE = 25;
type When = 'upcoming' | 'past' | 'all';

export default function EventList() {
  usePage({ label: 'Public outreach' }, { label: 'Events' });
  const navigate = useNavigate();
  const { values: f, set } = useUrlFilters(DEFAULTS);
  const when: When = f.when === 'past' || f.when === 'all' ? f.when : 'upcoming';
  const query = { status: f.status || undefined, when, page: Number(f.page) || 1, pageSize: PAGE_SIZE };
  const list = useList<Paged<OfficeEvent>>(['events'], '/admin/events', query);

  return (
    <>
      <PageHeader
        title="Events"
        description="Public meetings, Janata Darbar, health camps and workshops. Citizens see published events in the app and register there."
        actions={
          <LinkButton to="/events/new" variant="primary" icon={<Plus />}>
            New event
          </LinkButton>
        }
      />

      <Card>
        <Tabs
          value={(f.status || 'ALL') as EventStatus | 'ALL'}
          onChange={(v) => set({ status: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'All' },
            ...EVENT_STATUSES.map((s) => ({ value: s, label: EVENT_STATUS[s].label, tone: EVENT_STATUS[s].tone })),
          ]}
        />
        <FilterBar className="py-2.5">
          <Segmented<When>
            label="When"
            value={when}
            onChange={(v) => set({ when: v })}
            options={[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
              { value: 'all', label: 'All dates' },
            ]}
          />
          {list.data && (
            <p className="ml-auto text-sm text-ink-3 tabular-nums">
              {fmtNumber(list.data.total)} {list.data.total === 1 ? 'event' : 'events'}
            </p>
          )}
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState
            icon={<CalendarRange size={18} />}
            title={when === 'upcoming' ? 'No upcoming events' : when === 'past' ? 'No past events' : 'No events yet'}
            action={
              when !== 'past' && (
                <LinkButton to="/events/new" size="sm" icon={<Plus />}>
                  New event
                </LinkButton>
              )
            }
          >
            {f.status ? 'Try another status, or look at all dates.' : 'Events you plan for the constituency are listed here, soonest first.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[170px]">When</th>
                  <th>Event</th>
                  <th>Venue</th>
                  <th className="text-right">Registered</th>
                  <th>Registration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((e) => {
                  const reg = registrationState(e);
                  return (
                    <tr key={e.id} className="row-link" onClick={() => navigate(`/events/${e.id}`)}>
                      <td className="py-2 text-sm whitespace-nowrap tabular-nums">
                        <div className="flex flex-col">
                          <span className="text-ink">
                            {fmtWeekday(e.startsAt)}, {fmtDate(e.startsAt)}
                          </span>
                          <span className="text-xs text-ink-3">
                            {fmtTime(e.startsAt)}
                            {e.endsAt ? ` – ${fmtTime(e.endsAt)}` : ''}
                          </span>
                        </div>
                      </td>
                      <td className="max-w-[360px] py-2">
                        <div className="flex flex-col">
                          <Link to={`/events/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="truncate rounded-xs text-ink">
                            {e.title}
                          </Link>
                          <span className="truncate text-sm text-ink-3">{EVENT_TYPE[e.type]}</span>
                        </div>
                      </td>
                      <td className="max-w-[260px] py-2">
                        <div className="flex flex-col">
                          <span className="truncate text-ink-2">{e.venue}</span>
                          <span className="truncate text-sm text-ink-3">{e.locality?.name ?? 'Whole constituency'}</span>
                        </div>
                      </td>
                      <td className="text-right whitespace-nowrap tabular-nums">
                        <span className="text-ink">{fmtNumber(e.registeredCount)}</span>
                        <span className="text-ink-3">{e.capacity !== null ? ` / ${fmtNumber(e.capacity)}` : ''}</span>
                      </td>
                      <td className={cx('text-sm whitespace-nowrap', reg.open ? 'text-ink-2' : 'text-ink-3')}>{reg.label}</td>
                      <td>
                        <StatusDot meta={EVENT_STATUS[e.status]} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {list.data && list.data.total > list.data.pageSize && (
          <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} busy={list.isFetching} onPage={(p) => set({ page: String(p) })} />
        )}
      </Card>
      <p className="mt-3 text-xs text-ink-3">Registered counts every person coming, including family members. Times are shown in IST.</p>
    </>
  );
}
