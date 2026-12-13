import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useList, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { APPLICATION_STATUS, APPLICATION_STATUSES, INTERNSHIP_STATUS, PLACEMENT_STATUS } from '@/lib/status';
import { fmtDate, fmtNumber } from '@/lib/format';
import type { ApplicationListItem, ApplicationStatus, InternshipListItem, Paged, WithStatusCounts } from '@/lib/types';
import { Card, Docket, EmptyState, ErrorState, PageHeader, Pagination, StatusDot, TableSkeleton, Tabs, cx } from '@/components/ui';
import { ClearFilters, ExportButton, FilterBar, FilterSelect, SearchInput } from '@/components/domain';
import { yearOfStudy } from './shared';

const DEFAULTS = { status: '', q: '', internshipId: '', page: '1' };
const PAGE_SIZE = 25;

export default function ApplicationList() {
  usePage({ label: 'Internships' }, { label: 'Applications' });
  const navigate = useNavigate();
  const { can } = useAuth();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);

  const list = useList<Paged<ApplicationListItem> & WithStatusCounts<ApplicationStatus>>(['applications'], '/admin/applications', {
    status: f.status || undefined,
    q: f.q,
    internshipId: f.internshipId,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  });
  const internships = useQuery({
    queryKey: ['internships', 'options'],
    queryFn: () => api.get<Paged<InternshipListItem>>('/admin/internships', { status: ['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED'], pageSize: 100 }),
    staleTime: 5 * 60_000,
  });

  const counts = list.data?.statusCounts ?? {};
  const all = APPLICATION_STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const chosen = internships.data?.items.find((i) => i.id === f.internshipId);

  return (
    <>
      <PageHeader
        title="Applications"
        description="Every application students have sent through the app, by reference number. Review, shortlist and select from here."
        actions={
          can(P.REPORTS_EXPORT) && (
            <ExportButton path="/admin/reports/export/applications.xlsx" query={{ internshipId: f.internshipId }}>
              {chosen ? `Export ${chosen.code}` : 'Export to Excel'}
            </ExportButton>
          )
        }
      />

      <Card>
        <Tabs
          value={(f.status || 'ALL') as ApplicationStatus | 'ALL'}
          onChange={(v) => set({ status: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'All', count: list.data ? all : undefined },
            ...APPLICATION_STATUSES.map((s) => ({
              value: s,
              label: APPLICATION_STATUS[s].label,
              tone: APPLICATION_STATUS[s].tone,
              count: list.data ? (counts[s] ?? 0) : undefined,
            })),
          ]}
        />
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Reference, student or college" className="w-72" />
          <FilterSelect label="Opportunity" value={f.internshipId} onChange={(internshipId) => set({ internshipId })} className="max-w-[360px]">
            <option value="">All opportunities</option>
            {(internships.data?.items ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} · {i.title}
                {i.status !== 'OPEN' ? ` (${INTERNSHIP_STATUS[i.status].label.toLowerCase()})` : ''}
              </option>
            ))}
          </FilterSelect>
          <div className="ml-auto">
            <ClearFilters active={active} onClear={reset} />
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={10} cols={6} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState icon={<GraduationCap size={18} />} title={active ? 'No applications match' : 'No applications yet'}>
            {active ? 'Try another tab, opportunity or search.' : 'When students apply in the app, their applications appear here.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[150px]">Reference</th>
                  <th>Student</th>
                  <th>Opportunity</th>
                  <th>Status</th>
                  <th>Placement</th>
                  <th className="text-right">Applied</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((a) => (
                  <tr key={a.id} className="row-link" onClick={() => navigate(`/applications/${a.referenceNo}`)}>
                    <td>
                      <Link to={`/applications/${a.referenceNo}`} onClick={(e) => e.stopPropagation()} className="rounded-xs">
                        <Docket value={a.referenceNo} />
                      </Link>
                    </td>
                    <td className="max-w-[320px] py-2">
                      <div className="flex flex-col">
                        <span className="truncate text-ink">{a.student.name}</span>
                        <span className="truncate text-sm text-ink-3">
                          {[a.student.institution, a.student.course, yearOfStudy(a.student.yearOfStudy)].filter(Boolean).join(' · ') || 'Profile incomplete'}
                        </span>
                      </div>
                    </td>
                    <td className="max-w-[300px] py-2">
                      <div className="flex flex-col">
                        <span className="truncate text-ink-2">{a.internship.title}</span>
                        <span className="font-mono text-xs text-ink-3">{a.internship.code}</span>
                      </div>
                    </td>
                    <td>
                      <StatusDot meta={APPLICATION_STATUS[a.status]} />
                    </td>
                    <td>
                      {a.placementStatus ? (
                        <StatusDot meta={PLACEMENT_STATUS[a.placementStatus]} className="text-ink-3" />
                      ) : (
                        <span className="text-sm text-ink-4">—</span>
                      )}
                    </td>
                    <td className="text-right text-sm whitespace-nowrap text-ink-3 tabular-nums">{fmtDate(a.createdAt)}</td>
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
      {list.data && (
        <p className="mt-3 text-xs text-ink-3">
          {fmtNumber(list.data.total)} applications match.
          {can(P.REPORTS_EXPORT) && ' The Excel export lists every application, or those for the chosen opportunity.'}
        </p>
      )}
    </>
  );
}
