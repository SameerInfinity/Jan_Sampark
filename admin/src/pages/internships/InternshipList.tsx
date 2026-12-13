import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BriefcaseBusiness, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useList, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { INTERNSHIP_STATUS, WORK_MODE } from '@/lib/status';
import { fmtDate, fmtNumber } from '@/lib/format';
import type { InternshipListItem, InternshipStatus, Paged } from '@/lib/types';
import { Card, Docket, EmptyState, ErrorState, LinkButton, PageHeader, Pagination, StatusDot, TableSkeleton, Tabs, cx } from '@/components/ui';
import { ClearFilters, FilterBar, SearchInput } from '@/components/domain';
import { ALL_INTERNSHIP_STATUSES, deadlineState } from './shared';

const DEFAULTS = { status: '', q: '', page: '1' };
const PAGE_SIZE = 25;
const TAB_ORDER: InternshipStatus[] = ['OPEN', 'DRAFT', 'CLOSED', 'ARCHIVED'];

export default function InternshipList() {
  usePage({ label: 'Internships' }, { label: 'Opportunities' });
  const navigate = useNavigate();
  const { can } = useAuth();
  const canManage = can(P.INTERNSHIPS_MANAGE);
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);

  const list = useList<Paged<InternshipListItem>>(['internships'], '/admin/internships', {
    status: f.status || undefined,
    q: f.q,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  });

  // The API has no status counts for opportunities; an office runs only a handful, so count them here.
  const everything = useQuery({
    queryKey: ['internships', 'counts'],
    queryFn: () => api.get<Paged<InternshipListItem>>('/admin/internships', { status: ALL_INTERNSHIP_STATUSES, pageSize: 100 }),
    staleTime: 30_000,
  });
  const counts = everything.data && everything.data.total <= everything.data.items.length ? countBy(everything.data.items) : null;
  const visibleTotal = counts ? TAB_ORDER.filter((s) => s !== 'ARCHIVED').reduce((sum, s) => sum + (counts[s] ?? 0), 0) : undefined;

  return (
    <>
      <PageHeader
        title="Opportunities"
        description="Internships offered by the constituency office. Students find them and apply in the Jan Sampark app."
        actions={
          canManage && (
            <LinkButton to="/internships/new" variant="primary" icon={<Plus />}>
              New opportunity
            </LinkButton>
          )
        }
      />

      <Card>
        <Tabs
          value={(f.status || 'ALL') as InternshipStatus | 'ALL'}
          onChange={(v) => set({ status: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'Current', count: visibleTotal },
            ...TAB_ORDER.map((s) => ({
              value: s,
              label: INTERNSHIP_STATUS[s].label,
              tone: INTERNSHIP_STATUS[s].tone,
              count: counts ? (counts[s] ?? 0) : undefined,
            })),
          ]}
        />
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Title or OPP number" className="w-72" />
          {f.status === '' && <p className="ml-1 text-sm text-ink-3">Archived opportunities are left out of this view.</p>}
          <div className="ml-auto">
            <ClearFilters active={active} onClear={reset} />
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState
            icon={<BriefcaseBusiness size={18} />}
            title={active ? 'No opportunities match' : 'No opportunities yet'}
            action={
              !active && canManage ? (
                <LinkButton to="/internships/new" size="sm" icon={<Plus />}>
                  New opportunity
                </LinkButton>
              ) : undefined
            }
          >
            {active ? 'Try another tab or clear the search.' : 'Post an internship and students can apply from the app.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[130px]">Number</th>
                  <th>Opportunity</th>
                  <th>Mode</th>
                  <th>Applications close</th>
                  <th className="text-right">Applied</th>
                  <th className="text-right">To review</th>
                  <th className="text-right">Shortlisted</th>
                  <th className="text-right">Selected</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((i) => {
                  const dl = deadlineState(i);
                  const c = i.applicationCounts;
                  return (
                    <tr key={i.id} className="row-link" onClick={() => navigate(`/internships/${i.id}`)}>
                      <td>
                        <Link to={`/internships/${i.id}`} onClick={(e) => e.stopPropagation()} className="rounded-xs">
                          <Docket value={i.code} />
                        </Link>
                      </td>
                      <td className="max-w-[380px] py-2">
                        <div className="flex flex-col">
                          <span className="truncate text-ink">{i.title}</span>
                          <span className="truncate text-sm text-ink-3">
                            {i.department} · {i.durationWeeks} weeks
                          </span>
                        </div>
                      </td>
                      <td className="text-sm whitespace-nowrap text-ink-2">{WORK_MODE[i.mode]}</td>
                      <td className="text-sm whitespace-nowrap tabular-nums">
                        <div className="flex flex-col">
                          <span className={dl.passed && i.status === 'OPEN' ? 'text-ink-3' : 'text-ink-2'}>{fmtDate(i.applicationDeadline)}</span>
                          {dl.note && <span className={cx('text-xs', dl.tone === 'negative' ? 'text-negative-ink' : dl.tone === 'warning' ? 'text-warning-ink' : 'text-ink-3')}>{dl.note}</span>}
                        </div>
                      </td>
                      <Count n={c.total} />
                      <Count n={c.pendingReview} strong />
                      <Count n={c.shortlisted} />
                      <td className="text-right font-mono text-sm whitespace-nowrap tabular-nums">
                        <span className={c.selected > 0 ? 'text-ink' : 'text-ink-4'}>{fmtNumber(c.selected)}</span>
                        <span className="text-ink-3"> of {fmtNumber(i.openings)}</span>
                      </td>
                      <td>
                        <StatusDot meta={INTERNSHIP_STATUS[i.status]} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {list.data && list.data.total > 0 && (
          <Pagination
            page={list.data.page}
            pageSize={list.data.pageSize}
            total={list.data.total}
            busy={list.isFetching}
            onPage={(p) => set({ page: String(p) })}
          />
        )}
      </Card>
      <p className="mt-3 text-xs text-ink-3">Application counts leave out withdrawn applications. Selected includes completed internships.</p>
    </>
  );
}

function Count({ n, strong }: { n: number; strong?: boolean }) {
  return (
    <td className={cx('text-right font-mono text-sm tabular-nums', n === 0 ? 'text-ink-4' : strong ? 'font-medium text-ink' : 'text-ink-2')}>
      {fmtNumber(n)}
    </td>
  );
}

function countBy(items: InternshipListItem[]) {
  const out: Partial<Record<InternshipStatus, number>> = {};
  for (const i of items) out[i.status] = (out[i.status] ?? 0) + 1;
  return out;
}
