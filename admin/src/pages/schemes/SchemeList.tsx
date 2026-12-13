import { Link, useNavigate } from 'react-router';
import { Landmark, Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useList, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { CONTENT_STATUSES, SCHEME_LEVEL, SCHEME_STATUS } from '@/lib/status';
import { fmtDate, fmtNumber } from '@/lib/format';
import type { ContentStatus, Paged, WithStatusCounts } from '@/lib/types';
import { Card, EmptyState, ErrorState, LinkButton, PageHeader, Pagination, StatusDot, TableSkeleton, Tabs, cx } from '@/components/ui';
import { ClearFilters, FilterBar, SearchInput } from '@/components/domain';
import { VerificationCell } from './Verification';
import type { SchemeRecord } from './util';

const DEFAULTS = { status: '', q: '', page: '1' };
const PAGE_SIZE = 20;

export default function SchemeList() {
  usePage({ label: 'Public outreach' }, { label: 'Schemes' });
  const navigate = useNavigate();
  const { can } = useAuth();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);

  const list = useList<Paged<SchemeRecord> & WithStatusCounts<ContentStatus>>(['schemes'], '/admin/schemes', {
    status: f.status || undefined,
    q: f.q || undefined,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  });
  const counts = list.data?.statusCounts ?? {};
  const all = CONTENT_STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const canManage = can(P.SCHEMES_MANAGE);

  return (
    <>
      <PageHeader
        title="Schemes"
        description="Schemes explained for citizens. Each is checked against the official source before it shows in the app."
        actions={
          canManage && (
            <LinkButton to="/schemes/new" variant="primary" icon={<Plus />}>
              New scheme
            </LinkButton>
          )
        }
      />

      <Card>
        <Tabs
          value={(f.status || 'ALL') as ContentStatus | 'ALL'}
          onChange={(v) => set({ status: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'All', count: list.data ? all : undefined },
            ...CONTENT_STATUSES.map((s) => ({
              value: s,
              label: SCHEME_STATUS[s].label,
              tone: SCHEME_STATUS[s].tone,
              count: list.data ? (counts[s] ?? 0) : undefined,
            })),
          ]}
        />
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Search scheme names" className="w-72" />
          <div className="ml-auto">
            <ClearFilters active={active} onClear={reset} />
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState
            icon={<Landmark size={18} />}
            title={active ? 'No schemes match' : 'No schemes yet'}
            action={
              !active &&
              canManage && (
                <LinkButton to="/schemes/new" size="sm" icon={<Plus />}>
                  Add a scheme
                </LinkButton>
              )
            }
          >
            {active ? 'Try another name or clear the filter.' : 'Add the schemes citizens ask about most, with eligibility and the documents they need.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th>Scheme</th>
                  <th className="hidden xl:table-cell">Category</th>
                  <th className="hidden xl:table-cell">Department</th>
                  <th>Verification</th>
                  <th>Status</th>
                  <th className="hidden text-right xl:table-cell">Updated</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((s) => (
                  <tr key={s.id} className="row-link" onClick={() => navigate(`/schemes/${s.id}`)}>
                    <td className="max-w-[300px] py-2 xl:max-w-[360px]">
                      <div className="flex flex-col">
                        <Link to={`/schemes/${s.id}`} onClick={(e) => e.stopPropagation()} className="truncate rounded-xs text-ink">
                          {s.title}
                        </Link>
                        <span className="truncate text-sm text-ink-3">
                          <span className="xl:hidden">
                            {s.category} · {SCHEME_LEVEL[s.level]} ·{' '}
                          </span>
                          {s.summary}
                        </span>
                      </div>
                    </td>
                    <td className="hidden py-2 whitespace-nowrap xl:table-cell">
                      <span className="flex flex-col">
                        <span className="text-sm text-ink-2">{s.category}</span>
                        <span className="text-xs text-ink-3">{SCHEME_LEVEL[s.level]}</span>
                      </span>
                    </td>
                    <td className="hidden max-w-[180px] truncate text-sm text-ink-2 xl:table-cell" title={s.department}>
                      {s.department}
                    </td>
                    <td className="max-w-[200px] py-2">
                      <VerificationCell s={s} />
                    </td>
                    <td>
                      <StatusDot meta={SCHEME_STATUS[s.status]} />
                    </td>
                    <td className="hidden text-right text-sm whitespace-nowrap text-ink-3 tabular-nums xl:table-cell">{fmtDate(s.updatedAt)}</td>
                  </tr>
                ))}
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
      {list.data && <p className="mt-3 text-xs text-ink-3">{fmtNumber(list.data.total)} schemes match.</p>}
    </>
  );
}
