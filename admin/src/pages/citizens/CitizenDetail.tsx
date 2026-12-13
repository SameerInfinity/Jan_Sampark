import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, ScrollText, UserRoundCheck, UserRoundX } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { APPLICATION_STATUS, APPOINTMENT_STATUS, COMPLAINT_STATUS } from '@/lib/status';
import { fmtDate, fmtDateTime, fmtPhone, fmtRelative, plural } from '@/lib/format';
import type { CitizenDetail as Detail } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Docket,
  ErrorState,
  Facts,
  PageHeader,
  Skeleton,
  StatusDot,
  Tag,
  useToast,
} from '@/components/ui';
import { openFile } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';
import { AccountStatus } from './shared';
import { GENDER_LABEL, LANGUAGE_LABEL, ROLE_LABEL } from './labels';

export default function CitizenDetail() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['citizen', id],
    queryFn: () => api.get<Detail>(`/admin/citizens/${encodeURIComponent(id)}`),
    // Every fetch is written to the audit log, so do not refetch without reason.
    staleTime: 5 * 60_000,
  });
  const u = query.data;
  usePage({ label: 'People' }, { label: 'Citizens', to: '/citizens' }, { label: u?.name ?? 'Citizen' });

  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="citizen" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!u) return <DetailSkeleton />;
  return <CitizenView u={u} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading citizen">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="border-b border-line px-5 py-4">
            <Skeleton className="h-4 w-32" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex h-12 items-center gap-6 border-b border-line px-5 last:border-b-0">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </Card>
        <Card className="p-5">
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function CitizenView({ u }: { u: Detail }) {
  const { can } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const meta = useMeta();
  const [confirm, setConfirm] = useState(false);
  const canManage = u.canManage && can(P.CITIZENS_MANAGE);
  const cp = u.citizenProfile;
  const sp = u.studentProfile;
  const reasonLabel = (r: string) => meta.data?.appointmentReasons.find((x) => x.value === r)?.label ?? r;
  const phoneDigits = u.phone?.replace(/^91/, '');

  const setStatus = async (reason: string) => {
    const res = await api.post<{ id: string; isActive: boolean }>(`/admin/citizens/${u.id}/status`, { isActive: !u.isActive, reason });
    // Update in place: refetching the record would log another view.
    qc.setQueryData<Detail>(['citizen', u.id], (old) => (old ? { ...old, isActive: res.isActive } : old));
    void qc.invalidateQueries({ queryKey: ['citizens'] });
    toast.success(res.isActive ? `${u.name} can use the app again` : `${u.name} has been signed out and disabled`);
  };

  return (
    <>
      <PageHeader
        meta={
          <>
            <Tag>{ROLE_LABEL[u.role]}</Tag>
            <AccountStatus active={u.isActive} />
          </>
        }
        title={u.name}
        description={`Registered ${fmtDate(u.createdAt)} · ${u.lastLoginAt ? `Last seen ${fmtRelative(u.lastLoginAt)}` : 'Has not signed in yet'}`}
        actions={
          canManage &&
          (u.isActive ? (
            <Button variant="danger" icon={<UserRoundX />} onClick={() => setConfirm(true)}>
              Deactivate account
            </Button>
          ) : (
            <Button icon={<UserRoundCheck />} onClick={() => setConfirm(true)}>
              Reactivate account
            </Button>
          ))
        }
      />

      <p className="-mt-3 mb-6 flex items-center gap-2 text-xs text-ink-3">
        <ScrollText size={14} aria-hidden />
        Opening this record was written to the audit log under your name, as every visit is.
      </p>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader
              title="Complaints"
              description={
                u.complaintStats.total === 0
                  ? 'None filed'
                  : `${plural(u.complaintStats.total, 'complaint')} filed · ${u.complaintStats.open} still open`
              }
              actions={
                can(P.COMPLAINTS_VIEW) &&
                u.complaintStats.total > u.complaints.length &&
                phoneDigits && (
                  <Link to={`/grievances?q=${phoneDigits}`} className="text-sm text-accent hover:text-accent-hover">
                    See all in the register
                  </Link>
                )
              }
            />
            {u.complaints.length === 0 ? (
              <Empty>This person has not filed a complaint.</Empty>
            ) : (
              <div className="overflow-x-auto">
<table className="table-base">
                <thead>
                  <tr>
                    <th className="w-[150px]">Docket</th>
                    <th>Complaint</th>
                    <th>Status</th>
                    <th className="text-right">Filed</th>
                  </tr>
                </thead>
                <tbody>
                  {u.complaints.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <RecordLink to={can(P.COMPLAINTS_VIEW) ? `/grievances/${c.trackingId}` : null}>
                          <Docket value={c.trackingId} />
                        </RecordLink>
                      </td>
                      <td className="max-w-[360px] py-2">
                        <div className="flex flex-col">
                          <span className="truncate text-ink">{c.title}</span>
                          <span className="truncate text-sm text-ink-3">{c.category.name}</span>
                        </div>
                      </td>
                      <td>
                        <StatusDot meta={COMPLAINT_STATUS[c.status]} />
                      </td>
                      <td className="text-right text-sm whitespace-nowrap text-ink-3 tabular-nums">{fmtDate(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
</div>
            )}
          </Card>

          {(u.role === 'STUDENT' || u.applications.length > 0) && (
            <Card>
              <CardHeader
                title="Internship applications"
                description={u.applications.length ? plural(u.applications.length, 'application') : 'None yet'}
              />
              {u.applications.length === 0 ? (
                <Empty>This student has not applied for an internship.</Empty>
              ) : (
                <div className="overflow-x-auto">
<table className="table-base">
                  <thead>
                    <tr>
                      <th className="w-[150px]">Reference</th>
                      <th>Internship</th>
                      <th>Status</th>
                      <th className="text-right">Applied</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.applications.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <RecordLink to={can(P.APPLICATIONS_REVIEW) ? `/applications/${a.referenceNo}` : null}>
                            <Docket value={a.referenceNo} />
                          </RecordLink>
                        </td>
                        <td className="max-w-[360px] truncate text-ink">{a.internship.title}</td>
                        <td>
                          <StatusDot meta={APPLICATION_STATUS[a.status]} />
                        </td>
                        <td className="text-right text-sm whitespace-nowrap text-ink-3 tabular-nums">{fmtDate(a.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
</div>
              )}
            </Card>
          )}

          <Card>
            <CardHeader title="Appointments" description={u.appointments.length ? `Latest ${plural(u.appointments.length, 'request')}` : 'None requested'} />
            {u.appointments.length === 0 ? (
              <Empty>No appointment requests from this person.</Empty>
            ) : (
              <div className="overflow-x-auto">
<table className="table-base">
                <thead>
                  <tr>
                    <th className="w-[150px]">Reference</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th className="text-right">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {u.appointments.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <RecordLink to={can(P.APPOINTMENTS_MANAGE) ? `/appointments/${a.referenceNo}` : null}>
                          <Docket value={a.referenceNo} />
                        </RecordLink>
                      </td>
                      <td className="text-ink">{reasonLabel(a.reason)}</td>
                      <td>
                        <StatusDot meta={APPOINTMENT_STATUS[a.status]} />
                      </td>
                      <td className="text-right text-sm whitespace-nowrap text-ink-3 tabular-nums">
                        {a.scheduledAt ? fmtDateTime(a.scheduledAt) : `Preferred ${fmtDate(a.preferredDate)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
</div>
            )}
          </Card>
        </div>

        <div className="order-first grid items-start gap-6 md:grid-cols-2 xl:sticky xl:top-20 xl:order-none xl:flex xl:flex-col">
          <Card>
            <CardHeader title="Profile" />
            <div className="px-5 py-4">
              <Facts
                items={[
                  { label: 'Phone', value: <span className="tabular-nums">{fmtPhone(u.phone)}</span> },
                  { label: 'Other phone', value: <span className="tabular-nums">{fmtPhone(cp?.alternatePhone)}</span>, hidden: !cp?.alternatePhone },
                  { label: 'Language', value: LANGUAGE_LABEL[u.language] },
                  { label: cp?.locality.type === 'WARD' ? 'Ward' : 'Village', value: cp?.locality.name, hidden: !cp },
                  { label: 'Address', value: cp?.address, hidden: !cp?.address },
                  { label: 'Pincode', value: <span className="tabular-nums">{cp?.pincode}</span>, hidden: !cp?.pincode },
                  { label: 'Gender', value: cp?.gender ? (GENDER_LABEL[cp.gender] ?? cp.gender) : '', hidden: !cp?.gender },
                  { label: 'Date of birth', value: <span className="tabular-nums">{fmtDate(cp?.dateOfBirth)}</span>, hidden: !cp?.dateOfBirth },
                  {
                    label: 'Consent',
                    value: u.consentAcceptedAt ? (
                      <span className="tabular-nums">Accepted {fmtDate(u.consentAcceptedAt)}</span>
                    ) : (
                      <span className="text-ink-3">Not recorded</span>
                    ),
                  },
                  { label: 'Registered', value: <span className="tabular-nums">{fmtDateTime(u.createdAt)}</span> },
                  { label: 'Last sign-in', value: <span className="tabular-nums">{fmtDateTime(u.lastLoginAt, 'Never')}</span> },
                ]}
              />
              {!cp && u.role === 'CITIZEN' && <p className="mt-3 text-xs text-ink-3">This citizen has not completed the address part of the profile.</p>}
            </div>
          </Card>

          {sp && <StudentProfile sp={sp} />}
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={u.isActive ? `Deactivate ${u.name}?` : `Reactivate ${u.name}?`}
        description={
          u.isActive
            ? 'They are signed out of the app at once and cannot sign in again until the account is reactivated. Their complaints and applications stay on record.'
            : 'They will be able to sign in to the app with their phone number again.'
        }
        confirmLabel={u.isActive ? 'Deactivate' : 'Reactivate'}
        danger={u.isActive}
        reason={{
          label: 'Reason',
          required: true,
          min: 5,
          hint: 'Kept in the audit log with your name.',
          placeholder: u.isActive ? 'For example: Duplicate account, citizen asked for it to be closed' : 'For example: Identity confirmed at the office',
        }}
        onConfirm={setStatus}
      />
    </>
  );
}

function StudentProfile({ sp }: { sp: NonNullable<Detail['studentProfile']> }) {
  const { can } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const skills = [...sp.technicalSkills, ...sp.softSkills];
  return (
    <Card>
      <CardHeader title="Student profile" />
      <div className="flex flex-col gap-4 px-5 py-4">
        <Facts
          items={[
            { label: 'Email', value: <a className="block truncate text-accent hover:text-accent-hover" title={sp.email} href={`mailto:${sp.email}`}>{sp.email}</a> },
            { label: 'Institution', value: sp.institution },
            { label: 'Course', value: sp.course === sp.qualification ? sp.course : `${sp.course} · ${sp.qualification}` },
            {
              label: 'Year',
              value: (
                <span className="tabular-nums">
                  Year {sp.yearOfStudy}
                  {sp.graduationYear ? ` · graduating ${sp.graduationYear}` : ''}
                </span>
              ),
            },
          ]}
        />
        {skills.length > 0 && (
          <TagGroup label="Skills">
            {sp.technicalSkills.map((s) => (
              <Tag key={`t-${s}`}>{s}</Tag>
            ))}
            {sp.softSkills.map((s) => (
              <Tag key={`s-${s}`} className="text-ink-3">
                {s}
              </Tag>
            ))}
          </TagGroup>
        )}
        {sp.interests.length > 0 && (
          <TagGroup label="Interests">
            {sp.interests.map((s) => (
              <Tag key={s}>{s}</Tag>
            ))}
          </TagGroup>
        )}
        {sp.bio && <p className="text-base whitespace-pre-line text-ink-2">{sp.bio}</p>}
        {(sp.linkedinUrl || sp.portfolioUrl) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {sp.linkedinUrl && <ExternalAnchor href={sp.linkedinUrl}>LinkedIn</ExternalAnchor>}
            {sp.portfolioUrl && <ExternalAnchor href={sp.portfolioUrl}>Portfolio</ExternalAnchor>}
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex min-w-0 flex-col">
            <span className="text-sm text-ink-3">Résumé</span>
            <span className="truncate text-base text-ink">{sp.resumeFile?.originalName ?? 'Not uploaded'}</span>
          </div>
          {sp.resumeFile &&
            (can(P.APPLICATIONS_REVIEW) ? (
              <Button
                size="sm"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await openFile(sp.resumeFile!.id);
                  } catch (err) {
                    toast.error(errorMessage(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Open
              </Button>
            ) : (
              <span className="max-w-[140px] text-right text-xs text-ink-3">Visible to staff who review applications</span>
            ))}
        </div>
      </div>
    </Card>
  );
}

function TagGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-ink-3">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function ExternalAnchor({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:text-accent-hover">
      {children} <ExternalLink size={13} aria-hidden />
    </a>
  );
}

function RecordLink({ to, children }: { to: string | null; children: ReactNode }) {
  if (!to) return <>{children}</>;
  return (
    <Link to={to} className="rounded-xs hover:underline hover:decoration-line-2 hover:underline-offset-4">
      {children}
    </Link>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-6 text-sm text-ink-3">{children}</p>;
}
