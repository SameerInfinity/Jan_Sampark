import { Link, useNavigate } from 'react-router';
import { Inbox, Paperclip } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useList, useMeta, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { COMPLAINT_STATUS, COMPLAINT_STATUSES, PRIORITY, PRIORITIES } from '@/lib/status';
import { fmtDate, fmtDue, fmtNumber } from '@/lib/format';
import type { ComplaintListItem, ComplaintStatus, Paged, WithStatusCounts } from '@/lib/types';
import { Card, Docket, EmptyState, ErrorState, PageHeader, Pagination, StatusDot, TableSkeleton, Tabs, cx } from '@/components/ui';
import {
  CategoryOptions,
  ClearFilters,
  ExportButton,
  FilterBar,
  FilterSelect,
  LocalityOptions,
  SearchInput,
} from '@/components/domain';

const DEFAULTS = {
  status: '',
  q: '',
  categoryId: '',
  localityId: '',
  priority: '',
  assignedToId: '',
  overdue: '',
  from: '',
  to: '',
  sort: 'newest',
  page: '1',
};

const PAGE_SIZE = 25;

export default function ComplaintList() {
  usePage({ label: 'Grievances' }, { label: 'Complaints' });
  const navigate = useNavigate();
  const { can } = useAuth();
  const meta = useMeta();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);
  const seesAll = can(P.COMPLAINTS_VIEW);

  const query = {
    status: f.status || undefined,
    q: f.q,
    categoryId: f.categoryId,
    localityId: f.localityId,
    priority: f.priority,
    assignedToId: f.assignedToId,
    overdue: f.overdue,
    from: f.from,
    to: f.to,
    sort: f.sort,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  };
  const list = useList<Paged<ComplaintListItem> & WithStatusCounts<ComplaintStatus>>(['complaints'], '/admin/complaints', query);
  const counts = list.data?.statusCounts ?? {};
  const all = COMPLAINT_STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);

  const { page: _page, pageSize: _ps, ...exportQuery } = query;

  return (
    <>
      <PageHeader
        title="Complaints"
        description={
          seesAll
            ? 'The grievance register. Every complaint filed through the app, with its docket number.'
            : 'Complaints assigned to you. Update them as the work moves on the ground.'
        }
        actions={
          can(P.REPORTS_EXPORT) && (
            <ExportButton path="/admin/reports/export/complaints.xlsx" query={exportQuery}>
              Export to Excel
            </ExportButton>
          )
        }
      />

      <Card>
        <Tabs
          value={(f.status || 'ALL') as ComplaintStatus | 'ALL'}
          onChange={(v) => set({ status: v === 'ALL' ? '' : v })}
          items={[
            { value: 'ALL' as const, label: 'All', count: list.data ? all : undefined },
            ...COMPLAINT_STATUSES.map((s) => ({
              value: s,
              label: COMPLAINT_STATUS[s].label,
              tone: COMPLAINT_STATUS[s].tone,
              count: list.data ? (counts[s] ?? 0) : undefined,
            })),
          ]}
        />

        <FilterBar>
          <SearchInput
            value={f.q}
            onChange={(q) => set({ q })}
            placeholder={can(P.CITIZENS_VIEW) ? 'Docket, title, citizen or phone' : 'Docket, title or citizen'}
            className="w-72"
          />
          <FilterSelect label="Category" value={f.categoryId} onChange={(categoryId) => set({ categoryId })}>
            <option value="">All categories</option>
            <CategoryOptions meta={meta.data} />
          </FilterSelect>
          <FilterSelect label="Village or ward" value={f.localityId} onChange={(localityId) => set({ localityId })}>
            <option value="">All villages and wards</option>
            <LocalityOptions meta={meta.data} />
          </FilterSelect>
          <FilterSelect label="Priority" value={f.priority} onChange={(priority) => set({ priority })}>
            <option value="">Any priority</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY[p].label}
              </option>
            ))}
          </FilterSelect>
          {seesAll && (
            <FilterSelect label="Assigned to" value={f.assignedToId} onChange={(assignedToId) => set({ assignedToId })}>
              <option value="">Anyone</option>
              <option value="me">Assigned to me</option>
              <option value="unassigned">Not assigned</option>
              <optgroup label="Officers">
                {(meta.data?.staff ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            </FilterSelect>
          )}
        </FilterBar>
        <FilterBar className="py-2.5">
          <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
            Filed from
            <input type="date" className="control h-9 w-auto" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
            to
            <input type="date" className="control h-9 w-auto" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </label>
          <label className="ml-2 flex h-9 cursor-pointer items-center gap-2 text-sm text-ink-2">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={f.overdue === 'true'}
              onChange={(e) => set({ overdue: e.target.checked ? 'true' : '' })}
            />
            Overdue only
          </label>
          <div className="ml-auto flex items-center gap-2">
            <ClearFilters active={active} onClear={reset} />
            <FilterSelect label="Sort" value={f.sort} onChange={(sort) => set({ sort })}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="due">Due date</option>
              <option value="priority">Priority</option>
              <option value="updated">Recently updated</option>
            </FilterSelect>
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={10} cols={6} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState
            icon={<Inbox size={18} />}
            title={active ? 'No complaints match these filters' : seesAll ? 'No complaints yet' : 'Nothing is assigned to you'}
          >
            {active ? 'Clear a filter or widen the date range.' : 'Complaints filed through the Jan Sampark app appear here.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[150px]">Docket</th>
                  <th>Complaint</th>
                  <th>Status</th>
                  <th className="hidden xl:table-cell">Priority</th>
                  <th className="hidden xl:table-cell">Assigned to</th>
                  <th className="max-xl:text-right">Due</th>
                  <th className="hidden text-right xl:table-cell">Filed</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((c) => {
                  const open = c.status !== 'RESOLVED' && c.status !== 'CLOSED';
                  return (
                    <tr key={c.id} className="row-link" onClick={() => navigate(`/grievances/${c.trackingId}`)}>
                      <td>
                        <Link to={`/grievances/${c.trackingId}`} onClick={(e) => e.stopPropagation()} className="rounded-xs">
                          <Docket value={c.trackingId} />
                        </Link>
                      </td>
                      <td className="max-w-[420px] py-2 max-xl:w-full max-xl:max-w-0">
                        <div className="flex flex-col">
                          <span className="truncate text-ink">{c.title}</span>
                          <span className="truncate text-sm text-ink-3">
                            {c.category.name} · {c.locality.name}
                            {/* Narrow screens fold assignee and priority into this line. */}
                            <span className="xl:hidden">
                              {c.assignedTo ? ` · ${c.assignedTo.name}` : ''}
                              {c.priority === 'HIGH' || c.priority === 'URGENT' ? (
                                <span className={PRIORITY[c.priority].className}> · {PRIORITY[c.priority].label}</span>
                              ) : null}
                            </span>
                            {c.attachmentCount > 0 && (
                              <span className="ml-2 inline-flex items-center gap-1 align-middle">
                                <Paperclip size={12} aria-label="Attachments" />
                                {c.attachmentCount}
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td>
                        <StatusDot meta={COMPLAINT_STATUS[c.status]} />
                      </td>
                      <td className={cx('hidden text-sm whitespace-nowrap xl:table-cell', PRIORITY[c.priority].className)}>{PRIORITY[c.priority].label}</td>
                      <td className="hidden max-w-[200px] xl:table-cell">
                        {c.assignedTo ? (
                          <div className="flex flex-col">
                            <span className="truncate text-ink-2">{c.assignedTo.name}</span>
                            {c.department && <span className="truncate text-xs text-ink-3">{c.department.name}</span>}
                          </div>
                        ) : c.department ? (
                          <span className="text-sm text-ink-2">{c.department.name}</span>
                        ) : (
                          <span className="text-sm text-ink-4">Not assigned</span>
                        )}
                      </td>
                      <td className="text-sm whitespace-nowrap tabular-nums max-xl:text-right">
                        {!open ? (
                          <span className="text-ink-4">—</span>
                        ) : c.isOverdue ? (
                          <span className="text-negative-ink">{fmtDue(c.dueAt)}</span>
                        ) : (
                          <span className="text-ink-2">{c.dueAt ? fmtDate(c.dueAt) : '—'}</span>
                        )}
                      </td>
                      <td className="hidden text-right text-sm whitespace-nowrap text-ink-3 tabular-nums xl:table-cell">{fmtDate(c.createdAt)}</td>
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
      {list.data && <p className="mt-3 text-xs text-ink-3">{fmtNumber(list.data.total)} complaints match. Times are shown in IST.</p>}
    </>
  );
}
