import { Link, useNavigate } from 'react-router';
import { Users } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useList, useMeta, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { fmtDate, fmtNumber, fmtPhone, fmtRelative } from '@/lib/format';
import type { CitizenListItem, Paged } from '@/lib/types';
import { Card, EmptyState, ErrorState, PageHeader, Pagination, TableSkeleton, Tabs, cx } from '@/components/ui';
import { ClearFilters, ExportButton, FilterBar, FilterSelect, LocalityOptions, SearchInput } from '@/components/domain';
import { AccountStatus } from './shared';
import { ROLE_LABEL } from './labels';

const DEFAULTS = { role: '', q: '', localityId: '', status: '', page: '1' };
const PAGE_SIZE = 25;

export default function CitizenList() {
  usePage({ label: 'People' }, { label: 'Citizens' });
  const navigate = useNavigate();
  const { can } = useAuth();
  const meta = useMeta();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);

  const filters = { q: f.q, role: f.role, localityId: f.localityId, status: f.status };
  const list = useList<Paged<CitizenListItem>>(['citizens'], '/admin/citizens', { ...filters, page: Number(f.page), pageSize: PAGE_SIZE });

  return (
    <>
      <PageHeader
        title="Citizens"
        description="People registered on the Jan Sampark app: citizens who file complaints and book appointments, and students who apply for internships."
        actions={
          can(P.REPORTS_EXPORT) && (
            <ExportButton path="/admin/citizens/export.xlsx" query={filters}>
              Export to Excel
            </ExportButton>
          )
        }
      />

      <Card>
        <Tabs
          value={(f.role || 'ALL') as 'ALL' | 'CITIZEN' | 'STUDENT'}
          onChange={(v) => set({ role: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'Everyone' },
            { value: 'CITIZEN' as const, label: 'Citizens' },
            { value: 'STUDENT' as const, label: 'Students' },
          ]}
        />
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Name, phone or college" className="w-72" />
          <FilterSelect label="Village or ward" value={f.localityId} onChange={(localityId) => set({ localityId })}>
            <option value="">All villages and wards</option>
            <LocalityOptions meta={meta.data} />
          </FilterSelect>
          <FilterSelect label="Account status" value={f.status} onChange={(status) => set({ status })}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </FilterSelect>
          <div className="ml-auto">
            <ClearFilters active={active} onClear={reset} />
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={10} cols={7} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState icon={<Users size={18} />} title={active ? 'Nobody matches these filters' : 'No one has registered yet'}>
            {active ? 'Clear a filter or search by another name or number.' : 'Citizens and students appear here after they sign up in the app.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Village or ward</th>
                  <th className="text-right">Complaints</th>
                  <th className="text-right">Applications</th>
                  <th>Registered</th>
                  <th>Last seen</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((u) => (
                  <tr key={u.id} className="row-link" onClick={() => navigate(`/citizens/${u.id}`)}>
                    <td className="max-w-[280px] py-2">
                      <div className="flex flex-col">
                        <Link to={`/citizens/${u.id}`} onClick={(e) => e.stopPropagation()} className="truncate rounded-xs text-ink hover:text-accent">
                          {u.name}
                        </Link>
                        <span className="truncate text-sm text-ink-3">
                          {ROLE_LABEL[u.role]}
                          {u.institution ? ` · ${u.institution}` : ''}
                        </span>
                      </div>
                    </td>
                    <td className="text-sm whitespace-nowrap text-ink-2 tabular-nums">{fmtPhone(u.phone)}</td>
                    <td className="max-w-[200px] truncate text-sm text-ink-2">{u.locality?.name ?? <span className="text-ink-4">—</span>}</td>
                    <td className={cx('text-right tabular-nums', u.complaintCount ? 'text-ink' : 'text-ink-4')}>{fmtNumber(u.complaintCount)}</td>
                    <td className={cx('text-right tabular-nums', u.applicationCount ? 'text-ink' : 'text-ink-4')}>{fmtNumber(u.applicationCount)}</td>
                    <td className="text-sm whitespace-nowrap text-ink-3 tabular-nums">{fmtDate(u.createdAt)}</td>
                    <td className="text-sm whitespace-nowrap text-ink-3 tabular-nums" title={u.lastLoginAt ? fmtDate(u.lastLoginAt) : undefined}>
                      {u.lastLoginAt ? fmtRelative(u.lastLoginAt) : 'Never'}
                    </td>
                    <td>
                      <AccountStatus active={u.isActive} />
                    </td>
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
      <p className="mt-3 text-xs text-ink-3">Opening a citizen’s record is written to the audit log. Times are shown in IST.</p>
    </>
  );
}
