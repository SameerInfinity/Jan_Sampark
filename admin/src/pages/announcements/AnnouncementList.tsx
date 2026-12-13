import { Link, useNavigate } from 'react-router';
import { ImageIcon, Megaphone, Plus } from 'lucide-react';
import { useList, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { ANNOUNCEMENT_TYPE, CONTENT_STATUS, CONTENT_STATUSES } from '@/lib/status';
import { fmtDate, fmtNumber } from '@/lib/format';
import type { Announcement, AnnouncementType, ContentStatus, Paged, WithStatusCounts } from '@/lib/types';
import { Card, EmptyState, ErrorState, LinkButton, PageHeader, Pagination, StatusDot, TableSkeleton, Tabs, Tag, cx } from '@/components/ui';
import { ClearFilters, FilterBar, FilterSelect, SearchInput } from '@/components/domain';
import { audienceLabel, isExpired } from './util';

const DEFAULTS = { status: '', type: '', q: '', page: '1' };
const PAGE_SIZE = 20;
const TYPES = Object.keys(ANNOUNCEMENT_TYPE) as AnnouncementType[];

export default function AnnouncementList() {
  usePage({ label: 'Public outreach' }, { label: 'Announcements' });
  const navigate = useNavigate();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);

  const list = useList<Paged<Announcement> & WithStatusCounts<ContentStatus>>(['announcements'], '/admin/announcements', {
    status: f.status || undefined,
    type: f.type || undefined,
    q: f.q || undefined,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  });
  const counts = list.data?.statusCounts ?? {};
  const all = CONTENT_STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Notices sent to citizens through the app. Drafts go out only after a publisher approves them."
        actions={
          <LinkButton to="/announcements/new" variant="primary" icon={<Plus />}>
            New announcement
          </LinkButton>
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
              label: CONTENT_STATUS[s].label,
              tone: CONTENT_STATUS[s].tone,
              count: list.data ? (counts[s] ?? 0) : undefined,
            })),
          ]}
        />
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Search titles" className="w-72" />
          <FilterSelect label="Type" value={f.type} onChange={(type) => set({ type })}>
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {ANNOUNCEMENT_TYPE[t]}
              </option>
            ))}
          </FilterSelect>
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
            icon={<Megaphone size={18} />}
            title={active ? 'No announcements match these filters' : 'No announcements yet'}
            action={
              !active && (
                <LinkButton to="/announcements/new" size="sm" icon={<Plus />}>
                  Write the first one
                </LinkButton>
              )
            }
          >
            {active ? 'Clear a filter to see more.' : 'Write a notice for citizens. It stays a draft until it is published.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th>Announcement</th>
                  <th className="hidden xl:table-cell">Type</th>
                  <th>Audience</th>
                  <th>Status</th>
                  <th className="hidden xl:table-cell">Written by</th>
                  <th className="text-right">Date</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((a) => {
                  const expired = a.status === 'PUBLISHED' && isExpired(a.expiresAt);
                  return (
                    <tr key={a.id} className="row-link" onClick={() => navigate(`/announcements/${a.id}`)}>
                      <td className="max-w-[240px] py-2 xl:max-w-[440px]">
                        <div className="flex flex-col">
                          <span className="flex min-w-0 items-center gap-2">
                            <Link to={`/announcements/${a.id}`} onClick={(e) => e.stopPropagation()} className="truncate rounded-xs text-ink">
                              {a.title}
                            </Link>
                            {a.isPinned && <Tag tone="accent">Pinned</Tag>}
                            {a.imageUrl && <ImageIcon size={14} className="shrink-0 text-ink-3" aria-label="Has an image" />}
                          </span>
                          <span className="truncate text-sm text-ink-3">
                            <span className="xl:hidden">{ANNOUNCEMENT_TYPE[a.type]} · </span>
                            {a.body}
                          </span>
                        </div>
                      </td>
                      <td className="hidden text-sm whitespace-nowrap text-ink-2 xl:table-cell">{ANNOUNCEMENT_TYPE[a.type]}</td>
                      <td className="max-w-[180px] truncate text-sm text-ink-2">{audienceLabel(a.audience, a.locality)}</td>
                      <td>
                        <span className="flex items-center gap-2">
                          <StatusDot meta={CONTENT_STATUS[a.status]} />
                          {expired && <Tag>Expired</Tag>}
                        </span>
                      </td>
                      <td className="hidden text-sm whitespace-nowrap text-ink-2 xl:table-cell">{a.createdBy?.name ?? '—'}</td>
                      <td className="text-right whitespace-nowrap">
                        <span className="flex flex-col items-end">
                          <span className="text-sm text-ink-2 tabular-nums">{fmtDate(a.publishedAt ?? a.updatedAt)}</span>
                          <span className="text-xs text-ink-3">{a.publishedAt ? 'Published' : 'Last edited'}</span>
                        </span>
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
      {list.data && <p className="mt-3 text-xs text-ink-3">{fmtNumber(list.data.total)} announcements match. Times are shown in IST.</p>}
    </>
  );
}
