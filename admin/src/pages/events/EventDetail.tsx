import { useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MapPin, Pencil, Send, Undo2, UsersRound } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { usePage } from '@/lib/page';
import { EVENT_STATUS, EVENT_TYPE, REGISTRATION_STATUS } from '@/lib/status';
import { fmtDate, fmtDateTime, fmtNumber, fmtPhone, fmtShortDate, fmtTime, fmtWeekday, plural } from '@/lib/format';
import type { EventDetail as Detail, RegistrationStatus } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Facts,
  Field,
  FieldError,
  LinkButton,
  PageHeader,
  Segmented,
  Skeleton,
  StatusDot,
  TableSkeleton,
  Tag,
  Textarea,
  cx,
  useToast,
} from '@/components/ui';
import { DetailSection, SearchInput } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';
import { registrationState } from './shared';

export default function EventDetail() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['event', id],
    queryFn: () => api.get<Detail>(`/admin/events/${encodeURIComponent(id)}`),
  });
  const e = query.data;
  usePage({ label: 'Public outreach' }, { label: 'Events', to: '/events' }, { label: e?.title ?? 'Event' });

  // The API answers 400 for an id that is not a UUID, 404 for one that does not exist.
  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="event" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!e) return <DetailSkeleton />;
  return <EventView e={e} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading event">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-7 w-[420px]" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="grid grid-cols-4 gap-4 border-b border-line px-5 py-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-6 w-12" />
              </div>
            ))}
          </div>
          <TableSkeleton rows={6} cols={5} />
        </Card>
        <Card className="p-5">
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function useEventUpdate() {
  const qc = useQueryClient();
  return (data: Detail) => {
    qc.setQueryData(['event', data.id], data);
    void qc.invalidateQueries({ queryKey: ['events'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

const when = (e: Detail) =>
  `${fmtWeekday(e.startsAt)}, ${fmtDate(e.startsAt)} · ${fmtTime(e.startsAt)}${e.endsAt ? ` – ${fmtDate(e.endsAt) === fmtDate(e.startsAt) ? fmtTime(e.endsAt) : fmtDateTime(e.endsAt)}` : ''}`;

function EventView({ e }: { e: Detail }) {
  const toast = useToast();
  const update = useEventUpdate();
  const [dialog, setDialog] = useState<null | 'publish' | 'cancel' | 'complete'>(null);
  const open = e.status === 'DRAFT' || e.status === 'PUBLISHED';
  const started = new Date(e.startsAt) <= new Date();
  const reg = registrationState(e);

  const about = (
    <Card className="p-6">
      <DetailSection title="About this event">
        <p className="text-md leading-6 whitespace-pre-line text-ink">{e.description}</p>
        <Translations e={e} />
      </DetailSection>
    </Card>
  );

  return (
    <>
      <PageHeader
        meta={
          <>
            <StatusDot meta={EVENT_STATUS[e.status]} />
            <span className="text-sm text-ink-3">{EVENT_TYPE[e.type]}</span>
          </>
        }
        title={e.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="tabular-nums">{when(e)}</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="text-ink-4" aria-hidden />
              {e.venue}
            </span>
          </span>
        }
        actions={
          open && (
            <>
              {e.status === 'DRAFT' && (
                <Button variant="primary" icon={<Send />} onClick={() => setDialog('publish')}>
                  Publish
                </Button>
              )}
              {e.status === 'PUBLISHED' && (
                <Button variant={started ? 'primary' : 'secondary'} onClick={() => setDialog('complete')}>
                  Mark completed
                </Button>
              )}
              <LinkButton to={`/events/${e.id}/edit`} icon={<Pencil />}>
                Edit
              </LinkButton>
              <Button variant="danger" onClick={() => setDialog('cancel')}>
                Cancel event
              </Button>
            </>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          {e.status === 'DRAFT' && about}
          <Registrations e={e} />
          {e.status !== 'DRAFT' && about}
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-20">
          <Card>
            <CardHeader title="Details" />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Type', value: EVENT_TYPE[e.type] },
                  {
                    label: 'Starts',
                    value: (
                      <span className="tabular-nums">
                        {fmtWeekday(e.startsAt)}, {fmtDateTime(e.startsAt)}
                      </span>
                    ),
                  },
                  { label: 'Ends', value: <span className="tabular-nums">{fmtDateTime(e.endsAt)}</span>, hidden: !e.endsAt },
                  { label: 'Venue', value: e.venue },
                  { label: 'For', value: e.locality ? e.locality.name : 'Whole constituency' },
                  { label: 'Capacity', value: e.capacity !== null ? <span className="tabular-nums">{plural(e.capacity, 'person', 'people')}</span> : 'No limit' },
                  { label: 'Registration', value: reg.label },
                  { label: 'Created by', value: e.createdBy?.name ?? '—' },
                  { label: 'Created', value: <span className="tabular-nums">{fmtDateTime(e.createdAt)}</span> },
                  { label: 'Last update', value: <span className="tabular-nums">{fmtDateTime(e.updatedAt)}</span> },
                ]}
              />
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'publish'}
        onClose={() => setDialog(null)}
        title="Publish this event"
        description={`Citizens see it in the Events section of the app${e.registrationOpen ? ' and can register until it starts' : ''}.`}
        confirmLabel="Publish"
        onConfirm={async () => {
          const data = await api.post<Detail>(`/admin/events/${e.id}/publish`);
          update(data);
          toast.success('Event published');
        }}
      />
      <ConfirmDialog
        open={dialog === 'complete'}
        onClose={() => setDialog(null)}
        title="Mark the event completed"
        description={
          started
            ? 'Registration closes. You can still mark attendance afterwards.'
            : `It has not started yet (${fmtDateTime(e.startsAt)}). Registration closes. You can still mark attendance afterwards.`
        }
        confirmLabel="Mark completed"
        onConfirm={async () => {
          const data = await api.post<Detail>(`/admin/events/${e.id}/complete`);
          update(data);
          toast.success('Event marked completed');
        }}
      />
      <Dialog open={dialog === 'cancel'} onClose={() => setDialog(null)} title="Cancel this event" size="sm" bare>
        {dialog === 'cancel' && <CancelForm e={e} onClose={() => setDialog(null)} />}
      </Dialog>
    </>
  );
}

function Translations({ e }: { e: Detail }) {
  const langs = [
    { key: 'mr' as const, label: 'Marathi' },
    { key: 'hi' as const, label: 'Hindi' },
  ].filter((l) => e.translations?.[l.key]?.title || e.translations?.[l.key]?.description);
  if (langs.length === 0) return <p className="text-sm text-ink-3">No Marathi or Hindi version. Citizens using those languages see the English text.</p>;
  return (
    <div className="mt-2 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
      {langs.map((l) => {
        const t = e.translations?.[l.key];
        return (
          <div key={l.key} className="flex flex-col gap-1" lang={l.key}>
            <p className="text-sm text-ink-3">{l.label}</p>
            {t?.title && <p className="text-base font-medium text-ink">{t.title}</p>}
            {t?.description && <p className="line-clamp-4 text-base whitespace-pre-line text-ink-2">{t.description}</p>}
          </div>
        );
      })}
    </div>
  );
}

// ── Registrations ───────────────────────────────────────────────────────────

type Show = 'all' | 'expected' | 'attended';

function Registrations({ e }: { e: Detail }) {
  const toast = useToast();
  const update = useEventUpdate();
  const [q, setQ] = useState('');
  const [show, setShow] = useState<Show>('all');
  const canMark = e.status === 'PUBLISHED' || e.status === 'COMPLETED';

  const totals = useMemo(() => {
    const live = e.registrations.filter((r) => r.status !== 'CANCELLED');
    const attended = e.registrations.filter((r) => r.status === 'ATTENDED');
    return {
      households: live.length,
      people: e.registeredCount,
      attended: attended.reduce((n, r) => n + r.attendees, 0),
      attendedHouseholds: attended.length,
    };
  }, [e]);
  const seatsLeft = e.capacity !== null ? Math.max(0, e.capacity - e.registeredCount) : null;

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    // Registration order, then name: the API returns ties in no fixed order.
    const sorted = [...e.registrations].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.user.name.localeCompare(b.user.name));
    return sorted.filter((r) => {
      if (show === 'expected' && r.status !== 'REGISTERED') return false;
      if (show === 'attended' && r.status !== 'ATTENDED') return false;
      if (!needle) return true;
      return [r.user.name, r.user.locality ?? ''].some((v) => v.toLowerCase().includes(needle)) || (r.user.phone ?? '').includes(needle.replace(/[\s+]/g, ''));
    });
  }, [e.registrations, q, show]);

  const mark = useMutation({
    mutationFn: (v: { id: string; status: RegistrationStatus; name: string }) =>
      api.patch<Detail>(`/admin/events/${e.id}/registrations/${v.id}`, { status: v.status }),
    onSuccess: (data, v) => {
      update(data);
      toast.success(v.status === 'ATTENDED' ? `${v.name} marked as attended` : `${v.name} set back to registered`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader
        title="Registrations"
        description={canMark ? 'Mark people as they arrive at the venue.' : e.status === 'DRAFT' ? 'Citizens can register once the event is published.' : undefined}
      />
      <dl className="grid grid-cols-2 border-b border-line sm:grid-cols-4">
        <Figure label="Registered" value={fmtNumber(totals.people)} hint={plural(totals.households, 'registration')} />
        <Figure label="Attended" value={fmtNumber(totals.attended)} hint={totals.attendedHouseholds ? plural(totals.attendedHouseholds, 'registration') : 'None yet'} />
        <Figure label="Seats left" value={seatsLeft !== null ? fmtNumber(seatsLeft) : 'No limit'} hint={e.capacity !== null ? `of ${fmtNumber(e.capacity)}` : undefined} />
        <Figure label="Turnout" value={totals.people ? `${Math.round((totals.attended / totals.people) * 100)}%` : '—'} />
      </dl>
      {e.capacity !== null && e.capacity > 0 && e.registeredCount > 0 && (
        <div className="px-5 pt-3" aria-hidden>
          <div className="relative h-1.5 overflow-hidden rounded-full bg-sunken">
            <span className="absolute inset-y-0 left-0 rounded-full bg-accent-line" style={{ width: `${Math.min(100, (e.registeredCount / e.capacity) * 100)}%` }} />
            <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${Math.min(100, (totals.attended / e.capacity) * 100)}%` }} />
          </div>
        </div>
      )}

      {e.registrations.length === 0 ? (
        <EmptyState icon={<UsersRound size={18} />} title="No registrations yet">
          {e.status === 'DRAFT'
            ? 'Publish the event so citizens can see it and register.'
            : e.registrationOpen
              ? 'Citizens who register from the app appear here.'
              : 'Registration is turned off for this event.'}
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <SearchInput value={q} onChange={setQ} placeholder="Name, phone or village" className="w-64" label="Search registrations" />
            <Segmented<Show>
              label="Show"
              value={show}
              onChange={setShow}
              options={[
                { value: 'all', label: 'All' },
                { value: 'expected', label: 'Not arrived' },
                { value: 'attended', label: 'Attended' },
              ]}
            />
            <span className="ml-auto text-sm text-ink-3 tabular-nums">
              {rows.length === e.registrations.length ? plural(rows.length, 'registration') : `${fmtNumber(rows.length)} of ${fmtNumber(e.registrations.length)}`}
            </span>
          </div>
          {rows.length === 0 ? (
            <p className="border-t border-line px-4 py-8 text-center text-sm text-ink-3">No one matches. Check the spelling or the last digits of the phone number.</p>
          ) : (
            <div className="overflow-x-auto border-t border-line">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Village or ward</th>
                    <th className="text-right">People</th>
                    <th>Status</th>
                    {canMark && <th className="w-[140px]"><span className="sr-only">Attendance</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const busy = mark.isPending && mark.variables?.id === r.id;
                    const cancelled = r.status === 'CANCELLED';
                    return (
                      <tr key={r.id} className={cx(cancelled && 'text-ink-3')}>
                        <td className="max-w-[240px] py-2">
                          <div className="flex flex-col">
                            <span className={cx('truncate', cancelled ? 'text-ink-3' : 'text-ink')}>{r.user.name}</span>
                            <span className="text-sm text-ink-3 tabular-nums">{fmtPhone(r.user.phone)}</span>
                          </div>
                        </td>
                        <td className="max-w-[200px] truncate text-sm text-ink-2">{r.user.locality ?? '—'}</td>
                        <td className="text-right tabular-nums">{r.attendees}</td>
                        <td className="py-2">
                          <div className="flex flex-col">
                            <StatusDot meta={REGISTRATION_STATUS[r.status]} />
                            <span className="pl-4 text-xs text-ink-3 tabular-nums">
                              {r.status === 'REGISTERED' ? 'on' : 'Registered'} {fmtShortDate(r.createdAt)}
                            </span>
                          </div>
                        </td>
                        {canMark && (
                          <td className="text-right">
                            {r.status === 'REGISTERED' && (
                              <Button size="sm" icon={<Check />} loading={busy} disabled={mark.isPending && !busy} onClick={() => mark.mutate({ id: r.id, status: 'ATTENDED', name: r.user.name })}>
                                Mark attended
                              </Button>
                            )}
                            {r.status === 'ATTENDED' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={<Undo2 />}
                                loading={busy}
                                disabled={mark.isPending && !busy}
                                onClick={() => mark.mutate({ id: r.id, status: 'REGISTERED', name: r.user.name })}
                              >
                                Undo
                              </Button>
                            )}
                            {cancelled && <Tag>Cancelled by citizen</Tag>}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-1 border-line px-5 py-4 sm:not-last:border-r">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="flex items-baseline gap-2">
        <span className="text-2xl leading-none text-ink tabular-nums">{value}</span>
        {hint && <span className="text-xs text-ink-3">{hint}</span>}
      </dd>
    </div>
  );
}

// ── Cancel ──────────────────────────────────────────────────────────────────

function CancelForm({ e, onClose }: { e: Detail; onClose: () => void }) {
  const toast = useToast();
  const update = useEventUpdate();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const notified = new Set(e.registrations.filter((r) => r.status === 'REGISTERED').map((r) => r.user.id)).size;
  const cancel = useMutation({
    mutationFn: () => api.post<Detail>(`/admin/events/${e.id}/cancel`, { reason: reason.trim() || null }),
    onSuccess: (data) => {
      update(data);
      toast.success(notified ? `Event cancelled. ${plural(notified, 'registered citizen')} notified.` : 'Event cancelled');
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    setError(null);
    cancel.mutate();
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-4 pb-5">
      <p className="text-base text-ink-2">
        {notified > 0 ? (
          <>
            <span className="text-ink">{plural(notified, 'registered citizen')}</span> will get a cancellation notice in the app.{' '}
          </>
        ) : e.status === 'PUBLISHED' ? (
          'No one has registered, so no one is notified. '
        ) : null}
        Registration closes and the event can no longer be edited.
      </p>
      <Field label="Reason" optional hint="Kept in the office audit log. Citizens get the standard cancellation notice.">
        {(id, d) => (
          <Textarea id={id} aria-describedby={d} rows={3} maxLength={500} value={reason} placeholder="For example: Heavy rain warning for the district." onChange={(ev) => setReason(ev.target.value)} />
        )}
      </Field>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Keep event
        </Button>
        <Button type="submit" variant="danger" loading={cancel.isPending}>
          Cancel event
        </Button>
      </div>
    </form>
  );
}
