import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ellipsis, ExternalLink, ImagePlus, MapPin, Pencil, UserRoundPlus } from 'lucide-react';
import { api, absoluteUrl, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors, useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { COMPLAINT_STATUS, PRIORITY, PRIORITIES, complaintActionLabel, complaintNeedsNote } from '@/lib/status';
import { fmtDate, fmtDateTime, fmtDue, fmtPhone, humanize } from '@/lib/format';
import type { Assignee, ComplaintDetail as Detail, ComplaintEvent, ComplaintStatus, FileView, Priority } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  Docket,
  ErrorState,
  Facts,
  Field,
  FieldError,
  MenuItem,
  PageHeader,
  Popover,
  Select,
  Skeleton,
  StatusDot,
  Switch,
  Tag,
  Textarea,
  cx,
  useToast,
} from '@/components/ui';
import { CategoryOptions, DetailSection, FileRow, Timeline, openFile, type TimelineEntry } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';

const OPEN: ComplaintStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'];

export default function ComplaintDetail() {
  const { ref = '' } = useParams();
  const query = useQuery({
    queryKey: ['complaint', ref],
    queryFn: () => api.get<Detail>(`/admin/complaints/${encodeURIComponent(ref)}`),
    // Attachment links are signed for 10 minutes; keep them fresh.
    staleTime: 60_000,
    refetchInterval: 8 * 60_000,
    refetchOnWindowFocus: true,
  });
  const c = query.data;
  usePage({ label: 'Grievances' }, { label: 'Complaints', to: '/grievances' }, { label: c?.trackingId ?? ref.toUpperCase(), mono: true });

  if (query.isError && isApiError(query.error) && query.error.status === 404) return <NotFound what="complaint" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!c) return <DetailSkeleton />;
  return <ComplaintView c={c} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading complaint">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-7 w-[480px]" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-5">
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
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

/** The most likely next step for each status. */
function nextStep(c: Detail): ComplaintStatus | 'ASSIGN' | null {
  const can = (s: ComplaintStatus) => c.allowedTransitions.includes(s);
  switch (c.status) {
    case 'SUBMITTED':
      return can('UNDER_REVIEW') ? 'UNDER_REVIEW' : null;
    case 'UNDER_REVIEW':
      return c.permissions.canAssign ? 'ASSIGN' : can('IN_PROGRESS') ? 'IN_PROGRESS' : null;
    case 'ASSIGNED':
      return can('IN_PROGRESS') ? 'IN_PROGRESS' : null;
    case 'IN_PROGRESS':
      return can('RESOLVED') ? 'RESOLVED' : null;
    case 'RESOLVED':
      return can('CLOSED') ? 'CLOSED' : null;
    default:
      return null;
  }
}

function ComplaintView({ c }: { c: Detail }) {
  const { can } = useAuth();
  const [dialog, setDialog] = useState<null | 'assign' | 'edit' | 'attach' | { status: ComplaintStatus | null }>(null);
  const step = nextStep(c);
  const isOpen = OPEN.includes(c.status);
  const canAssign = c.permissions.canAssign && c.status !== 'CLOSED';
  const statusTargets = c.allowedTransitions;

  return (
    <>
      <PageHeader
        meta={
          <>
            <Docket value={c.trackingId} stamp />
            <StatusDot meta={COMPLAINT_STATUS[c.status]} />
            <span className={cx('text-sm', PRIORITY[c.priority].className)}>{PRIORITY[c.priority].label} priority</span>
            {c.isOverdue && <Tag tone="negative">{fmtDue(c.dueAt)}</Tag>}
          </>
        }
        title={c.title}
        description={`Filed ${fmtDateTime(c.createdAt)} by ${c.citizen.name} · ${c.category.name} · ${c.locality.name}`}
        actions={
          <>
            {step === 'ASSIGN' ? (
              <Button variant="primary" icon={<UserRoundPlus />} onClick={() => setDialog('assign')}>
                Assign
              </Button>
            ) : step ? (
              <Button variant="primary" onClick={() => setDialog({ status: step })}>
                {complaintActionLabel(c.status, step)}
              </Button>
            ) : null}
            {canAssign && step !== 'ASSIGN' && (
              <Button icon={<UserRoundPlus />} onClick={() => setDialog('assign')}>
                {c.assignedTo ? 'Reassign' : 'Assign'}
              </Button>
            )}
            {statusTargets.length > 0 && <Button onClick={() => setDialog({ status: null })}>Change status</Button>}
            {c.permissions.canUpdate && (
              <Popover
                trigger={(props) => (
                  <Button {...props} aria-label="More actions" className="px-2.5">
                    <Ellipsis />
                  </Button>
                )}
              >
                {(close) => (
                  <div role="menu">
                    <MenuItem
                      icon={<Pencil />}
                      onClick={() => {
                        close();
                        setDialog('edit');
                      }}
                    >
                      Edit priority and category
                    </MenuItem>
                    <MenuItem
                      icon={<ImagePlus />}
                      onClick={() => {
                        close();
                        setDialog('attach');
                      }}
                    >
                      Add attachment
                    </MenuItem>
                  </div>
                )}
              </Popover>
            )}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="p-6">
            <DetailSection title="What the citizen reported">
              <p className="text-md leading-6 whitespace-pre-line text-ink">{c.description}</p>
              {(c.address || c.landmark || c.latitude !== null) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-2">
                  {c.address && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="text-ink-3" />
                      {c.address}
                    </span>
                  )}
                  {c.landmark && <span>{/^near\b/i.test(c.landmark) ? c.landmark : `Near ${c.landmark}`}</span>}
                  {c.latitude !== null && c.longitude !== null && (
                    <a
                      className="inline-flex items-center gap-1 text-accent hover:text-accent-hover"
                      href={`https://www.openstreetmap.org/?mlat=${c.latitude}&mlon=${c.longitude}#map=17/${c.latitude}/${c.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open map <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              )}
            </DetailSection>

            <Attachments files={c.attachments} />

            {(c.resolutionNote || c.citizenRating !== null) && (
              <div className={cx('mt-6 grid gap-4 border-t border-line pt-5', c.resolutionNote && c.citizenRating !== null && 'sm:grid-cols-2')}>
                {c.resolutionNote && (
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-3">Resolution note sent to the citizen</p>
                    <p className="text-base whitespace-pre-line text-ink">{c.resolutionNote}</p>
                  </div>
                )}
                {c.citizenRating !== null && (
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-3">Citizen feedback</p>
                    <p className="text-base text-ink">
                      <span className="font-medium tabular-nums">{c.citizenRating} / 5</span>
                      {c.feedbackAt && <span className="text-ink-3"> · {fmtDate(c.feedbackAt)}</span>}
                    </p>
                    {c.citizenFeedback && <p className="text-base text-ink-2">“{c.citizenFeedback}”</p>}
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <DetailSection title="Movement" actions={<span className="text-xs text-ink-3">Oldest first · IST</span>}>
              <Timeline entries={ordered(c.events).map(toEntry)} />
              {c.permissions.canUpdate && <NoteComposer id={c.id} />}
            </DetailSection>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-20">
          <Card>
            <CardHeader title="Details" />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Category', value: `${c.category.name}` },
                  {
                    label: c.locality.type === 'VILLAGE' ? 'Village' : 'Ward',
                    value: c.locality.name,
                  },
                  { label: 'Department', value: c.department?.name ?? <span className="text-ink-3">Not set</span> },
                  {
                    label: 'Officer',
                    value: c.assignedTo ? (
                      <span className="flex flex-col">
                        <span>{c.assignedTo.name}</span>
                        {c.assignedTo.designation && <span className="text-sm text-ink-3">{c.assignedTo.designation}</span>}
                      </span>
                    ) : (
                      <span className="text-ink-3">Not assigned</span>
                    ),
                  },
                  {
                    label: 'Due by',
                    value: c.dueAt ? (
                      <span className="flex flex-col">
                        <span className="tabular-nums">{fmtDate(c.dueAt)}</span>
                        <span className={cx('text-sm', c.isOverdue ? 'text-negative-ink' : 'text-ink-3')}>
                          {isOpen ? fmtDue(c.dueAt) : `Target ${c.category.slaDays} days`}
                        </span>
                      </span>
                    ) : (
                      '—'
                    ),
                  },
                  { label: 'Filed', value: <span className="tabular-nums">{fmtDateTime(c.createdAt)}</span> },
                  { label: 'Last update', value: <span className="tabular-nums">{fmtDateTime(c.updatedAt)}</span> },
                  { label: 'Resolved', value: <span className="tabular-nums">{fmtDateTime(c.resolvedAt)}</span>, hidden: !c.resolvedAt },
                  { label: 'Closed', value: <span className="tabular-nums">{fmtDateTime(c.closedAt)}</span>, hidden: !c.closedAt },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Citizen"
              actions={
                can(P.CITIZENS_VIEW) && (
                  <Link to={`/citizens/${c.citizen.id}`} className="text-sm text-accent hover:text-accent-hover">
                    Open record
                  </Link>
                )
              }
            />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Name', value: c.citizen.name },
                  { label: 'Phone', value: <span className="tabular-nums">{fmtPhone(c.citizen.phone)}</span>, hidden: !c.citizen.phone },
                  { label: 'Address', value: c.citizen.address, hidden: !c.citizen.address },
                  { label: 'Lives in', value: c.citizen.locality, hidden: !c.citizen.locality },
                  { label: 'Language', value: { EN: 'English', HI: 'Hindi', MR: 'Marathi' }[c.citizen.language] },
                ]}
              />
              {!c.citizen.phone && <p className="mt-3 text-xs text-ink-3">Contact details are visible to staff with access to citizen profiles.</p>}
            </div>
          </Card>
        </div>
      </div>

      <AssignDialog open={dialog === 'assign'} onClose={() => setDialog(null)} c={c} />
      <StatusDialog
        open={typeof dialog === 'object' && dialog !== null}
        initial={typeof dialog === 'object' && dialog !== null ? dialog.status : null}
        onClose={() => setDialog(null)}
        c={c}
      />
      <EditDialog open={dialog === 'edit'} onClose={() => setDialog(null)} c={c} />
      <AttachDialog open={dialog === 'attach'} onClose={() => setDialog(null)} c={c} />
    </>
  );
}

const RANK: Record<string, number> = { CREATED: 0, STATUS_CHANGED: 1, ASSIGNED: 2, PRIORITY_CHANGED: 3, CATEGORY_CHANGED: 3, NOTE: 4, FEEDBACK: 5 };

/** Oldest first; events written in the same instant follow the workflow order. */
const ordered = (events: ComplaintEvent[]) =>
  [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || (RANK[a.type] ?? 9) - (RANK[b.type] ?? 9));

function toEntry(e: ComplaintEvent): TimelineEntry {
  const meta = (e.metadata ?? {}) as { assigneeName?: string | null; departmentName?: string | null; note?: string | null };
  const actor = e.actor ? (e.actor.role === 'CITIZEN' || e.actor.role === 'STUDENT' ? `${e.actor.name} (citizen)` : e.actor.name) : 'System';
  switch (e.type) {
    case 'CREATED':
      return { id: e.id, tone: 'new', title: 'Complaint filed', body: e.message, actor, at: e.createdAt };
    case 'STATUS_CHANGED':
      return {
        id: e.id,
        tone: e.toStatus ? COMPLAINT_STATUS[e.toStatus].tone : undefined,
        title: (
          <>
            {e.fromStatus ? `${COMPLAINT_STATUS[e.fromStatus].label} → ` : ''}
            <span className="font-medium">{e.toStatus ? COMPLAINT_STATUS[e.toStatus].label : 'Status changed'}</span>
          </>
        ),
        body: e.message,
        actor,
        at: e.createdAt,
      };
    case 'ASSIGNED':
      return {
        id: e.id,
        tone: 'assigned',
        title: (
          <>
            Assigned to <span className="font-medium">{meta.assigneeName ?? meta.departmentName ?? 'no officer'}</span>
            {meta.assigneeName && meta.departmentName ? <span className="text-ink-3"> · {meta.departmentName}</span> : null}
          </>
        ),
        body: e.message ? <span className="text-ink-3">Citizen was told: {e.message}</span> : undefined,
        actor,
        at: e.createdAt,
      };
    case 'NOTE':
      return {
        id: e.id,
        title: e.isPublic ? 'Update sent to the citizen' : 'Note',
        body: e.message,
        actor,
        at: e.createdAt,
        internal: !e.isPublic,
      };
    case 'FEEDBACK':
      return { id: e.id, tone: 'done', title: 'Citizen gave feedback', body: e.message, actor, at: e.createdAt };
    default:
      return { id: e.id, title: e.message ?? humanize(e.type), actor, at: e.createdAt, internal: !e.isPublic };
  }
}

/** Writes a fresh complaint into every cached view of it and refreshes the lists. */
function useComplaintUpdate(_c?: Detail) {
  const qc = useQueryClient();
  return (data: Detail) => {
    qc.setQueriesData<Detail>({ queryKey: ['complaint'] }, (old) => (old && old.id === data.id ? data : old));
    void qc.invalidateQueries({ queryKey: ['complaints'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

// ── Attachments ─────────────────────────────────────────────────────────────

function Attachments({ files }: { files: Detail['attachments'] }) {
  const toast = useToast();
  if (files.length === 0) return null;
  const images = files.filter((f) => f.mimeType.startsWith('image/'));
  const others = files.filter((f) => !f.mimeType.startsWith('image/'));
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5">
      <p className="text-sm text-ink-3">Attachments</p>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {images.map((f) => (
            <button
              key={f.id}
              type="button"
              title={f.originalName}
              onClick={() => openFile(f.id).catch((err: unknown) => toast.error(errorMessage(err)))}
              className="group relative size-32 overflow-hidden rounded-lg border border-line bg-raised"
            >
              <img src={absoluteUrl(f.url)} alt={f.originalName} loading="lazy" className="size-full object-cover transition-opacity group-hover:opacity-90" />
              {f.isInternal && (
                <span className="absolute top-1.5 left-1.5">
                  <Tag>Internal</Tag>
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {others.map((f) => (
        <FileRow key={f.id} file={f} tag={f.isInternal ? <Tag>Internal</Tag> : undefined} />
      ))}
    </div>
  );
}

// ── Notes ───────────────────────────────────────────────────────────────────

function NoteComposer({ id }: { id: string }) {
  const toast = useToast();
  const update = useComplaintUpdate();
  const [text, setText] = useState('');
  const [isPublic, setPublic] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: () => api.post<Detail>(`/admin/complaints/${id}/notes`, { message: text.trim(), isPublic }),
    onSuccess: (data) => {
      update(data);
      setText('');
      setPublic(false);
      toast.success(isPublic ? 'Update sent to the citizen' : 'Note added');
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) {
      setError('Write the note first');
      return;
    }
    setError(null);
    add.mutate();
  };
  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-3 rounded-lg border border-line bg-page p-3">
      <Textarea
        aria-label="Note"
        rows={3}
        placeholder={isPublic ? 'Write an update the citizen will see in the app' : 'Write a note for the office. Citizens do not see these.'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        invalid={!!error}
        className="bg-card"
      />
      {error && <FieldError>{error}</FieldError>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" className="size-4 accent-accent" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} />
          Send to the citizen as an update
        </label>
        <Button type="submit" size="sm" variant={isPublic ? 'primary' : 'secondary'} loading={add.isPending}>
          {isPublic ? 'Send update' : 'Add note'}
        </Button>
      </div>
    </form>
  );
}

// ── Assign ──────────────────────────────────────────────────────────────────

function AssignDialog({ open, onClose, c }: { open: boolean; onClose: () => void; c: Detail }) {
  return (
    <Dialog open={open} onClose={onClose} title={c.assignedTo ? 'Reassign complaint' : 'Assign complaint'} description={c.title} size="md" bare>
      {open && <AssignForm c={c} onClose={onClose} />}
    </Dialog>
  );
}

function AssignForm({ c, onClose }: { c: Detail; onClose: () => void }) {
  const toast = useToast();
  const meta = useMeta();
  const update = useComplaintUpdate(c);
  const assignees = useQuery({
    queryKey: ['assignees'],
    queryFn: () => api.get<Assignee[]>('/admin/complaints/meta/assignees'),
    staleTime: 60_000,
  });
  const [departmentId, setDepartmentId] = useState(c.department?.id ?? '');
  const [assigneeId, setAssigneeId] = useState<string>(c.assignedTo?.id ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const officers = useMemo(() => {
    const list = assignees.data ?? [];
    if (!departmentId) return list;
    return list.filter((a) => a.department?.id === departmentId || !a.department);
  }, [assignees.data, departmentId]);

  const save = useMutation({
    mutationFn: () =>
      api.post<Detail>(`/admin/complaints/${c.id}/assign`, {
        assigneeId: assigneeId || null,
        departmentId: departmentId || null,
        note: note.trim() || null,
      }),
    onSuccess: (data) => {
      update(data);
      toast.success(data.assignedTo ? `Assigned to ${data.assignedTo.name}` : `Sent to ${data.department?.name ?? 'the department'}`);
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!assigneeId && !departmentId) {
      setError('Choose a department, an officer, or both');
      return;
    }
    setError(null);
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <Field label="Department" hint="Officers are filtered to this department. Office-wide staff are always listed.">
        {(id, d) => (
          <Select id={id} aria-describedby={d} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            <option value="">Any department</option>
            {(meta.data?.departments ?? [])
              .filter((dep) => dep.isActive || dep.id === departmentId)
              .map((dep) => (
                <option key={dep.id} value={dep.id}>
                  {dep.name}
                </option>
              ))}
          </Select>
        )}
      </Field>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-ink">Officer</legend>
        <div className="max-h-[260px] overflow-y-auto rounded-lg border border-line">
          <OfficerOption
            checked={assigneeId === ''}
            onChange={() => setAssigneeId('')}
            name="Department only"
            detail="No officer yet. The department is told to act on it."
          />
          {assignees.isLoading && (
            <div className="flex flex-col gap-2 p-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          )}
          {officers.map((o) => (
            <OfficerOption
              key={o.id}
              checked={assigneeId === o.id}
              onChange={() => setAssigneeId(o.id)}
              name={o.name}
              detail={[o.designation, o.department?.name].filter(Boolean).join(' · ') || 'Office-wide'}
              load={o.openAssignments}
            />
          ))}
          {assignees.data && officers.length === 0 && <p className="px-3 py-3 text-sm text-ink-3">No officers in this department.</p>}
        </div>
      </fieldset>

      <Field label="Note for the office" optional hint="Kept internal. The citizen is told which department is acting.">
        {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>

      {error && <FieldError>{error}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Assign
        </Button>
      </div>
    </form>
  );
}

function OfficerOption({ checked, onChange, name, detail, load }: { checked: boolean; onChange: () => void; name: string; detail: string; load?: number }) {
  return (
    <label className={cx('flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0', checked ? 'bg-accent-soft' : 'hover:bg-raised')}>
      <input type="radio" name="officer" className="size-4 accent-accent" checked={checked} onChange={onChange} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base text-ink">{name}</span>
        <span className="truncate text-sm text-ink-3">{detail}</span>
      </span>
      {load !== undefined && <span className="font-mono text-xs whitespace-nowrap text-ink-3 tabular-nums">{load} open</span>}
    </label>
  );
}

// ── Status ──────────────────────────────────────────────────────────────────

function StatusDialog({ open, onClose, c, initial }: { open: boolean; onClose: () => void; c: Detail; initial: ComplaintStatus | null }) {
  return (
    <Dialog open={open} onClose={onClose} title="Change status" description={`Currently ${COMPLAINT_STATUS[c.status].label.toLowerCase()}. The citizen is notified of every status change.`} bare>
      {open && <StatusForm c={c} initial={initial} onClose={onClose} />}
    </Dialog>
  );
}

function StatusForm({ c, initial, onClose }: { c: Detail; initial: ComplaintStatus | null; onClose: () => void }) {
  const toast = useToast();
  const update = useComplaintUpdate(c);
  const targets = c.allowedTransitions;
  const [to, setTo] = useState<ComplaintStatus | ''>(initial ?? (targets.length === 1 ? targets[0] : ''));
  const [note, setNote] = useState('');
  const [notePublic, setNotePublic] = useState(true);
  const { errors, setErrors } = useFieldErrors();
  const needsNote = to ? complaintNeedsNote(c.status, to) : false;

  const save = useMutation({
    mutationFn: () => api.post<Detail>(`/admin/complaints/${c.id}/status`, { status: to, note: note.trim() || null, notePublic }),
    onSuccess: (data) => {
      update(data);
      toast.success(`${data.trackingId} is now ${COMPLAINT_STATUS[data.status].label.toLowerCase()}`);
      onClose();
    },
    onError: (err) => {
      if (isApiError(err) && err.code === 'NOTE_REQUIRED') setErrors({ note: err.message });
      else if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ _: errorMessage(err) });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!to) local.status = 'Choose the new status';
    if (needsNote && !note.trim()) local.note = 'Add a note explaining this change to the citizen';
    setErrors(local);
    if (Object.keys(local).length) return;
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-ink">Move to</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {targets.map((s) => (
            <label
              key={s}
              className={cx(
                'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 transition-colors',
                to === s ? 'border-accent bg-accent-soft' : 'border-line hover:bg-raised',
              )}
            >
              <input type="radio" name="status" className="size-4 accent-accent" checked={to === s} onChange={() => setTo(s)} />
              <span className="flex flex-col">
                <span className="text-base text-ink">{complaintActionLabel(c.status, s)}</span>
                <StatusDot meta={COMPLAINT_STATUS[s]} className="text-xs text-ink-3" />
              </span>
            </label>
          ))}
        </div>
        {errors.status && <FieldError>{errors.status}</FieldError>}
      </fieldset>

      {to === 'ASSIGNED' && !c.assignedTo && <p className="text-sm text-warning-ink">This complaint has no officer yet. Use Assign to choose one.</p>}

      <Field
        label={needsNote ? 'Note to the citizen' : 'Note'}
        optional={!needsNote}
        error={errors.note}
        hint={needsNote ? 'Required for this change. Explain what was done or why.' : undefined}
      >
        {(id, d) => (
          <Textarea
            id={id}
            aria-describedby={d}
            rows={3}
            invalid={!!errors.note}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={to === 'RESOLVED' ? 'For example: The pipeline was flushed and the water tested safe on 14 Dec.' : undefined}
          />
        )}
      </Field>
      {note.trim() && (
        <Switch
          checked={notePublic}
          onChange={setNotePublic}
          label="Show this note to the citizen"
          description={notePublic ? 'The note appears in the citizen’s complaint timeline.' : 'Kept as an internal note. The citizen sees only the status change.'}
        />
      )}
      {errors._ && <FieldError>{errors._}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending} disabled={!to}>
          {to ? complaintActionLabel(c.status, to) : 'Change status'}
        </Button>
      </div>
    </form>
  );
}

// ── Edit priority / category ────────────────────────────────────────────────

function EditDialog({ open, onClose, c }: { open: boolean; onClose: () => void; c: Detail }) {
  return (
    <Dialog open={open} onClose={onClose} title="Edit priority and category" description="Changing the category recalculates the due date from its target days." size="sm" bare>
      {open && <EditForm c={c} onClose={onClose} />}
    </Dialog>
  );
}

function EditForm({ c, onClose }: { c: Detail; onClose: () => void }) {
  const toast = useToast();
  const meta = useMeta();
  const update = useComplaintUpdate(c);
  const [priority, setPriority] = useState<Priority>(c.priority);
  const [categoryId, setCategoryId] = useState(c.category.id);
  const [error, setError] = useState<string | null>(null);
  const changed = priority !== c.priority || categoryId !== c.category.id;
  const save = useMutation({
    mutationFn: () =>
      api.patch<Detail>(`/admin/complaints/${c.id}`, {
        ...(priority !== c.priority ? { priority } : {}),
        ...(categoryId !== c.category.id ? { categoryId } : {}),
      }),
    onSuccess: (data) => {
      update(data);
      toast.success('Complaint updated');
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) save.mutate();
        else onClose();
      }}
      className="flex flex-col gap-4 px-6 pt-5 pb-5"
    >
      <Field label="Priority">
        {(id) => (
          <Select id={id} value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY[p].label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Category">
        {(id) => (
          <Select id={id} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <CategoryOptions meta={meta.data} />
          </Select>
        )}
      </Field>
      <p className="text-sm text-ink-3">To change the department, use Assign.</p>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending} disabled={!changed}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

// ── Attachments upload ──────────────────────────────────────────────────────

function AttachDialog({ open, onClose, c }: { open: boolean; onClose: () => void; c: Detail }) {
  return (
    <Dialog open={open} onClose={onClose} title="Add attachment" description="Photos of completed work, inspection reports or letters. Up to 5 files." size="sm" bare>
      {open && <AttachForm c={c} onClose={onClose} />}
    </Dialog>
  );
}

function AttachForm({ c, onClose }: { c: Detail; onClose: () => void }) {
  const toast = useToast();
  const update = useComplaintUpdate(c);
  const [files, setFiles] = useState<File[]>([]);
  const [internal, setInternal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      const uploaded: FileView[] = [];
      for (const f of files) uploaded.push(await api.upload<FileView>(f, 'COMPLAINT_ATTACHMENT'));
      return api.post<Detail>(`/admin/complaints/${c.id}/attachments`, { fileIds: uploaded.map((u) => u.id), isInternal: internal });
    },
    onSuccess: (data) => {
      update(data);
      toast.success(files.length === 1 ? 'File added' : `${files.length} files added`);
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (files.length === 0) {
          setError('Choose at least one file');
          return;
        }
        setError(null);
        save.mutate();
      }}
      className="flex flex-col gap-4 px-6 pt-5 pb-5"
    >
      <Field label="Files" hint="Images or PDF, up to 10 MB each">
        {(id, d) => (
          <input
            id={id}
            aria-describedby={d}
            type="file"
            multiple
            accept="image/*,application/pdf"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5))}
            className="text-sm text-ink-2 file:mr-3 file:h-8 file:cursor-pointer file:rounded-md file:border file:border-line-2 file:bg-card file:px-3 file:text-sm file:text-ink hover:file:bg-raised"
          />
        )}
      </Field>
      <Switch
        checked={internal}
        onChange={setInternal}
        label="Office only"
        description={internal ? 'The citizen will not see these files.' : 'The citizen sees these files in the app.'}
      />
      {error && <FieldError>{error}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Upload
        </Button>
      </div>
    </form>
  );
}
