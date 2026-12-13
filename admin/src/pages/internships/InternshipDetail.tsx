import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Ellipsis, Pencil } from 'lucide-react';
import { api, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { APPLICATION_STATUS, INTERNSHIP_STATUS, WORK_MODE } from '@/lib/status';
import { fmtDate, fmtDateTime, fmtMoney, fmtNumber, plural } from '@/lib/format';
import type { ApplicationStatus, Internship, InternshipDetail as Detail, InternshipStatus } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Docket,
  ErrorState,
  Facts,
  LinkButton,
  MenuItem,
  PageHeader,
  Popover,
  Skeleton,
  StatusDot,
  Tag,
  cx,
  useToast,
} from '@/components/ui';
import { DetailSection } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';
import { deadlineState, internshipBody } from './shared';

const PIPELINE: ApplicationStatus[] = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'SELECTED', 'COMPLETED', 'REJECTED', 'WITHDRAWN'];

export default function InternshipDetail() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['internship', id],
    queryFn: () => api.get<Detail>(`/admin/internships/${encodeURIComponent(id)}`),
  });
  const i = query.data;
  usePage({ label: 'Internships' }, { label: 'Opportunities', to: '/internships' }, { label: i?.code ?? 'Opportunity', mono: !!i });

  // Opportunity links use the record id; anything else is answered with 400 by the API.
  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="opportunity" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!i) return <DetailSkeleton />;
  return <InternshipView i={i} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading opportunity">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-7 w-[420px]" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="mb-6 h-[84px] w-full rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="flex flex-col gap-3 p-6">
          {[0, 1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-4 w-full" />
          ))}
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <Skeleton key={n} className="h-4 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}

type Move = { to: InternshipStatus; title: string; confirm: string; description: string; danger?: boolean };

/** The status changes offered from each status. The first is the main action. */
function moves(i: Internship): Move[] {
  const open: Move = {
    to: 'OPEN',
    title: i.status === 'DRAFT' ? 'Open for applications' : 'Reopen applications',
    confirm: i.status === 'DRAFT' ? 'Open for applications' : 'Reopen',
    description: `Students will see ${i.code} in the app and can apply until ${fmtDate(i.applicationDeadline)}.`,
  };
  const close: Move = {
    to: 'CLOSED',
    title: 'Close applications',
    confirm: 'Close applications',
    description: 'No new applications will be accepted. Applicants keep their status and you can still review them.',
  };
  const archive: Move = {
    to: 'ARCHIVED',
    title: 'Archive opportunity',
    confirm: 'Archive',
    description: 'It is hidden from students and from the current list. Applications and certificates are kept.',
    danger: true,
  };
  const restore: Move = {
    to: 'CLOSED',
    title: 'Restore opportunity',
    confirm: 'Restore',
    description: 'It moves back to Closed. Reopen it when you want applications again.',
  };
  switch (i.status) {
    case 'DRAFT':
      return [open, archive];
    case 'OPEN':
      return [close, archive];
    case 'CLOSED':
      return [open, archive];
    case 'ARCHIVED':
      return [restore];
  }
}

function InternshipView({ i }: { i: Detail }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const canManage = can(P.INTERNSHIPS_MANAGE);
  const [move, setMove] = useState<Move | null>(null);
  const dl = deadlineState(i);
  const options = moves(i);
  const [primary, ...rest] = options;
  // Opening with a past deadline is refused by the API, so send them to the form instead.
  const needsNewDeadline = primary.to === 'OPEN' && i.status !== 'ARCHIVED' && dl.passed;

  const counts = i.statusCounts;
  const total = PIPELINE.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const filled = (counts.SELECTED ?? 0) + (counts.COMPLETED ?? 0);

  const apply = async (m: Move) => {
    const updated = await api.put<Internship>(`/admin/internships/${i.id}`, internshipBody(i, m.to));
    qc.setQueryData<Detail>(['internship', i.id], (old) => (old ? { ...old, ...updated, createdBy: old.createdBy, statusCounts: old.statusCounts } : old));
    void qc.invalidateQueries({ queryKey: ['internships'] });
    void qc.invalidateQueries({ queryKey: ['internship', i.id] });
    toast.success(`${i.code} is now ${INTERNSHIP_STATUS[m.to].label.toLowerCase()}`);
  };

  return (
    <>
      <PageHeader
        meta={
          <>
            <Docket value={i.code} stamp />
            <StatusDot meta={INTERNSHIP_STATUS[i.status]} />
            <span className="text-sm text-ink-3">{WORK_MODE[i.mode]}</span>
            {dl.note && <Tag tone={dl.tone === 'negative' ? 'negative' : 'warning'}>{dl.note}</Tag>}
          </>
        }
        title={i.title}
        description={`${i.department} · ${i.location} · ${plural(i.durationWeeks, 'week')}`}
        actions={
          canManage && (
            <>
              {needsNewDeadline ? (
                <LinkButton to={`/internships/${i.id}/edit`} variant="primary" icon={<Pencil />} title="The deadline has passed. Set a new one to reopen.">
                  Set a new deadline
                </LinkButton>
              ) : (
                <>
                  <Button variant={primary.danger ? 'secondary' : 'primary'} onClick={() => setMove(primary)}>
                    {primary.title}
                  </Button>
                  <LinkButton to={`/internships/${i.id}/edit`} icon={<Pencil />}>
                    Edit
                  </LinkButton>
                </>
              )}
              {rest.length > 0 && (
                <Popover
                  trigger={(props) => (
                    <Button {...props} aria-label="More actions" className="px-2.5">
                      <Ellipsis />
                    </Button>
                  )}
                >
                  {(close) => (
                    <div role="menu">
                      {rest.map((m) => (
                        <MenuItem
                          key={m.to}
                          danger={m.danger}
                          icon={m.to === 'ARCHIVED' ? <Archive /> : <ArchiveRestore />}
                          onClick={() => {
                            close();
                            setMove(m);
                          }}
                        >
                          {m.title}
                        </MenuItem>
                      ))}
                    </div>
                  )}
                </Popover>
              )}
            </>
          )
        }
      />

      <Card className="mb-6">
        <CardHeader
          className={total === 0 ? 'border-b-0' : undefined}
          title="Applications"
          description={total === 0 ? 'No one has applied yet.' : `${plural(total, 'application')} so far, including withdrawn.`}
          actions={
            total > 0 && (
              <Link to={`/applications?internshipId=${i.id}`} className="text-sm text-accent hover:text-accent-hover">
                Open all applications
              </Link>
            )
          }
        />
        {total > 0 && (
          <div className="grid grid-cols-4 xl:grid-cols-7">
            {PIPELINE.map((s, n) => {
              const count = counts[s] ?? 0;
              return (
                <Link
                  key={s}
                  to={`/applications?internshipId=${i.id}&status=${s}`}
                  className={cx(
                    'flex flex-col gap-1.5 border-line px-5 py-4 transition-colors hover:bg-raised',
                    n > 0 && 'xl:border-l',
                    n % 4 !== 0 && 'max-xl:border-l',
                    n >= 4 && 'max-xl:border-t',
                  )}
                >
                  <StatusDot meta={APPLICATION_STATUS[s]} className="text-ink-3" />
                  <span className={cx('text-2xl leading-none tabular-nums', count === 0 ? 'text-ink-4' : 'text-ink')}>{fmtNumber(count)}</span>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="flex min-w-0 flex-col gap-7 p-6">
          <DetailSection title="About the role">
            <p className="max-w-[72ch] text-md leading-6 whitespace-pre-line text-ink">{i.description}</p>
          </DetailSection>
          {i.responsibilities.length > 0 && (
            <DetailSection title="Responsibilities">
              <ol className="flex max-w-[72ch] flex-col gap-2">
                {i.responsibilities.map((r, n) => (
                  <li key={n} className="flex gap-3 text-base text-ink">
                    <span className="w-5 shrink-0 text-right font-mono text-xs leading-6 text-ink-3 tabular-nums">{n + 1}.</span>
                    <span className="leading-6">{r}</span>
                  </li>
                ))}
              </ol>
            </DetailSection>
          )}
          <DetailSection title="Who can apply">
            <p className="max-w-[72ch] text-base leading-6 whitespace-pre-line text-ink">{i.eligibility}</p>
          </DetailSection>
          {i.skillsRequired.length > 0 && (
            <DetailSection title="Skills">
              <div className="flex flex-wrap gap-1.5">
                {i.skillsRequired.map((s) => (
                  <Tag key={s}>{s}</Tag>
                ))}
              </div>
            </DetailSection>
          )}
        </Card>

        <div className="flex flex-col gap-6 lg:sticky lg:top-20">
          <Card>
            <CardHeader title="Seats" />
            <div className="flex flex-col gap-3 px-5 py-4">
              <p className="text-base text-ink">
                <span className="font-medium tabular-nums">{fmtNumber(filled)}</span>
                <span className="text-ink-3"> of {plural(i.openings, 'opening')} filled</span>
              </p>
              <div className="flex h-1.5 gap-0.5" aria-hidden>
                {i.openings <= 24 ? (
                  Array.from({ length: i.openings }, (_, n) => (
                    <span key={n} className={cx('h-full flex-1 rounded-full', n < filled ? 'bg-accent' : 'bg-sunken')} />
                  ))
                ) : (
                  <span className="h-full flex-1 overflow-hidden rounded-full bg-sunken">
                    <span className="block h-full bg-accent" style={{ width: `${Math.min(100, (filled / i.openings) * 100)}%` }} />
                  </span>
                )}
              </div>
              {filled >= i.openings && <p className="text-sm text-ink-3">All openings are filled. Raise the number of openings to select more students.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Details" />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Department', value: i.department },
                  { label: 'Location', value: i.location },
                  { label: 'Work mode', value: WORK_MODE[i.mode] },
                  { label: 'Duration', value: plural(i.durationWeeks, 'week') },
                  {
                    label: 'Stipend',
                    value: i.stipend ? <span className="tabular-nums">{fmtMoney(i.stipend)} per month</span> : <span className="text-ink-3">Unpaid</span>,
                  },
                  { label: 'Starts', value: i.startDate ? <span className="tabular-nums">{fmtDate(i.startDate)}</span> : <span className="text-ink-3">Not fixed</span> },
                  {
                    label: 'Applications close',
                    value: (
                      <span className="flex flex-col">
                        <span className="tabular-nums">{fmtDate(i.applicationDeadline)}</span>
                        {dl.note && <span className={cx('text-sm', dl.tone === 'negative' ? 'text-negative-ink' : 'text-warning-ink')}>{dl.note}</span>}
                      </span>
                    ),
                  },
                  {
                    label: 'Created',
                    value: (
                      <span className="flex flex-col">
                        <span className="tabular-nums">{fmtDate(i.createdAt)}</span>
                        {i.createdBy && <span className="text-sm text-ink-3">by {i.createdBy.name}</span>}
                      </span>
                    ),
                  },
                  { label: 'Last updated', value: <span className="tabular-nums">{fmtDateTime(i.updatedAt)}</span> },
                ]}
              />
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={!!move}
        onClose={() => setMove(null)}
        title={move ? `${move.title}?` : ''}
        description={move?.description}
        confirmLabel={move?.confirm ?? 'Confirm'}
        danger={move?.danger}
        onConfirm={() => (move ? apply(move) : undefined)}
      />
    </>
  );
}
