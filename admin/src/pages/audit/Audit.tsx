import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, ScrollText, X } from 'lucide-react';
import { useList, useMeta, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { fmtDate, fmtDateTime, fmtNumber, fmtTime } from '@/lib/format';
import type { AuditEntry, Paged, Role } from '@/lib/types';
import { Card, EmptyState, ErrorState, PageHeader, Pagination, TableSkeleton, cx } from '@/components/ui';
import { ClearFilters, FilterBar, FilterSelect, SearchInput } from '@/components/domain';

const DEFAULTS = { q: '', actorId: '', action: '', entityType: '', entityId: '', from: '', to: '', page: '1' };
const PAGE_SIZE = 50;

/** Record types written to the log, with the words the office uses for them. */
const ENTITY: Record<string, string> = {
  User: 'Person',
  Complaint: 'Complaint',
  InternshipApplication: 'Internship application',
  Internship: 'Internship',
  Certificate: 'Certificate',
  Scheme: 'Scheme',
  Announcement: 'Announcement',
  Event: 'Event',
  Appointment: 'Appointment',
  AppointmentSlot: 'Appointment slot',
  ComplaintCategory: 'Complaint category',
  Department: 'Department',
  Locality: 'Village or ward',
  AppSetting: 'Office settings',
  Report: 'Report',
  StoredFile: 'File',
};

const ROLE: Record<Role, string> = { ADMIN: 'MLA', STAFF: 'Staff', CITIZEN: 'Citizen', STUDENT: 'Student' };

/** Where a logged record can be opened in this dashboard. */
function recordPath(e: AuditEntry): string | null {
  if (!e.entityId) return null;
  switch (e.entityType) {
    case 'Complaint':
      return `/grievances/${e.entityId}`;
    case 'InternshipApplication':
      return `/applications/${e.entityId}`;
    case 'Internship':
      return `/internships/${e.entityId}`;
    case 'Appointment':
      return `/appointments/${e.entityId}`;
    case 'Event':
      return `/events/${e.entityId}`;
    case 'Announcement':
      return `/announcements/${e.entityId}`;
    case 'Scheme':
      return `/schemes/${e.entityId}`;
    case 'User':
      return e.action.startsWith('citizen.') ? `/citizens/${e.entityId}` : null;
    default:
      return null;
  }
}

type AuditPage = Paged<AuditEntry> & { actions: string[] };

export default function Audit() {
  usePage({ label: 'Office' }, { label: 'Audit log' });
  const meta = useMeta();
  const { values: f, set, reset, active } = useUrlFilters(DEFAULTS);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const query = {
    q: f.q,
    actorId: f.actorId,
    action: f.action,
    entityType: f.entityType,
    entityId: f.entityId,
    from: f.from,
    to: f.to,
    page: Number(f.page),
    pageSize: PAGE_SIZE,
  };
  const list = useList<AuditPage>(['audit'], '/admin/audit-logs', query);
  const actions = list.data?.actions ?? [];
  const groups = [...new Set(actions.map((a) => a.split('.')[0]))];

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who did what, and when. Every sign-in, change, export and visit to a citizen’s record is written here and cannot be edited."
      />

      <Card>
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Search the summary" className="w-64" />
          <FilterSelect label="Person" value={f.actorId} onChange={(actorId) => set({ actorId })}>
            <option value="">Anyone</option>
            {(meta.data?.staff ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Action" value={f.action} onChange={(action) => set({ action })}>
            <option value="">Any action</option>
            {groups.map((g) => (
              <optgroup key={g} label={g.charAt(0).toUpperCase() + g.slice(1).replace(/_/g, ' ')}>
                <option value={`${g}.`}>Any {g.replace(/_/g, ' ')} action</option>
                {actions
                  .filter((a) => a.startsWith(`${g}.`))
                  .map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
              </optgroup>
            ))}
          </FilterSelect>
          <FilterSelect label="Record type" value={f.entityType} onChange={(entityType) => set({ entityType, entityId: '' })}>
            <option value="">Any record</option>
            {Object.entries(ENTITY).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </FilterSelect>
        </FilterBar>
        <FilterBar className="py-2.5">
          <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
            From
            <input type="date" className="control h-9 w-auto" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="flex h-9 items-center gap-2 text-sm text-ink-2">
            to
            <input type="date" className="control h-9 w-auto" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </label>
          {f.entityId && (
            <span className="ml-2 inline-flex h-7 items-center gap-1.5 rounded-md border border-accent-line bg-accent-soft pr-1 pl-2.5 text-sm text-accent">
              One record <span className="font-mono text-xs">{f.entityId.slice(0, 8)}…</span>
              <button type="button" aria-label="Show all records" onClick={() => set({ entityId: '' })} className="rounded-xs p-0.5 hover:bg-accent-line/40">
                <X size={14} />
              </button>
            </span>
          )}
          <div className="ml-auto">
            <ClearFilters active={active} onClear={reset} />
          </div>
        </FilterBar>

        {list.isLoading ? (
          <TableSkeleton rows={12} cols={5} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && list.data.items.length === 0 ? (
          <EmptyState icon={<ScrollText size={18} />} title={active ? 'No entries match these filters' : 'The log is empty'}>
            {active ? 'Clear a filter or widen the date range.' : 'Entries appear as soon as anyone signs in or changes something.'}
          </EmptyState>
        ) : (
          <div className={cx('overflow-x-auto transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-[150px]">When</th>
                  <th>Who</th>
                  <th>Action</th>
                  <th>Record</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((e) => {
                  const expanded = open.has(e.id);
                  return (
                    <Fragment key={e.id}>
                      <tr className={cx('row-link', expanded && '[&>td]:border-b-0 [&>td]:bg-page')} onClick={() => toggle(e.id)} aria-expanded={expanded}>
                        <td className="py-2 whitespace-nowrap">
                          <span className="flex items-start gap-2">
                            <ChevronRight
                              size={14}
                              aria-hidden
                              className={cx('mt-0.5 shrink-0 text-ink-3 transition-transform duration-150', expanded && 'rotate-90')}
                            />
                            <span className="flex flex-col tabular-nums">
                              <span className="text-sm text-ink-2">{fmtDate(e.createdAt)}</span>
                              <span className="text-xs text-ink-3">{fmtTime(e.createdAt)}</span>
                            </span>
                          </span>
                        </td>
                        <td className="max-w-[200px] py-2">
                          {e.actor ? (
                            <div className="flex flex-col">
                              <span className="truncate text-ink">{e.actor.name}</span>
                              <span className="text-xs text-ink-3">{ROLE[e.actor.role]}</span>
                            </div>
                          ) : (
                            <span className="text-ink-3">System</span>
                          )}
                        </td>
                        <td className="font-mono text-xs whitespace-nowrap text-ink-2">{e.action}</td>
                        <td className="text-sm whitespace-nowrap text-ink-2">{ENTITY[e.entityType] ?? e.entityType}</td>
                        <td className="max-w-[460px] truncate text-ink" title={e.summary ?? undefined}>
                          {e.summary ?? <span className="text-ink-4">—</span>}
                        </td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={5} className="bg-page py-4">
                            <EntryDetail e={e} onRecord={() => set({ entityType: e.entityType, entityId: e.entityId ?? '' })} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
      {list.data && <p className="mt-3 text-xs text-ink-3">{fmtNumber(list.data.total)} entries match. Newest first. Times are shown in IST.</p>}
    </>
  );
}

function EntryDetail({ e, onRecord }: { e: AuditEntry; onRecord: () => void }) {
  const path = recordPath(e);
  const hasMeta = e.metadata && Object.keys(e.metadata).length > 0;
  return (
    <div className="grid gap-x-8 gap-y-4 pl-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <dl className="grid grid-cols-[max-content_1fr] content-start gap-x-6 gap-y-2.5 text-sm">
        <dt className="text-ink-3">Recorded</dt>
        <dd className="text-ink tabular-nums">{fmtDateTime(e.createdAt)}</dd>
        {e.summary && (
          <>
            <dt className="text-ink-3">Summary</dt>
            <dd className="text-ink">{e.summary}</dd>
          </>
        )}
        <dt className="text-ink-3">Record</dt>
        <dd className="flex flex-col gap-1">
          <span className="text-ink">{ENTITY[e.entityType] ?? e.entityType}</span>
          {e.entityId && <span className="font-mono text-xs break-all text-ink-2">{e.entityId}</span>}
          {e.entityId && (
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              {path && (
                <Link to={path} className="text-accent hover:text-accent-hover">
                  Open record
                </Link>
              )}
              <button type="button" onClick={onRecord} className="text-accent hover:text-accent-hover">
                Show its full history
              </button>
            </span>
          )}
        </dd>
        <dt className="text-ink-3">IP address</dt>
        <dd className="font-mono text-xs text-ink-2">{e.ip ?? '—'}</dd>
        <dt className="text-ink-3">Device</dt>
        <dd className="text-xs break-all text-ink-2">{e.userAgent ?? '—'}</dd>
      </dl>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-sm text-ink-3">Details</span>
        {hasMeta ? (
          <pre className="max-h-64 overflow-auto rounded-md border border-line bg-card px-3 py-2.5 font-mono text-xs leading-5 whitespace-pre-wrap text-ink-2">
            {JSON.stringify(e.metadata, null, 2)}
          </pre>
        ) : (
          <span className="text-sm text-ink-4">No further details were recorded.</span>
        )}
      </div>
    </div>
  );
}
