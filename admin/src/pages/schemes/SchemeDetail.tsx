import { useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Archive, BadgeCheck, ExternalLink, Pencil, RotateCcw, Send } from 'lucide-react';
import { api, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { SCHEME_LEVEL, SCHEME_STATUS } from '@/lib/status';
import { fmtDate, fmtDateTime, plural } from '@/lib/format';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  ErrorState,
  Facts,
  LinkButton,
  PageHeader,
  Segmented,
  Skeleton,
  StatusDot,
  useToast,
} from '@/components/ui';
import { DetailSection } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';
import { VerificationStamp } from './Verification';
import { daysSince, useSchemeCache, type SchemeRecord } from './util';

type Lang = 'en' | 'hi' | 'mr';
const LANG_LABEL: Record<Lang, string> = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' };

export default function SchemeDetail() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['scheme', id],
    queryFn: () => api.get<SchemeRecord>(`/admin/schemes/${encodeURIComponent(id)}`),
  });
  const s = query.data;
  usePage({ label: 'Public outreach' }, { label: 'Schemes', to: '/schemes' }, { label: s?.title ?? 'Scheme' });

  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="scheme" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!s) return <DetailSkeleton />;
  return <SchemeView s={s} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading scheme">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-7 w-[420px]" />
        <Skeleton className="h-4 w-80" />
        <Skeleton className="mt-1 h-7 w-72" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="flex flex-col gap-3 p-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}

type Step = 'submit' | 'verify' | 'return' | 'archive';

/** The scheme as a reader sees it in one language; blank translations fall back to English. */
function inLanguage(s: SchemeRecord, lang: Lang) {
  const base = {
    title: s.title,
    summary: s.summary,
    description: s.description,
    applicationProcess: s.applicationProcess,
    eligibility: s.eligibility,
    documentsRequired: s.documentsRequired,
  };
  const t = lang === 'en' ? undefined : s.translations?.[lang];
  if (!t) return base;
  const pick = (v: string | undefined, fallback: string) => (v && v.trim() ? v : fallback);
  return {
    title: pick(t.title, base.title),
    summary: pick(t.summary, base.summary),
    description: pick(t.description, base.description),
    applicationProcess: pick(t.applicationProcess, base.applicationProcess),
    eligibility: t.eligibility?.length ? t.eligibility : base.eligibility,
    documentsRequired: t.documentsRequired?.length ? t.documentsRequired : base.documentsRequired,
  };
}

function SchemeView({ s }: { s: SchemeRecord }) {
  const { can } = useAuth();
  const toast = useToast();
  const cache = useSchemeCache();
  const [confirm, setConfirm] = useState<Step | null>(null);
  const [picked, setLang] = useState<Lang>('en');
  const canManage = can(P.SCHEMES_MANAGE);
  const canVerify = can(P.SCHEMES_VERIFY);

  const langs: Lang[] = [
    'en',
    ...(['hi', 'mr'] as const).filter((l) => Object.values(s.translations?.[l] ?? {}).some((v) => (Array.isArray(v) ? v.length > 0 : !!v?.trim()))),
  ];
  const lang = langs.includes(picked) ? picked : 'en';
  const t = inLanguage(s, lang);

  const act = useMutation({
    mutationFn: ({ step, reason }: { step: Step; reason?: string }) =>
      api.post<SchemeRecord>(`/admin/schemes/${s.id}/${step}`, step === 'return' ? { reason: reason || null } : {}),
    onSuccess: (data, { step }) => {
      cache(data);
      toast.success(
        {
          submit: 'Sent for verification',
          verify: s.status === 'PUBLISHED' ? 'Marked as checked today' : 'Verified and published',
          return: 'Returned to draft',
          archive: 'Scheme archived',
        }[step],
      );
    },
  });

  const verifyLabel = s.status === 'PUBLISHED' ? 'Mark as checked today' : s.status === 'ARCHIVED' ? 'Verify and publish again' : 'Verify and publish';
  const age = s.status === 'PUBLISHED' && s.lastVerifiedAt ? daysSince(s.lastVerifiedAt) : null;

  return (
    <>
      <PageHeader
        meta={
          <>
            <StatusDot meta={SCHEME_STATUS[s.status]} />
            <span className="text-sm text-ink-3">
              {SCHEME_LEVEL[s.level]} scheme · {s.category}
            </span>
          </>
        }
        title={s.title}
        description={s.department}
        actions={
          <>
            {canVerify && s.status === 'PENDING_APPROVAL' && (
              <Button icon={<RotateCcw />} onClick={() => setConfirm('return')}>
                Return to draft
              </Button>
            )}
            {canManage && s.status === 'DRAFT' && (
              <Button variant={canVerify ? 'secondary' : 'primary'} icon={<Send />} onClick={() => setConfirm('submit')}>
                Submit for verification
              </Button>
            )}
            {canVerify && (
              <Button variant={s.status === 'PUBLISHED' ? 'secondary' : 'primary'} icon={<BadgeCheck />} onClick={() => setConfirm('verify')}>
                {verifyLabel}
              </Button>
            )}
            {canManage && (
              <LinkButton to={`/schemes/${s.id}/edit`} icon={<Pencil />}>
                Edit
              </LinkButton>
            )}
            {s.status !== 'ARCHIVED' && (
              <Button icon={<Archive />} onClick={() => setConfirm('archive')}>
                Archive
              </Button>
            )}
          </>
        }
      />

      <div className="-mt-2 mb-6 flex flex-wrap items-center gap-x-3 gap-y-2">
        <VerificationStamp s={s} />
        {age !== null && age >= 180 && <span className="text-sm text-warning-ink">Checked {plural(age, 'day')} ago. Confirm it is still current.</span>}
        {s.status === 'PENDING_APPROVAL' && <span className="text-sm text-ink-3">{canVerify ? 'Read it through, then verify or return it.' : 'Waiting for a verifier.'}</span>}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader
            title="What citizens read"
            description={s.status === 'PUBLISHED' ? 'Live in the app, with a note that the department decides eligibility.' : 'Not shown in the app until it is verified.'}
            actions={
              langs.length > 1 && <Segmented label="Language" value={lang} onChange={setLang} options={langs.map((l) => ({ value: l, label: LANG_LABEL[l] }))} />
            }
          />
          <div lang={lang} className="flex flex-col gap-7 px-6 py-6">
            {lang !== 'en' && <h3 className="text-xl text-ink">{t.title}</h3>}
            <p className="text-md leading-6 text-ink">{t.summary}</p>
            <DetailSection title="About the scheme">
              <p className="text-base leading-6 whitespace-pre-line text-ink-2">{t.description}</p>
            </DetailSection>
            <div className="grid gap-7 md:grid-cols-2">
              <DetailSection title="Who can apply">
                <List items={t.eligibility} empty="No conditions listed." />
              </DetailSection>
              <DetailSection title="Documents to bring">
                <List items={t.documentsRequired} empty="No documents listed." numbered />
              </DetailSection>
            </div>
            <DetailSection title="How to apply">
              <p className="text-base leading-6 whitespace-pre-line text-ink-2">{t.applicationProcess}</p>
              {s.officialUrl && (
                <a
                  href={s.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 rounded-xs text-base text-accent hover:text-accent-hover"
                >
                  {s.officialUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                  <ExternalLink size={14} aria-hidden />
                </a>
              )}
            </DetailSection>
          </div>
        </Card>

        <Card className="xl:sticky xl:top-20">
          <CardHeader title="Details" />
          <div className="px-5 py-4">
            <Facts
              items={[
                { label: 'Status', value: <StatusDot meta={SCHEME_STATUS[s.status]} /> },
                { label: 'Level', value: SCHEME_LEVEL[s.level] },
                { label: 'Category', value: s.category },
                { label: 'Department', value: s.department },
                {
                  label: 'Official site',
                  value: s.officialUrl ? (
                    <a href={s.officialUrl} target="_blank" rel="noreferrer" className="break-all text-accent hover:text-accent-hover">
                      {s.officialUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    </a>
                  ) : (
                    <span className="text-ink-3">Not given</span>
                  ),
                },
                {
                  label: 'Last verified',
                  value: s.lastVerifiedAt ? (
                    <span className="flex flex-col">
                      <span>{s.verifiedBy?.name ?? '—'}</span>
                      <span className="text-sm text-ink-3 tabular-nums">{fmtDateTime(s.lastVerifiedAt)}</span>
                    </span>
                  ) : (
                    <span className="text-ink-3">Never</span>
                  ),
                },
                {
                  label: 'Added by',
                  value: (
                    <span className="flex flex-col">
                      <span>{s.createdBy?.name ?? '—'}</span>
                      <span className="text-sm text-ink-3 tabular-nums">{fmtDate(s.createdAt)}</span>
                    </span>
                  ),
                },
                { label: 'Last edited', value: <span className="tabular-nums">{fmtDateTime(s.updatedAt)}</span> },
                { label: 'Languages', value: langs.map((l) => LANG_LABEL[l]).join(', ') },
              ]}
            />
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirm === 'submit'}
        onClose={() => setConfirm(null)}
        title="Submit for verification?"
        description="A verifier checks it against the official source before it is published. You can still edit it while it waits."
        confirmLabel="Submit for verification"
        onConfirm={() => act.mutateAsync({ step: 'submit' })}
      />
      <ConfirmDialog
        open={confirm === 'verify'}
        onClose={() => setConfirm(null)}
        title={s.status === 'PUBLISHED' ? 'Confirm the details are still correct?' : 'Verify and publish this scheme?'}
        description={
          s.status === 'PUBLISHED'
            ? 'This records today as the last check, under your name. The scheme stays live.'
            : 'You confirm that the eligibility, documents and steps match the official source today. It appears in the app at once, stamped with your name and today’s date.'
        }
        confirmLabel={verifyLabel}
        onConfirm={() => act.mutateAsync({ step: 'verify' })}
      />
      <ConfirmDialog
        open={confirm === 'return'}
        onClose={() => setConfirm(null)}
        title="Return to draft?"
        description="It goes back to the drafter for changes and stays out of the app."
        confirmLabel="Return to draft"
        reason={{ label: 'What needs to change', placeholder: 'For example: The income limit changed in the 2026 guidelines.', hint: 'Kept in the audit log.' }}
        onConfirm={(reason) => act.mutateAsync({ step: 'return', reason })}
      />
      <ConfirmDialog
        open={confirm === 'archive'}
        onClose={() => setConfirm(null)}
        title="Archive this scheme?"
        description={
          s.status === 'PUBLISHED'
            ? 'It is removed from the app at once. It can be verified and published again later.'
            : 'It is kept for the record. It can be verified and published later.'
        }
        confirmLabel="Archive"
        danger
        onConfirm={() => act.mutateAsync({ step: 'archive' })}
      />
    </>
  );
}

function List({ items, empty, numbered }: { items: string[]; empty: string; numbered?: boolean }) {
  if (items.length === 0) return <p className="text-base text-ink-3">{empty}</p>;
  const Tag = numbered ? 'ol' : 'ul';
  return (
    <Tag className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-base leading-6 text-ink-2">
          <span className="w-4 shrink-0 text-right font-mono text-xs leading-6 text-ink-3 tabular-nums">{numbered ? `${i + 1}.` : '—'}</span>
          <span>{item}</span>
        </li>
      ))}
    </Tag>
  );
}
