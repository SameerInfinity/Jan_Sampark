import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CalendarClock, MapPin } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors, useOffice } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { APPOINTMENT_STATUS, COMPLAINT_STATUS } from '@/lib/status';
import { fmtDate, fmtDateTime, fmtPhone, fmtTime, fmtWeekday, fromDateTimeInput, plural, toDateInput, toDateTimeInput } from '@/lib/format';
import type { Appointment, AppointmentStatus } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Dialog,
  Docket,
  ErrorState,
  Facts,
  Field,
  FieldError,
  Input,
  PageHeader,
  Skeleton,
  StatusDot,
  Tag,
  Textarea,
  useToast,
} from '@/components/ui';
import { DetailSection } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';

const SCHEDULED: AppointmentStatus[] = ['CONFIRMED', 'RESCHEDULED'];
const ACTIVE: AppointmentStatus[] = ['REQUESTED', ...SCHEDULED];

export default function AppointmentDetail() {
  const { ref = '' } = useParams();
  const query = useQuery({
    queryKey: ['appointment', ref],
    queryFn: () => api.get<Appointment>(`/admin/appointments/${encodeURIComponent(ref)}`),
  });
  const a = query.data;
  usePage({ label: 'Appointments' }, { label: 'Requests', to: '/appointments' }, { label: a?.referenceNo ?? ref.toUpperCase(), mono: true });

  if (query.isError && isApiError(query.error) && query.error.status === 404) return <NotFound what="appointment" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!a) return <DetailSkeleton />;
  return <AppointmentView a={a} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading appointment">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-7 w-[360px]" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          {[4, 3].map((n, i) => (
            <Card key={i} className="p-6">
              <div className="flex flex-col gap-3">
                {Array.from({ length: n }, (_, j) => (
                  <Skeleton key={j} className="h-4 w-full" />
                ))}
              </div>
            </Card>
          ))}
        </div>
        <Card className="p-5">
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Writes the fresh appointment into every cached view of it and refreshes lists. */
function useAppointmentUpdate() {
  const qc = useQueryClient();
  return (data: Appointment) => {
    qc.setQueriesData<Appointment>({ queryKey: ['appointment'] }, (old) => (old && old.id === data.id ? data : old));
    void qc.invalidateQueries({ queryKey: ['appointments'] });
    void qc.invalidateQueries({ queryKey: ['appointment-slots'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

type DialogState = null | 'confirm' | 'reschedule' | 'decline' | 'complete';

function AppointmentView({ a }: { a: Appointment }) {
  const { can } = useAuth();
  const toast = useToast();
  const update = useAppointmentUpdate();
  const [dialog, setDialog] = useState<DialogState>(null);
  const isActive = ACTIVE.includes(a.status);
  const isScheduled = SCHEDULED.includes(a.status);
  const profile = a.citizen.citizenProfile;

  return (
    <>
      <PageHeader
        meta={
          <>
            <Docket value={a.referenceNo} stamp />
            <StatusDot meta={APPOINTMENT_STATUS[a.status]} />
            {a.peopleCount > 1 && <Tag>{plural(a.peopleCount, 'person', 'people')}</Tag>}
          </>
        }
        title={a.reasonLabel}
        description={`Requested ${fmtDateTime(a.createdAt)} by ${a.citizen.name}${profile ? ` · ${profile.locality.name}` : ''}`}
        actions={
          isActive && (
            <>
              {a.status === 'REQUESTED' && (
                <Button variant="primary" icon={<CalendarCheck />} onClick={() => setDialog('confirm')}>
                  Confirm
                </Button>
              )}
              {isScheduled && (
                <Button variant="primary" onClick={() => setDialog('complete')}>
                  Mark completed
                </Button>
              )}
              {isScheduled && (
                <Button icon={<CalendarClock />} onClick={() => setDialog('reschedule')}>
                  Reschedule
                </Button>
              )}
              <Button variant="danger" onClick={() => setDialog('decline')}>
                Decline
              </Button>
            </>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="p-6">
            <DetailSection title="What the citizen asked for">
              <p className="text-md leading-6 whitespace-pre-line text-ink">{a.purpose}</p>
              <Facts
                className="mt-2 border-t border-line pt-4"
                items={[
                  { label: 'Reason', value: a.reasonLabel },
                  { label: 'People coming', value: <span className="tabular-nums">{a.peopleCount}</span> },
                  {
                    label: 'Preferred date',
                    value: (
                      <span className="tabular-nums">
                        {fmtWeekday(a.preferredDate)}, {fmtDate(a.preferredDate)}
                      </span>
                    ),
                  },
                  {
                    label: 'Chosen slot',
                    value: a.slot ? (
                      <span className="flex flex-col">
                        <span className="tabular-nums">
                          {fmtWeekday(a.slot.startsAt)}, {fmtDate(a.slot.startsAt)} · {fmtTime(a.slot.startsAt)} – {fmtTime(a.slot.endsAt)}
                        </span>
                        <span className="text-sm text-ink-3">{a.slot.location}</span>
                      </span>
                    ) : (
                      <span className="text-ink-3">No slot chosen. Any time that day.</span>
                    ),
                  },
                  {
                    label: 'Related complaint',
                    hidden: !a.relatedComplaint,
                    value: a.relatedComplaint && (
                      <Link to={`/grievances/${a.relatedComplaint.trackingId}`} className="group flex flex-col rounded-xs">
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Docket value={a.relatedComplaint.trackingId} />
                          <StatusDot meta={COMPLAINT_STATUS[a.relatedComplaint.status]} className="text-xs" />
                        </span>
                        <span className="text-ink group-hover:text-accent">{a.relatedComplaint.title}</span>
                      </Link>
                    ),
                  },
                ]}
              />
            </DetailSection>
          </Card>

          <Card className="p-6">
            <DetailSection title="Office response">
              {a.status === 'REQUESTED' && !a.officeNote && !a.internalNote ? (
                <p className="text-base text-ink-3">
                  No response yet. The citizen sees “Requested” in the app until the office confirms a time or declines.
                </p>
              ) : (
                <div className="flex flex-col gap-5">
                  {a.scheduledAt && (
                    <div className="flex items-start gap-4 rounded-lg border border-line bg-page px-4 py-3">
                      <div className="flex w-14 shrink-0 flex-col items-center rounded-md border border-line bg-card py-1.5">
                        <span className="text-xs text-ink-3">{fmtWeekday(a.scheduledAt)}</span>
                        <span className="text-xl leading-7 font-medium text-ink tabular-nums">{toDateInput(a.scheduledAt).slice(8)}</span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-md text-ink tabular-nums">
                          {fmtDate(a.scheduledAt)}, {fmtTime(a.scheduledAt)}
                        </span>
                        {a.location && (
                          <span className="inline-flex items-center gap-1.5 text-sm text-ink-2">
                            <MapPin className="shrink-0 text-ink-3" />
                            {a.location}
                          </span>
                        )}
                        {a.status === 'COMPLETED' && <span className="text-sm text-ink-3">The meeting took place.</span>}
                      </div>
                    </div>
                  )}
                  {a.officeNote && (
                    <div className="flex flex-col gap-1">
                      <p className="text-sm text-ink-3">{a.status === 'REJECTED' ? 'Reason sent to the citizen' : 'Note sent to the citizen'}</p>
                      <p className="text-base whitespace-pre-line text-ink">{a.officeNote}</p>
                    </div>
                  )}
                  {a.internalNote && (
                    <div className="flex flex-col gap-1">
                      <p className="flex items-center gap-2 text-sm text-ink-3">
                        Internal note <Tag>Office only</Tag>
                      </p>
                      <p className="text-base whitespace-pre-line text-ink-2">{a.internalNote}</p>
                    </div>
                  )}
                  {a.status === 'CANCELLED' && <p className="text-base text-ink-3">The citizen cancelled this request from the app.</p>}
                </div>
              )}
            </DetailSection>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-20">
          <Card>
            <CardHeader
              title="Citizen"
              actions={
                can(P.CITIZENS_VIEW) && (
                  <Link to={`/citizens/${a.citizen.id}`} className="text-sm text-accent hover:text-accent-hover">
                    Open record
                  </Link>
                )
              }
            />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Name', value: a.citizen.name },
                  { label: 'Phone', value: <span className="tabular-nums">{fmtPhone(a.citizen.phone)}</span>, hidden: !a.citizen.phone },
                  { label: 'Address', value: profile?.address, hidden: !profile?.address },
                  {
                    label: profile?.locality.type === 'WARD' ? 'Ward' : 'Village',
                    value: profile?.locality.name,
                    hidden: !profile,
                  },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Record" />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Status', value: <StatusDot meta={APPOINTMENT_STATUS[a.status]} /> },
                  { label: 'Requested', value: <span className="tabular-nums">{fmtDateTime(a.createdAt)}</span> },
                  { label: 'Last update', value: <span className="tabular-nums">{fmtDateTime(a.updatedAt)}</span> },
                  { label: 'Handled by', value: a.handledBy?.name ?? <span className="text-ink-3">Not yet</span> },
                ]}
              />
            </div>
          </Card>
        </div>
      </div>

      <ScheduleDialog mode="confirm" open={dialog === 'confirm'} onClose={() => setDialog(null)} a={a} />
      <ScheduleDialog mode="reschedule" open={dialog === 'reschedule'} onClose={() => setDialog(null)} a={a} />
      <ConfirmDialog
        open={dialog === 'decline'}
        onClose={() => setDialog(null)}
        title="Decline this request"
        description={
          isScheduled
            ? 'The meeting is called off and the citizen is notified in the app.'
            : 'The citizen is notified in the app and can make a new request later.'
        }
        confirmLabel="Decline"
        danger
        reason={{
          label: 'Reason for the citizen',
          required: true,
          min: 5,
          hint: 'The citizen sees this in the app.',
          placeholder: 'For example: The MLA is away this week. Please book a slot after 4 Jan.',
        }}
        onConfirm={async (officeNote) => {
          const data = await api.post<Appointment>(`/admin/appointments/${a.id}/reject`, { officeNote });
          update(data);
          toast.success(`${data.referenceNo} declined`);
        }}
      />
      <ConfirmDialog
        open={dialog === 'complete'}
        onClose={() => setDialog(null)}
        title="Mark the meeting completed"
        description={a.scheduledAt ? `Scheduled for ${fmtDateTime(a.scheduledAt)}.` : undefined}
        confirmLabel="Mark completed"
        reason={{ label: 'Internal note', hint: 'What was discussed or agreed. Only the office sees this.' }}
        onConfirm={async (internalNote) => {
          const data = await api.post<Appointment>(`/admin/appointments/${a.id}/complete`, { internalNote: internalNote || null });
          update(data);
          toast.success(`${data.referenceNo} marked completed`);
        }}
      />
    </>
  );
}

// ── Confirm / reschedule ────────────────────────────────────────────────────

function ScheduleDialog({ mode, open, onClose, a }: { mode: 'confirm' | 'reschedule'; open: boolean; onClose: () => void; a: Appointment }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === 'confirm' ? 'Confirm appointment' : 'Reschedule appointment'}
      description={
        mode === 'confirm'
          ? `${a.citizen.name} is notified with the time and place.`
          : `${a.citizen.name} is notified of the new time, with your note.`
      }
      bare
    >
      {open && <ScheduleForm mode={mode} a={a} onClose={onClose} />}
    </Dialog>
  );
}

/** The slot start if it is still ahead, otherwise the preferred date at 10:00 IST. */
function suggestedTime(a: Appointment) {
  if (a.scheduledAt) return toDateTimeInput(a.scheduledAt);
  if (a.slot && new Date(a.slot.startsAt) > new Date()) return toDateTimeInput(a.slot.startsAt);
  const day = toDateInput(a.preferredDate);
  const candidate = `${day}T10:00`;
  return new Date(fromDateTimeInput(candidate)!) > new Date() ? candidate : '';
}

function ScheduleForm({ mode, a, onClose }: { mode: 'confirm' | 'reschedule'; a: Appointment; onClose: () => void }) {
  const toast = useToast();
  const office = useOffice();
  const update = useAppointmentUpdate();
  const [scheduledAt, setScheduledAt] = useState(() => suggestedTime(a));
  // null until edited, so the office address can fill in once settings load.
  const [location, setLocation] = useState<string | null>(a.location ?? a.slot?.location ?? null);
  const [officeNote, setOfficeNote] = useState(mode === 'reschedule' ? '' : (a.officeNote ?? ''));
  const [internalNote, setInternalNote] = useState('');
  const { errors, setErrors, clear } = useFieldErrors();
  const place = location ?? office.data?.officeAddress ?? '';

  const save = useMutation({
    mutationFn: () =>
      api.post<Appointment>(`/admin/appointments/${a.id}/${mode}`, {
        scheduledAt: fromDateTimeInput(scheduledAt),
        location: place.trim(),
        officeNote: officeNote.trim() || null,
        internalNote: internalNote.trim() || null,
      }),
    onSuccess: (data) => {
      update(data);
      toast.success(
        mode === 'confirm'
          ? `${data.referenceNo} confirmed for ${fmtDateTime(data.scheduledAt)}`
          : `${data.referenceNo} moved to ${fmtDateTime(data.scheduledAt)}`,
      );
      onClose();
    },
    onError: (err) => {
      if (isApiError(err) && err.code === 'TIME_IN_PAST') setErrors({ scheduledAt: err.message });
      else if (isApiError(err) && err.code === 'NOTE_REQUIRED') setErrors({ officeNote: err.message });
      else if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ _: errorMessage(err) });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!scheduledAt) local.scheduledAt = 'Choose the date and time';
    else if (new Date(fromDateTimeInput(scheduledAt)!) < new Date()) local.scheduledAt = 'Choose a time in the future';
    if (place.trim().length < 3) local.location = 'Enter where the meeting takes place';
    if (mode === 'reschedule' && !officeNote.trim()) local.officeNote = 'Tell the citizen why the time changed';
    setErrors(local);
    if (Object.keys(local).length) return;
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <div className="rounded-lg border border-line bg-page px-3 py-2.5 text-sm text-ink-2">
        {a.slot ? (
          <>
            Citizen chose{' '}
            <span className="text-ink tabular-nums">
              {fmtWeekday(a.slot.startsAt)}, {fmtDate(a.slot.startsAt)} at {fmtTime(a.slot.startsAt)}
            </span>
          </>
        ) : (
          <>
            Citizen asked for{' '}
            <span className="text-ink tabular-nums">
              {fmtWeekday(a.preferredDate)}, {fmtDate(a.preferredDate)}
            </span>
            , any time
          </>
        )}
        {a.peopleCount > 1 && <> · {plural(a.peopleCount, 'person', 'people')}</>}
        {a.scheduledAt && mode === 'reschedule' && (
          <>
            <br />
            Currently set for <span className="text-ink tabular-nums">{fmtDateTime(a.scheduledAt)}</span>
          </>
        )}
      </div>

      <Field label={mode === 'confirm' ? 'Date and time' : 'New date and time'} error={errors.scheduledAt} hint="India Standard Time">
        {(id, d) => (
          <Input
            id={id}
            aria-describedby={d}
            type="datetime-local"
            invalid={!!errors.scheduledAt}
            value={scheduledAt}
            min={toDateTimeInput(new Date())}
            onChange={(e) => {
              setScheduledAt(e.target.value);
              clear('scheduledAt');
            }}
          />
        )}
      </Field>

      <Field label="Place" error={errors.location}>
        {(id, d) => (
          <Input
            id={id}
            aria-describedby={d}
            invalid={!!errors.location}
            value={place}
            onChange={(e) => {
              setLocation(e.target.value);
              clear('location');
            }}
          />
        )}
      </Field>

      <Field
        label="Note to the citizen"
        optional={mode === 'confirm'}
        error={errors.officeNote}
        hint={mode === 'reschedule' ? 'Required. Say why the time changed. The citizen sees this in the app.' : 'The citizen sees this in the app.'}
      >
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={3}
            invalid={!!errors.officeNote}
            value={officeNote}
            placeholder={mode === 'confirm' ? 'For example: Please bring a copy of your Aadhaar card.' : 'For example: The MLA has a Vidhan Sabha session that morning.'}
            onChange={(e) => {
              setOfficeNote(e.target.value);
              clear('officeNote');
            }}
          />
        )}
      </Field>

      <Field label="Internal note" optional error={errors.internalNote} hint="Only the office sees this.">
        {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} value={internalNote} onChange={(e) => setInternalNote(e.target.value)} />}
      </Field>

      {errors._ && <FieldError>{errors._}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          {mode === 'confirm' ? 'Confirm appointment' : 'Reschedule'}
        </Button>
      </div>
    </form>
  );
}
