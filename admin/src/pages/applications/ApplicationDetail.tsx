import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Copy, Download, ExternalLink, FileText, Pencil, Send } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { APPLICATION_STATUS, PLACEMENT_STATUS, WORK_MODE, applicationActionLabel } from '@/lib/status';
import { addDaysInput, fmtDate, fmtDateTime, fmtPhone, fromDateInput, plural, toDateInput, todayInput } from '@/lib/format';
import type { ApplicationDetail as Detail, ApplicationStatus, Placement } from '@/lib/types';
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
  cx,
  useToast,
} from '@/components/ui';
import { DetailSection, FileRow, Timeline, openFile } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';
import { eventEntry, orderedEvents, yearOfStudy } from './shared';

export default function ApplicationDetail() {
  const { ref = '' } = useParams();
  const query = useQuery({
    queryKey: ['application', ref],
    queryFn: () => api.get<Detail>(`/admin/applications/${encodeURIComponent(ref)}`),
    // Résumé and certificate links are signed for 10 minutes; keep them fresh.
    staleTime: 60_000,
    refetchInterval: 8 * 60_000,
    refetchOnWindowFocus: true,
  });
  const a = query.data;
  usePage({ label: 'Internships' }, { label: 'Applications', to: '/applications' }, { label: a?.referenceNo ?? ref.toUpperCase(), mono: true });

  if (query.isError && isApiError(query.error) && query.error.status === 404) return <NotFound what="application" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!a) return <DetailSkeleton />;
  return <ApplicationView a={a} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading application">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          {[5, 3, 4].map((rows, n) => (
            <Card key={n} className="flex flex-col gap-3 p-6">
              {Array.from({ length: rows }, (_, r) => (
                <Skeleton key={r} className="h-4 w-full" />
              ))}
            </Card>
          ))}
        </div>
        <Card className="flex flex-col gap-3 p-5">
          {[0, 1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-4 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}

// ── Cache ───────────────────────────────────────────────────────────────────

/** Writes the fresh application into every cached view of it and refreshes the lists. */
function useApplicationUpdate() {
  const qc = useQueryClient();
  return (data: Detail) => {
    qc.setQueriesData<Detail>({ queryKey: ['application'] }, (old) => (old && old.id === data.id ? data : old));
    void qc.invalidateQueries({ queryKey: ['applications'] });
    void qc.invalidateQueries({ queryKey: ['internships'] });
    void qc.invalidateQueries({ queryKey: ['internship', data.internship.id] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

// ── Next step ───────────────────────────────────────────────────────────────

type DialogState =
  | null
  | { kind: 'status'; to: ApplicationStatus | null }
  | { kind: 'offer' }
  | { kind: 'start' }
  | { kind: 'complete' }
  | { kind: 'certificate' }
  | { kind: 'revoke' };

const OFFERABLE: Placement['status'][] = ['OFFERED', 'DECLINED', 'CANCELLED'];

function nextStep(a: Detail, canIssue: boolean): { label: string; icon?: ReactNode; dialog: NonNullable<DialogState> } | null {
  const can = (s: ApplicationStatus) => a.allowedTransitions.includes(s);
  const p = a.placement;
  switch (a.status) {
    case 'APPLIED':
      return can('UNDER_REVIEW') ? { label: 'Start review', dialog: { kind: 'status', to: 'UNDER_REVIEW' } } : null;
    case 'UNDER_REVIEW':
      return can('SHORTLISTED') ? { label: 'Shortlist', dialog: { kind: 'status', to: 'SHORTLISTED' } } : null;
    case 'SHORTLISTED':
      return can('SELECTED') ? { label: 'Select', dialog: { kind: 'status', to: 'SELECTED' } } : null;
    case 'SELECTED':
      if (!p) return { label: 'Send placement offer', icon: <Send />, dialog: { kind: 'offer' } };
      if (p.status === 'DECLINED' || p.status === 'CANCELLED') return { label: 'Send a new offer', icon: <Send />, dialog: { kind: 'offer' } };
      if (p.status === 'CONFIRMED') return { label: 'Mark started', dialog: { kind: 'start' } };
      if (p.status === 'ONGOING') return { label: 'Mark completed', dialog: { kind: 'complete' } };
      return null;
    case 'COMPLETED':
      return canIssue && (!a.certificate || a.certificate.revoked) ? { label: 'Issue certificate', icon: <Award />, dialog: { kind: 'certificate' } } : null;
    default:
      return null;
  }
}

// ── Page ────────────────────────────────────────────────────────────────────

function ApplicationView({ a }: { a: Detail }) {
  const { can } = useAuth();
  const toast = useToast();
  const update = useApplicationUpdate();
  const canIssue = can(P.CERTIFICATES_ISSUE);
  const [dialog, setDialog] = useState<DialogState>(null);
  const step = nextStep(a, canIssue);
  const close = () => setDialog(null);
  const s = a.student;
  const p = a.placement;

  /** Runs a placement or certificate call and refreshes the page. */
  const run = (path: string, body: unknown, done: string) => async () => {
    const data = await api.post<Detail>(`/admin/applications/${a.id}/${path}`, body);
    update(data);
    toast.success(done);
  };

  return (
    <>
      <PageHeader
        meta={
          <>
            <Docket value={a.referenceNo} stamp />
            <StatusDot meta={APPLICATION_STATUS[a.status]} />
            {p && <span className="text-sm text-ink-3">Placement: {PLACEMENT_STATUS[p.status].label.toLowerCase()}</span>}
            {a.certificate && !a.certificate.revoked && <Tag tone="accent">Certificate issued</Tag>}
          </>
        }
        title={s.name}
        description={
          <>
            Applied {fmtDateTime(a.createdAt)} for{' '}
            <Link to={`/internships/${a.internship.id}`} className="text-ink-2 underline decoration-line-2 underline-offset-4 hover:text-ink hover:decoration-ink-3">
              {a.internship.title}
            </Link>
          </>
        }
        actions={
          <>
            {step && (
              <Button variant="primary" icon={step.icon} onClick={() => setDialog(step.dialog)}>
                {step.label}
              </Button>
            )}
            {a.allowedTransitions.length > 0 && <Button onClick={() => setDialog({ kind: 'status', to: null })}>Change status</Button>}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title="Student" />
            <div className="flex flex-col gap-6 px-5 py-5">
              <Facts
                items={[
                  { label: 'College', value: s.institution ?? <span className="text-ink-3">Not given</span> },
                  { label: 'Course', value: [s.course, s.qualification && s.qualification !== s.course ? `(${s.qualification})` : null].filter(Boolean).join(' ') || '—' },
                  {
                    label: 'Year',
                    value: [yearOfStudy(s.yearOfStudy), s.graduationYear ? `graduating ${s.graduationYear}` : null].filter(Boolean).join(' · ') || '—',
                  },
                  {
                    label: 'Email',
                    value: s.email ? (
                      <a href={`mailto:${s.email}`} className="text-accent hover:text-accent-hover">
                        {s.email}
                      </a>
                    ) : (
                      '—'
                    ),
                  },
                  {
                    label: 'Phone',
                    value: s.phone ? (
                      <span className="tabular-nums">{fmtPhone(s.phone)}</span>
                    ) : (
                      <span className="text-ink-3">Visible to staff with access to citizen profiles</span>
                    ),
                  },
                  {
                    label: 'Links',
                    hidden: !s.linkedinUrl && !s.portfolioUrl,
                    value: (
                      <span className="flex flex-wrap gap-x-4 gap-y-1">
                        {s.linkedinUrl && <ExtLink href={s.linkedinUrl}>LinkedIn</ExtLink>}
                        {s.portfolioUrl && <ExtLink href={s.portfolioUrl}>Portfolio</ExtLink>}
                      </span>
                    ),
                  },
                ]}
              />
              {(s.technicalSkills.length > 0 || s.softSkills.length > 0 || s.interests.length > 0) && (
                <div className="grid gap-5 border-t border-line pt-5 sm:grid-cols-3">
                  <TagGroup title="Technical skills" items={s.technicalSkills} highlight={a.internship.skillsRequired} />
                  <TagGroup title="Other skills" items={s.softSkills} highlight={a.internship.skillsRequired} />
                  <TagGroup title="Interests" items={s.interests} />
                </div>
              )}
              {s.bio && (
                <div className="flex flex-col gap-1.5 border-t border-line pt-5">
                  <p className="text-sm text-ink-3">About</p>
                  <p className="max-w-[72ch] text-base leading-6 whitespace-pre-line text-ink">{s.bio}</p>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <DetailSection title="Cover letter">
              {a.coverLetter ? (
                <p className="max-w-[72ch] border-l-2 border-line-2 pl-4 text-md leading-6 whitespace-pre-line text-ink">{a.coverLetter}</p>
              ) : (
                <p className="text-base text-ink-3">The student did not write a cover letter.</p>
              )}
            </DetailSection>
            <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5">
              <p className="text-sm text-ink-3">Résumé</p>
              {a.resume ? <FileRow file={a.resume} /> : <p className="text-base text-ink-3">No résumé attached.</p>}
            </div>
          </Card>

          <Card className="p-6">
            <DetailSection title="Movement" actions={<span className="text-xs text-ink-3">Oldest first · IST</span>}>
              <Timeline entries={orderedEvents(a.events).map((e) => eventEntry(e, s.id))} />
            </DetailSection>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-20">
          {(p || a.status === 'SELECTED') && <PlacementCard a={a} step={step?.dialog.kind} onOpen={setDialog} />}
          {(a.status === 'COMPLETED' || a.certificate) && <CertificateCard a={a} canIssue={canIssue} onOpen={setDialog} />}
          <ReviewerNote a={a} />
          <Card>
            <CardHeader
              title="Opportunity"
              actions={
                <Link to={`/internships/${a.internship.id}`} className="text-sm text-accent hover:text-accent-hover">
                  Open
                </Link>
              }
            />
            <div className="flex flex-col gap-3 px-5 py-4">
              <div className="flex flex-col gap-0.5">
                <Docket value={a.internship.code} />
                <span className="text-base text-ink">{a.internship.title}</span>
              </div>
              <Facts
                items={[
                  { label: 'Department', value: a.internship.department },
                  { label: 'Mode', value: `${WORK_MODE[a.internship.mode]} · ${plural(a.internship.durationWeeks, 'week')}` },
                  { label: 'Openings', value: <span className="tabular-nums">{a.internship.openings}</span> },
                  { label: 'Starts', value: a.internship.startDate ? fmtDate(a.internship.startDate) : <span className="text-ink-3">Not fixed</span> },
                ]}
              />
            </div>
          </Card>
        </div>
      </div>

      <StatusDialog open={dialog?.kind === 'status'} initial={dialog?.kind === 'status' ? dialog.to : null} a={a} onClose={close} />
      <OfferDialog open={dialog?.kind === 'offer'} a={a} onClose={close} />
      <CompleteDialog open={dialog?.kind === 'complete'} a={a} onClose={close} />
      <ConfirmDialog
        open={dialog?.kind === 'start'}
        onClose={close}
        title="Mark internship started?"
        description={p ? `Confirms that ${s.name} joined on ${fmtDate(p.joiningDate)}${p.reportingLocation ? ` at ${p.reportingLocation}` : ''}.` : undefined}
        confirmLabel="Mark started"
        onConfirm={run('placement/start', {}, `${s.name} has started the internship`)}
      />
      <ConfirmDialog
        open={dialog?.kind === 'certificate'}
        onClose={close}
        title="Issue certificate?"
        description={`A PDF certificate for ${s.name}, ${a.internship.title}, ${p ? `${fmtDate(p.joiningDate)} to ${fmtDate(p.completedAt ?? p.endDate)}` : ''}. It carries a verification code, and the student can download it in the app.`}
        confirmLabel="Issue certificate"
        onConfirm={run('certificate', {}, 'Certificate issued')}
      />
      <ConfirmDialog
        open={dialog?.kind === 'revoke'}
        onClose={close}
        title={`Revoke ${a.certificate?.certificateNo ?? 'certificate'}?`}
        description="The verification code will report it as revoked. The student is not sent a new one automatically."
        confirmLabel="Revoke certificate"
        danger
        reason={{ label: 'Reason', required: true, min: 5, placeholder: 'For example: Issued with the wrong dates', hint: 'Kept in the audit log.' }}
        onConfirm={(reason) => run('certificate/revoke', { reason }, 'Certificate revoked')()}
      />
    </>
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:text-accent-hover">
      {children}
      <ExternalLink size={14} />
    </a>
  );
}

function TagGroup({ title, items, highlight = [] }: { title: string; items: string[]; highlight?: string[] }) {
  if (items.length === 0) return <div className="hidden sm:block" />;
  const wanted = new Set(highlight.map((h) => h.toLowerCase()));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink-3">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((t) => (
          <Tag key={t} tone={wanted.has(t.toLowerCase()) ? 'accent' : 'neutral'}>
            {t}
          </Tag>
        ))}
      </div>
    </div>
  );
}

// ── Placement ───────────────────────────────────────────────────────────────

function PlacementCard({ a, step, onOpen }: { a: Detail; step?: string; onOpen: (d: DialogState) => void }) {
  const p = a.placement;
  const selected = a.status === 'SELECTED';
  const note: Record<Placement['status'], string> = {
    OFFERED: 'Waiting for the student to accept or decline in the app.',
    CONFIRMED: 'The student accepted. Mark it started when they join.',
    ONGOING: 'The internship is under way.',
    COMPLETED: 'The internship is complete.',
    DECLINED: 'The student declined this offer.',
    CANCELLED: 'This placement was cancelled.',
  };
  return (
    <Card>
      <CardHeader title="Placement" actions={p && <StatusDot meta={PLACEMENT_STATUS[p.status]} />} />
      <div className="flex flex-col gap-4 px-5 py-4">
        {!p ? (
          <p className="text-base text-ink-2">Selected. Send an offer with the joining date; the student accepts it in the app.</p>
        ) : (
          <>
            <p className="text-sm text-ink-3">{note[p.status]}</p>
            <Facts
              items={[
                { label: 'Joining', value: <span className="tabular-nums">{fmtDate(p.joiningDate)}</span> },
                { label: 'Ends', value: <span className="tabular-nums">{fmtDate(p.endDate)}</span>, hidden: !p.endDate },
                { label: 'Mentor', value: p.mentorName, hidden: !p.mentorName },
                { label: 'Reports at', value: p.reportingLocation, hidden: !p.reportingLocation },
                { label: 'Answered', value: <span className="tabular-nums">{fmtDateTime(p.respondedAt)}</span>, hidden: !p.respondedAt },
                { label: 'Completed', value: <span className="tabular-nums">{fmtDate(p.completedAt)}</span>, hidden: !p.completedAt },
              ]}
            />
            {p.offerNote && (
              <div className="flex flex-col gap-1">
                <p className="text-sm text-ink-3">Note with the offer</p>
                <p className="text-base whitespace-pre-line text-ink-2">{p.offerNote}</p>
              </div>
            )}
          </>
        )}
        {selected && p && (p.status === 'OFFERED' || p.status === 'CONFIRMED') && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {p.status === 'OFFERED' && (
              <Button size="sm" icon={<Pencil />} onClick={() => onOpen({ kind: 'offer' })}>
                Change offer
              </Button>
            )}
            {p.status === 'CONFIRMED' && step !== 'complete' && (
              <Button size="sm" onClick={() => onOpen({ kind: 'complete' })}>
                Mark completed
              </Button>
            )}
          </div>
        )}
        {selected && p && OFFERABLE.includes(p.status) && p.status !== 'OFFERED' && (
          <p className="text-xs text-ink-3">Send a new offer with other dates, or reject the application.</p>
        )}
      </div>
    </Card>
  );
}

function OfferDialog({ open, a, onClose }: { open: boolean; a: Detail; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={a.placement?.status === 'OFFERED' ? 'Change placement offer' : 'Send placement offer'}
      description={`${a.student.name} is told in the app and can accept or decline it.`}
      bare
    >
      {open && <OfferForm a={a} onClose={onClose} />}
    </Dialog>
  );
}

function OfferForm({ a, onClose }: { a: Detail; onClose: () => void }) {
  const toast = useToast();
  const update = useApplicationUpdate();
  const p = a.placement;
  const reuse = p && p.status === 'OFFERED';
  const today = todayInput();
  const plannedStart = toDateInput(a.internship.startDate);
  const [joining, setJoining] = useState(reuse ? toDateInput(p.joiningDate) : plannedStart && plannedStart >= today ? plannedStart : addDaysInput(today, 7));
  const [end, setEnd] = useState(reuse && p.endDate ? toDateInput(p.endDate) : '');
  const [mentor, setMentor] = useState((reuse ? p.mentorName : null) ?? '');
  const [location, setLocation] = useState((reuse ? p.reportingLocation : null) ?? a.internship.location);
  const [note, setNote] = useState((reuse ? p.offerNote : null) ?? '');
  const { errors, setErrors, clear } = useFieldErrors();
  const defaultEnd = joining ? addDaysInput(joining, a.internship.durationWeeks * 7) : null;

  const save = useMutation({
    mutationFn: () =>
      api.post<Detail>(`/admin/applications/${a.id}/placement`, {
        joiningDate: fromDateInput(joining, '10:00'),
        endDate: end ? fromDateInput(end, '17:00') : null,
        mentorName: mentor.trim() || null,
        reportingLocation: location.trim() || null,
        offerNote: note.trim() || null,
      }),
    onSuccess: (data) => {
      update(data);
      toast.success(`Offer sent to ${data.student.name}`);
      onClose();
    },
    onError: (err) => {
      if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ _: errorMessage(err) });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!joining) local.joiningDate = 'Choose the joining date';
    if (end && joining && end <= joining) local.endDate = 'The end date must be after the joining date';
    setErrors(local);
    if (Object.keys(local).length === 0) save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Joining date" error={errors.joiningDate}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              type="date"
              invalid={!!errors.joiningDate}
              value={joining}
              onChange={(e) => {
                setJoining(e.target.value);
                clear('joiningDate');
              }}
            />
          )}
        </Field>
        <Field
          label="Ends on"
          optional
          error={errors.endDate}
          hint={defaultEnd ? `If empty: ${fmtDate(fromDateInput(defaultEnd))}, after ${plural(a.internship.durationWeeks, 'week')}` : undefined}
        >
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              type="date"
              min={joining || undefined}
              invalid={!!errors.endDate}
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);
                clear('endDate');
              }}
            />
          )}
        </Field>
      </div>
      <Field label="Mentor" optional error={errors.mentorName}>
        {(id, d) => <Input id={id} aria-describedby={d} maxLength={120} value={mentor} onChange={(e) => setMentor(e.target.value)} placeholder="Who the intern reports to" />}
      </Field>
      <Field label="Reporting location" optional error={errors.reportingLocation}>
        {(id, d) => <Input id={id} aria-describedby={d} maxLength={200} value={location} onChange={(e) => setLocation(e.target.value)} />}
      </Field>
      <Field label="Note to the student" optional error={errors.offerNote} hint="Shown with the offer in the app.">
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="For example: Please bring your college ID and a copy of your Aadhaar on the first day."
          />
        )}
      </Field>
      {errors._ && <FieldError>{errors._}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" icon={<Send />} loading={save.isPending}>
          {reuse ? 'Send changed offer' : 'Send offer'}
        </Button>
      </div>
    </form>
  );
}

function CompleteDialog({ open, a, onClose }: { open: boolean; a: Detail; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Mark internship completed"
      description="The application moves to Completed and the student is told. You can then issue a certificate."
      size="sm"
      bare
    >
      {open && <CompleteForm a={a} onClose={onClose} />}
    </Dialog>
  );
}

function CompleteForm({ a, onClose }: { a: Detail; onClose: () => void }) {
  const toast = useToast();
  const update = useApplicationUpdate();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api.post<Detail>(`/admin/applications/${a.id}/complete`, { performanceNote: note.trim() || null }),
    onSuccess: (data) => {
      update(data);
      toast.success(`${data.referenceNo} is completed`);
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        save.mutate();
      }}
      className="flex flex-col gap-4 px-6 pt-5 pb-5"
    >
      <Field label="Performance note" optional hint="For the office record. The student does not see it.">
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={4}
            maxLength={2000}
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="How the internship went, what the intern delivered"
          />
        )}
      </Field>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Mark completed
        </Button>
      </div>
    </form>
  );
}

// ── Certificate ─────────────────────────────────────────────────────────────

function CertificateCard({ a, canIssue, onOpen }: { a: Detail; canIssue: boolean; onOpen: (d: DialogState) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<'view' | 'download' | null>(null);
  const c = a.certificate;
  const fileId = c?.file?.id;

  const openIt = async (download: boolean) => {
    if (!fileId) return;
    setBusy(download ? 'download' : 'view');
    try {
      await openFile(fileId, download);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Certificate" actions={c && (c.revoked ? <Tag tone="negative">Revoked</Tag> : <Tag tone="accent">Valid</Tag>)} />
      <div className="flex flex-col gap-4 px-5 py-4">
        {!c ? (
          <p className="text-base text-ink-2">
            {canIssue
              ? 'The internship is complete. Issue the certificate; the student downloads it in the app.'
              : 'The internship is complete. Staff who issue certificates can generate it.'}
          </p>
        ) : (
          <>
            <Facts
              items={[
                { label: 'Number', value: <Docket value={c.certificateNo} /> },
                {
                  label: 'Verification',
                  value: (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-sm tracking-wide text-ink">{c.verificationCode}</span>
                      <button
                        type="button"
                        aria-label="Copy verification code"
                        title="Copy verification code"
                        className="rounded-xs p-0.5 text-ink-3 hover:text-ink"
                        onClick={() => {
                          void navigator.clipboard.writeText(c.verificationCode).then(() => toast.success('Verification code copied'));
                        }}
                      >
                        <Copy size={14} />
                      </button>
                    </span>
                  ),
                },
                { label: 'Issued', value: <span className="tabular-nums">{fmtDate(c.issuedAt)}</span> },
              ]}
            />
            {c.revoked && <p className="text-sm text-ink-3">This certificate no longer verifies. Issue a new one if the record has been corrected.</p>}
            {c.file && !c.revoked && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                <Button size="sm" icon={<Download />} loading={busy === 'download'} onClick={() => void openIt(true)}>
                  Download PDF
                </Button>
                <Button size="sm" variant="ghost" icon={<FileText />} loading={busy === 'view'} onClick={() => void openIt(false)}>
                  View
                </Button>
                {canIssue && (
                  <Button size="sm" variant="ghost" className="ml-auto text-negative-ink hover:bg-negative-soft hover:text-negative-ink" onClick={() => onOpen({ kind: 'revoke' })}>
                    Revoke
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

// ── Reviewer note ───────────────────────────────────────────────────────────

function ReviewerNote({ a }: { a: Detail }) {
  const toast = useToast();
  const update = useApplicationUpdate();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(a.reviewerNote ?? '');
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => api.patch<Detail>(`/admin/applications/${a.id}/note`, { reviewerNote: text.trim() || null }),
    onSuccess: (data) => {
      update(data);
      setEditing(false);
      toast.success(data.reviewerNote ? 'Note saved' : 'Note removed');
    },
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <Card>
      <CardHeader
        title="Reviewer note"
        description="Office only. Students never see it."
        actions={
          !editing && (
            <Button
              size="sm"
              variant="ghost"
              icon={<Pencil />}
              onClick={() => {
                setText(a.reviewerNote ?? '');
                setError(null);
                setEditing(true);
              }}
            >
              {a.reviewerNote ? 'Edit' : 'Add'}
            </Button>
          )
        }
      />
      <div className="flex flex-col gap-3 px-5 py-4">
        {editing ? (
          <form
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              save.mutate();
            }}
          >
            <Textarea
              aria-label="Reviewer note"
              rows={4}
              maxLength={2000}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Interview impressions, documents pending, anything the next reviewer should know"
            />
            {error && <FieldError>{error}</FieldError>}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button size="sm" type="submit" variant="primary" loading={save.isPending}>
                Save note
              </Button>
            </div>
          </form>
        ) : a.reviewerNote ? (
          <p className="text-base whitespace-pre-line text-ink">{a.reviewerNote}</p>
        ) : (
          <p className="text-base text-ink-3">No note yet.</p>
        )}
        {a.reviewedBy && <p className="text-xs text-ink-3">Last decision by {a.reviewedBy.name}</p>}
      </div>
    </Card>
  );
}

// ── Status ──────────────────────────────────────────────────────────────────

const MESSAGE_EXAMPLES: Partial<Record<ApplicationStatus, string>> = {
  UNDER_REVIEW: 'For example: We are reviewing your application and will reply within a week.',
  SHORTLISTED: 'For example: Please come for a short interview at the constituency office on Monday at 11 am.',
  SELECTED: 'For example: Congratulations. We will send the joining details shortly.',
  REJECTED: 'For example: Thank you for applying. We had more applicants than openings this time.',
};

function StatusDialog({ open, a, initial, onClose }: { open: boolean; a: Detail; initial: ApplicationStatus | null; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? applicationActionLabel(a.status, initial) : 'Change status'}
      description={`Currently ${APPLICATION_STATUS[a.status].label.toLowerCase()}. The student is notified in the app.`}
      bare
    >
      {open && <StatusForm a={a} initial={initial} onClose={onClose} />}
    </Dialog>
  );
}

function StatusForm({ a, initial, onClose }: { a: Detail; initial: ApplicationStatus | null; onClose: () => void }) {
  const toast = useToast();
  const { can } = useAuth();
  const update = useApplicationUpdate();
  const targets = a.allowedTransitions;
  const [to, setTo] = useState<ApplicationStatus | ''>(initial ?? (targets.length === 1 ? targets[0] : ''));
  const [message, setMessage] = useState('');
  const [note, setNote] = useState(a.reviewerNote ?? '');
  const [error, setError] = useState<{ text: string; filled?: boolean } | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.post<Detail>(`/admin/applications/${a.id}/status`, {
        status: to,
        message: message.trim() || null,
        ...(note.trim() && note.trim() !== (a.reviewerNote ?? '') ? { reviewerNote: note.trim() } : {}),
      }),
    onSuccess: (data) => {
      update(data);
      toast.success(`${data.referenceNo} is now ${APPLICATION_STATUS[data.status].label.toLowerCase()}`);
      onClose();
    },
    onError: (err) => setError({ text: errorMessage(err), filled: isApiError(err) && err.code === 'OPENINGS_FILLED' }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!to) {
      setError({ text: 'Choose the new status' });
      return;
    }
    setError(null);
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      {(!initial || targets.length > 1) && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium text-ink">Move to</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {targets.map((t) => (
              <label
                key={t}
                className={cx(
                  'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 transition-colors',
                  to === t ? 'border-accent bg-accent-soft' : 'border-line hover:bg-raised',
                )}
              >
                <input
                  type="radio"
                  name="status"
                  className="size-4 accent-accent"
                  checked={to === t}
                  onChange={() => {
                    setTo(t);
                    setError(null);
                  }}
                />
                <span className="flex flex-col">
                  <span className="text-base text-ink">{applicationActionLabel(a.status, t)}</span>
                  <StatusDot meta={APPLICATION_STATUS[t]} className="text-xs text-ink-3" />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {to === 'REJECTED' && a.placement && a.placement.status !== 'COMPLETED' && (
        <p className="text-sm text-warning-ink">The placement for this student will be cancelled.</p>
      )}

      <Field label="Message to the student" optional hint="Shown with the status change in the student's application.">
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={to ? MESSAGE_EXAMPLES[to] : undefined}
          />
        )}
      </Field>
      <Field label="Reviewer note" optional hint="Office only. Saved on the application, replacing the current note.">
        {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>

      {error && (
        <div className="flex flex-col gap-1.5">
          <FieldError>{error.text}</FieldError>
          {error.filled && (
            <p className="pl-5 text-xs text-ink-3">
              {can(P.INTERNSHIPS_MANAGE) ? (
                <>
                  Raise the number of openings on{' '}
                  <Link to={`/internships/${a.internship.id}/edit`} className="text-accent hover:text-accent-hover">
                    {a.internship.code}
                  </Link>{' '}
                  to select more students.
                </>
              ) : (
                'Ask the internship coordinator to raise the number of openings.'
              )}
            </p>
          )}
        </div>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant={to === 'REJECTED' ? 'danger' : 'primary'} loading={save.isPending} disabled={!to}>
          {to ? applicationActionLabel(a.status, to) : 'Change status'}
        </Button>
      </div>
    </form>
  );
}

