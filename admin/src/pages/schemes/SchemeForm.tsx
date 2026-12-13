import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight, Info, TriangleAlert } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { SCHEME_LEVEL } from '@/lib/status';
import type { Paged, SchemeLevel } from '@/lib/types';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Field,
  FieldError,
  Input,
  LinesInput,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  cx,
  fieldError,
  useToast,
} from '@/components/ui';
import { NotFound } from '@/pages/NotFound';
import { useSchemeCache, type SchemeRecord, type SchemeTranslation } from './util';

const LEVELS = Object.keys(SCHEME_LEVEL) as SchemeLevel[];
const T_FIELDS = ['title', 'summary', 'description', 'applicationProcess'] as const;
type TField = (typeof T_FIELDS)[number];
type TBlock = Record<TField, string>;

interface FormState {
  title: string;
  summary: string;
  description: string;
  category: string;
  level: SchemeLevel;
  department: string;
  eligibility: string[];
  documentsRequired: string[];
  applicationProcess: string;
  officialUrl: string;
  hi: TBlock;
  mr: TBlock;
}

type Mode = 'save' | 'submit' | 'verify';

const block = (t?: SchemeTranslation): TBlock => ({
  title: t?.title ?? '',
  summary: t?.summary ?? '',
  description: t?.description ?? '',
  applicationProcess: t?.applicationProcess ?? '',
});

const fromScheme = (s?: SchemeRecord): FormState => ({
  title: s?.title ?? '',
  summary: s?.summary ?? '',
  description: s?.description ?? '',
  category: s?.category ?? '',
  level: s?.level ?? 'STATE',
  department: s?.department ?? '',
  eligibility: s?.eligibility ?? [],
  documentsRequired: s?.documentsRequired ?? [],
  applicationProcess: s?.applicationProcess ?? '',
  officialUrl: s?.officialUrl ?? '',
  hi: block(s?.translations?.hi),
  mr: block(s?.translations?.mr),
});

/** Keeps translated keys this form does not edit (eligibility and document lists). */
function mergeBlock(prev: SchemeTranslation | undefined, t: TBlock): SchemeTranslation {
  const out: SchemeTranslation = { ...(prev ?? {}) };
  for (const k of T_FIELDS) {
    const v = t[k].trim();
    if (v) out[k] = v;
    else delete out[k];
  }
  return out;
}

function payload(s: FormState, existing?: SchemeRecord) {
  const hi = mergeBlock(existing?.translations?.hi, s.hi);
  const mr = mergeBlock(existing?.translations?.mr, s.mr);
  const had = !!existing?.translations;
  const any = Object.keys(hi).length + Object.keys(mr).length > 0;
  return {
    title: s.title.trim(),
    summary: s.summary.trim(),
    description: s.description.trim(),
    category: s.category.trim(),
    level: s.level,
    department: s.department.trim(),
    eligibility: s.eligibility,
    documentsRequired: s.documentsRequired,
    applicationProcess: s.applicationProcess.trim(),
    officialUrl: s.officialUrl.trim() || null,
    // An empty object clears earlier translations; null would leave them unchanged.
    translations: any || had ? { hi, mr } : null,
  };
}

const isUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

function validate(s: FormState) {
  const e: Record<string, string> = {};
  const len = (key: keyof FormState, min: number, max: number, empty: string) => {
    const v = String(s[key]).trim();
    if (!v) e[key] = empty;
    else if (v.length < min) e[key] = `Write at least ${min} characters`;
    else if (v.length > max) e[key] = `Keep it under ${max.toLocaleString('en-IN')} characters`;
  };
  len('title', 3, 200, 'Add the scheme name');
  len('summary', 10, 500, 'Add a one or two sentence summary');
  len('description', 20, 8000, 'Describe what the scheme gives');
  len('category', 2, 60, 'Add a category');
  len('department', 2, 150, 'Name the department that runs it');
  len('applicationProcess', 10, 4000, 'Explain how to apply');
  if (s.eligibility.length > 30) e.eligibility = 'List at most 30 conditions';
  else if (s.eligibility.some((x) => x.length > 300)) e.eligibility = 'Keep each line under 300 characters';
  if (s.documentsRequired.length > 30) e.documentsRequired = 'List at most 30 documents';
  else if (s.documentsRequired.some((x) => x.length > 200)) e.documentsRequired = 'Keep each line under 200 characters';
  if (s.officialUrl.trim() && !isUrl(s.officialUrl.trim())) e.officialUrl = 'Enter a full web address starting with https://';
  return e;
}

export default function SchemeForm() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ['scheme', id],
    queryFn: () => api.get<SchemeRecord>(`/admin/schemes/${id}`),
    enabled: !!id,
  });
  usePage(
    { label: 'Public outreach' },
    { label: 'Schemes', to: '/schemes' },
    ...(id ? [{ label: query.data?.title ?? 'Scheme', to: `/schemes/${id}` }, { label: 'Edit' }] : [{ label: 'New scheme' }]),
  );

  if (!id) return <SchemeEditor />;
  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="scheme" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <FormSkeleton />;
  return <SchemeEditor key={query.data.id} existing={query.data} />;
}

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading scheme">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-96" />
      </div>
      <Card className="flex max-w-[860px] flex-col gap-5 p-6">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className={cx('w-full', i === 2 ? 'h-32' : 'h-9')} />
          </div>
        ))}
      </Card>
    </div>
  );
}

function SchemeEditor({ existing }: { existing?: SchemeRecord }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const cache = useSchemeCache();
  const canVerify = can(P.SCHEMES_VERIFY);
  const [s, setState] = useState<FormState>(() => fromScheme(existing));
  const { errors, setErrors, clear } = useFieldErrors();
  const [banner, setBanner] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [translationsOpen, setTranslationsOpen] = useState(() => !!existing?.translations && (!!existing.translations.hi || !!existing.translations.mr));

  // Categories already in use, for the suggestion list.
  const known = useQuery({
    queryKey: ['schemes', 'categories'],
    queryFn: () => api.get<Paged<SchemeRecord>>('/admin/schemes', { pageSize: 100 }),
    staleTime: 5 * 60_000,
  });
  const categories = useMemo(() => [...new Set((known.data?.items ?? []).map((x) => x.category))].sort(), [known.data]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
    clear(key);
  };
  const setT = (lang: 'hi' | 'mr', field: TField, value: string) => {
    setState((prev) => ({ ...prev, [lang]: { ...prev[lang], [field]: value } }));
    clear(`translations.${lang}.${field}`);
  };

  const save = useMutation({
    mutationFn: async (mode: Mode) => {
      const body = payload(s, existing);
      const saved = existing
        ? await api.put<SchemeRecord>(`/admin/schemes/${existing.id}`, body)
        : await api.post<SchemeRecord>('/admin/schemes', body);
      try {
        if (mode === 'submit' && saved.status === 'DRAFT') {
          return { scheme: await api.post<SchemeRecord>(`/admin/schemes/${saved.id}/submit`), mode, followUp: null };
        }
        if (mode === 'verify' && saved.status !== 'PUBLISHED') {
          return { scheme: await api.post<SchemeRecord>(`/admin/schemes/${saved.id}/verify`), mode, followUp: null };
        }
      } catch (err) {
        return { scheme: saved, mode, followUp: err };
      }
      return { scheme: saved, mode, followUp: null };
    },
    onSuccess: ({ scheme, mode, followUp }) => {
      cache(scheme);
      if (followUp) toast.error(`Saved, but it could not be ${mode === 'verify' ? 'verified' : 'submitted'}: ${errorMessage(followUp)}`);
      else if (mode === 'verify') toast.success('Verified and published');
      else if (mode === 'submit') toast.success('Sent for verification');
      else if (existing?.status === 'PUBLISHED' && scheme.status !== 'PUBLISHED') toast.info('Changes saved. The scheme is waiting for verification again.');
      else toast.success(existing ? 'Changes saved' : 'Draft saved');
      navigate(`/schemes/${scheme.id}`);
    },
    onError: (err) => {
      if (isApiError(err) && Object.keys(err.fields).length) {
        setErrors(err.fields);
        if (Object.keys(err.fields).some((k) => k.startsWith('translations'))) setTranslationsOpen(true);
        setBanner('Some fields need attention.');
      } else setBanner(errorMessage(err));
    },
  });

  const run = (mode: Mode) => {
    setBanner(null);
    const local = validate(s);
    setErrors(local);
    if (Object.keys(local).length) {
      setBanner('Some fields need attention.');
      return;
    }
    if (mode === 'verify') setConfirming(true);
    else save.mutate(mode);
  };

  const status = existing?.status ?? 'DRAFT';
  const busy = save.isPending ? save.variables : undefined;
  const translated = (['hi', 'mr'] as const).filter((l) => T_FIELDS.some((k) => s[l][k].trim())).length;

  return (
    <>
      <PageHeader
        title={existing ? 'Edit scheme' : 'New scheme'}
        description="Write it for a citizen deciding whether to apply: who qualifies, what to bring, and where to go."
      />

      <Card className="max-w-[860px]">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            run('save');
          }}
        >
          {status === 'PUBLISHED' &&
            (canVerify ? (
              <Notice icon={<Info />} tone="info">
                This scheme is live. Saving keeps it live and records you as the verifier, dated today.
              </Notice>
            ) : (
              <Notice icon={<TriangleAlert />} tone="warning">
                This scheme is live. Saving your changes takes it out of the app until someone verifies it again.
              </Notice>
            ))}

          <Section title="About the scheme">
            <Field label="Scheme name" error={errors.title}>
              {(fid) => <Input id={fid} invalid={!!errors.title} maxLength={200} value={s.title} onChange={(e) => set('title', e.target.value)} />}
            </Field>
            <Field label="Summary" error={errors.summary} hint="One or two sentences. Shown in the scheme list in the app.">
              {(fid, d) => (
                <Textarea
                  id={fid}
                  aria-describedby={d}
                  rows={2}
                  maxLength={500}
                  invalid={!!errors.summary}
                  value={s.summary}
                  onChange={(e) => set('summary', e.target.value)}
                />
              )}
            </Field>
            <Field label="Description" error={errors.description} hint="What the scheme gives and to whom. Include amounts and benefits.">
              {(fid, d) => (
                <Textarea
                  id={fid}
                  aria-describedby={d}
                  rows={6}
                  maxLength={8000}
                  invalid={!!errors.description}
                  value={s.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
              <Field label="Category" error={errors.category} hint="Pick one already in use where it fits, so the app groups them together.">
                {(fid, d) => (
                  <>
                    <Input
                      id={fid}
                      aria-describedby={d}
                      list={`${fid}-list`}
                      maxLength={60}
                      invalid={!!errors.category}
                      value={s.category}
                      onChange={(e) => set('category', e.target.value)}
                      placeholder="For example: Agriculture"
                    />
                    <datalist id={`${fid}-list`}>
                      {categories.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </>
                )}
              </Field>
              <Field label="Level" error={errors.level}>
                {(fid) => (
                  <Select id={fid} value={s.level} onChange={(e) => set('level', e.target.value as SchemeLevel)}>
                    {LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {SCHEME_LEVEL[l]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <Field label="Department" error={errors.department} hint="The ministry or department that runs it.">
              {(fid, d) => (
                <Input
                  id={fid}
                  aria-describedby={d}
                  maxLength={150}
                  invalid={!!errors.department}
                  value={s.department}
                  onChange={(e) => set('department', e.target.value)}
                />
              )}
            </Field>
          </Section>

          <Section title="Who can apply">
            <Field label="Eligibility" optional error={fieldError(errors, 'eligibility')} hint="One condition per line.">
              {(fid, d) => (
                <LinesInput
                  id={fid}
                  describedBy={d}
                  rows={4}
                  invalid={!!fieldError(errors, 'eligibility')}
                  value={s.eligibility}
                  onChange={(v) => set('eligibility', v)}
                  placeholder={'Farmer family that owns cultivable land\nAadhaar-linked bank account'}
                />
              )}
            </Field>
            <Field label="Documents to bring" optional error={fieldError(errors, 'documentsRequired')} hint="One document per line.">
              {(fid, d) => (
                <LinesInput
                  id={fid}
                  describedBy={d}
                  rows={4}
                  invalid={!!fieldError(errors, 'documentsRequired')}
                  value={s.documentsRequired}
                  onChange={(v) => set('documentsRequired', v)}
                  placeholder={'Aadhaar card\n7/12 extract\nBank passbook'}
                />
              )}
            </Field>
          </Section>

          <Section title="How to apply">
            <Field label="Steps" error={errors.applicationProcess} hint="Where to go, what to fill, and who helps locally.">
              {(fid, d) => (
                <Textarea
                  id={fid}
                  aria-describedby={d}
                  rows={4}
                  maxLength={4000}
                  invalid={!!errors.applicationProcess}
                  value={s.applicationProcess}
                  onChange={(e) => set('applicationProcess', e.target.value)}
                />
              )}
            </Field>
            <Field label="Official website" optional error={errors.officialUrl}>
              {(fid) => (
                <Input
                  id={fid}
                  type="url"
                  inputMode="url"
                  invalid={!!errors.officialUrl}
                  value={s.officialUrl}
                  onChange={(e) => set('officialUrl', e.target.value)}
                  placeholder="https://"
                />
              )}
            </Field>
          </Section>

          <details className="group border-b border-line" open={translationsOpen} onToggle={(e) => setTranslationsOpen(e.currentTarget.open)}>
            <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-4 select-none [&::-webkit-details-marker]:hidden">
              <ChevronRight className="text-ink-3 transition-transform group-open:rotate-90" aria-hidden />
              <span className="flex flex-1 flex-col">
                <span className="text-md font-medium text-ink">Hindi and Marathi versions</span>
                <span className="text-sm text-ink-3">Optional. Blank fields show the English text to people using the app in that language.</span>
              </span>
              <span className="text-sm text-ink-3 tabular-nums">{translated} of 2 added</span>
            </summary>
            <div className="flex flex-col gap-6 px-6 pb-6">
              {(['hi', 'mr'] as const).map((lang) => (
                <div key={lang} lang={lang} className="flex flex-col gap-4 rounded-lg border border-line bg-page p-4">
                  <p className="text-sm font-medium text-ink">{lang === 'hi' ? 'Hindi · हिन्दी' : 'Marathi · मराठी'}</p>
                  <Field label="Scheme name" error={errors[`translations.${lang}.title`]}>
                    {(fid) => <Input id={fid} maxLength={200} value={s[lang].title} onChange={(e) => setT(lang, 'title', e.target.value)} className="bg-card" />}
                  </Field>
                  <Field label="Summary" error={errors[`translations.${lang}.summary`]}>
                    {(fid) => (
                      <Textarea id={fid} rows={2} maxLength={500} value={s[lang].summary} onChange={(e) => setT(lang, 'summary', e.target.value)} className="bg-card" />
                    )}
                  </Field>
                  <Field label="Description" error={errors[`translations.${lang}.description`]}>
                    {(fid) => (
                      <Textarea
                        id={fid}
                        rows={4}
                        maxLength={8000}
                        value={s[lang].description}
                        onChange={(e) => setT(lang, 'description', e.target.value)}
                        className="bg-card"
                      />
                    )}
                  </Field>
                  <Field label="How to apply" error={errors[`translations.${lang}.applicationProcess`]}>
                    {(fid) => (
                      <Textarea
                        id={fid}
                        rows={3}
                        maxLength={4000}
                        value={s[lang].applicationProcess}
                        onChange={(e) => setT(lang, 'applicationProcess', e.target.value)}
                        className="bg-card"
                      />
                    )}
                  </Field>
                </div>
              ))}
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="min-h-5">{banner && <FieldError>{banner}</FieldError>}</div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={() => navigate(existing ? `/schemes/${existing.id}` : '/schemes')}>
                Cancel
              </Button>
              {status === 'DRAFT' ? (
                <>
                  <Button type="submit" loading={busy === 'save'} disabled={!!busy}>
                    Save draft
                  </Button>
                  {canVerify ? (
                    <Button variant="primary" loading={busy === 'verify'} disabled={!!busy} onClick={() => run('verify')}>
                      Save, verify and publish
                    </Button>
                  ) : (
                    <Button variant="primary" loading={busy === 'submit'} disabled={!!busy} onClick={() => run('submit')}>
                      Save and submit for verification
                    </Button>
                  )}
                </>
              ) : status === 'PENDING_APPROVAL' && canVerify ? (
                <>
                  <Button type="submit" loading={busy === 'save'} disabled={!!busy}>
                    Save changes
                  </Button>
                  <Button variant="primary" loading={busy === 'verify'} disabled={!!busy} onClick={() => run('verify')}>
                    Save, verify and publish
                  </Button>
                </>
              ) : (
                <Button type="submit" variant="primary" loading={busy === 'save'} disabled={!!busy}>
                  Save changes
                </Button>
              )}
            </div>
          </div>
        </form>
      </Card>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Verify and publish this scheme?"
        description="You confirm that the eligibility, documents and steps match the official source today. It appears in the app at once, stamped with your name and today’s date."
        confirmLabel="Verify and publish"
        onConfirm={() => save.mutateAsync('verify')}
      />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-b border-line px-6 py-5">
      <h2 className="text-md font-medium text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Notice({ icon, tone, children }: { icon: ReactNode; tone: 'info' | 'warning'; children: ReactNode }) {
  return (
    <div
      className={cx(
        'mx-6 mt-5 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm',
        tone === 'warning' ? 'border-[#efd9a1] bg-warning-soft text-warning-ink' : 'border-accent-line bg-accent-soft text-accent',
      )}
    >
      <span className="mt-px shrink-0">{icon}</span>
      <p>{children}</p>
    </div>
  );
}
