import { useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight, ImagePlus, Lock, Trash2 } from 'lucide-react';
import { api, absoluteUrl, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors, useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { ANNOUNCEMENT_TYPE, AUDIENCE } from '@/lib/status';
import { fmtBytes, fmtNumber, fromDateInput, toDateInput, todayInput } from '@/lib/format';
import type { Announcement, AnnouncementType, Audience, FileView } from '@/lib/types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  FieldError,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Textarea,
  cx,
  fieldError,
  useToast,
} from '@/components/ui';
import { LocalityOptions } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';
import { AnnouncementPreview } from './Preview';
import { audiencePhrase, audienceShort, useAnnouncementCache } from './util';

const TYPES = Object.keys(ANNOUNCEMENT_TYPE) as AnnouncementType[];
const AUDIENCES: { value: Audience; hint: string }[] = [
  { value: 'ALL', hint: 'Anyone who opens the app, signed in or not' },
  { value: 'CITIZENS', hint: 'Signed-in citizens and students' },
  { value: 'STUDENTS', hint: 'Students registered for internships' },
  { value: 'LOCALITY', hint: 'People registered in one village or ward' },
];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface TranslationState {
  title: string;
  body: string;
}

interface FormState {
  type: AnnouncementType;
  title: string;
  body: string;
  audience: Audience;
  localityId: string;
  image: { id: string; url: string; name: string; size?: number } | null;
  isPinned: boolean;
  sendPush: boolean;
  expiresOn: string;
  hi: TranslationState;
  mr: TranslationState;
}

type Mode = 'save' | 'submit' | 'publish';

const fromAnnouncement = (a?: Announcement): FormState => ({
  type: a?.type ?? 'GENERAL',
  title: a?.title ?? '',
  body: a?.body ?? '',
  audience: a?.audience ?? 'ALL',
  localityId: a?.localityId ?? '',
  image: a?.imageFileId && a.imageUrl ? { id: a.imageFileId, url: a.imageUrl, name: 'Current image' } : null,
  isPinned: a?.isPinned ?? false,
  sendPush: a?.sendPush ?? true,
  expiresOn: toDateInput(a?.expiresAt),
  hi: { title: a?.translations?.hi?.title ?? '', body: a?.translations?.hi?.body ?? '' },
  mr: { title: a?.translations?.mr?.title ?? '', body: a?.translations?.mr?.body ?? '' },
});

function translationsPayload(s: FormState, had: boolean) {
  const clean = (t: TranslationState) => ({
    ...(t.title.trim() ? { title: t.title.trim() } : {}),
    ...(t.body.trim() ? { body: t.body.trim() } : {}),
  });
  const hi = clean(s.hi);
  const mr = clean(s.mr);
  const any = Object.keys(hi).length + Object.keys(mr).length > 0;
  // An empty object clears earlier translations; null would leave them unchanged.
  return any || had ? { hi, mr } : null;
}

const payload = (s: FormState, had: boolean) => ({
  type: s.type,
  title: s.title.trim(),
  body: s.body.trim(),
  translations: translationsPayload(s, had),
  audience: s.audience,
  localityId: s.audience === 'LOCALITY' ? s.localityId || null : null,
  imageFileId: s.image?.id ?? null,
  isPinned: s.isPinned,
  sendPush: s.sendPush,
  expiresAt: s.expiresOn ? fromDateInput(s.expiresOn, '23:59') : null,
});

function validate(s: FormState) {
  const e: Record<string, string> = {};
  const title = s.title.trim();
  const body = s.body.trim();
  if (title.length < 4) e.title = title ? 'Write at least 4 characters' : 'Add a title';
  else if (title.length > 200) e.title = 'Keep the title under 200 characters';
  if (body.length < 10) e.body = body ? 'Write at least 10 characters' : 'Write the message';
  else if (body.length > 5000) e.body = 'Keep the message under 5,000 characters';
  if (s.audience === 'LOCALITY' && !s.localityId) e.localityId = 'Choose the village or ward';
  if (s.expiresOn && s.expiresOn < todayInput()) e.expiresAt = 'Choose today or a later date';
  for (const lang of ['hi', 'mr'] as const) {
    const t = s[lang];
    const name = lang === 'hi' ? 'Hindi' : 'Marathi';
    if (t.title.trim() && !t.body.trim()) e[`translations.${lang}.body`] = `Add the ${name} text too, or clear the ${name} title`;
    if (!t.title.trim() && t.body.trim()) e[`translations.${lang}.title`] = `Add the ${name} title too, or clear the ${name} text`;
  }
  return e;
}

export default function AnnouncementForm() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ['announcement', id],
    queryFn: () => api.get<Announcement>(`/admin/announcements/${id}`),
    enabled: !!id,
  });
  usePage(
    { label: 'Public outreach' },
    { label: 'Announcements', to: '/announcements' },
    ...(id ? [{ label: query.data?.title ?? 'Announcement', to: `/announcements/${id}` }, { label: 'Edit' }] : [{ label: 'New announcement' }]),
  );

  if (!id) return <AnnouncementEditor />;
  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="announcement" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <FormSkeleton />;
  return <AnnouncementEditor key={query.data.id} existing={query.data} />;
}

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading announcement">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="flex flex-col gap-5 p-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className={cx('w-full', i === 2 ? 'h-32' : 'h-9')} />
            </div>
          ))}
        </Card>
        <Card className="p-5">
          <Skeleton className="h-40 w-full" />
        </Card>
      </div>
    </div>
  );
}

function AnnouncementEditor({ existing }: { existing?: Announcement }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const meta = useMeta();
  const cache = useAnnouncementCache();
  const canPublish = can(P.ANNOUNCEMENTS_PUBLISH);
  const [s, setState] = useState<FormState>(() => fromAnnouncement(existing));
  const { errors, setErrors, clear } = useFieldErrors();
  const [banner, setBanner] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const hadTranslations = !!existing?.translations && (!!existing.translations.hi || !!existing.translations.mr);
  const [translationsOpen, setTranslationsOpen] = useState(() => hadTranslations);

  const set = <K extends keyof FormState>(key: K, value: FormState[K], errorKey: string = key) => {
    setState((prev) => ({ ...prev, [key]: value }));
    clear(errorKey);
  };
  const setT = (lang: 'hi' | 'mr', field: keyof TranslationState, value: string) => {
    setState((prev) => ({ ...prev, [lang]: { ...prev[lang], [field]: value } }));
    clear(`translations.${lang}.${field}`);
  };

  const save = useMutation({
    mutationFn: async (mode: Mode) => {
      const body = payload(s, hadTranslations);
      const saved = existing
        ? await api.put<Announcement>(`/admin/announcements/${existing.id}`, body)
        : await api.post<Announcement>('/admin/announcements', body);
      try {
        if (mode === 'submit' && saved.status === 'DRAFT') {
          return { a: await api.post<Announcement>(`/admin/announcements/${saved.id}/submit`), mode, followUp: null };
        }
        if (mode === 'publish' && (saved.status === 'DRAFT' || saved.status === 'PENDING_APPROVAL')) {
          return { a: await api.post<Announcement>(`/admin/announcements/${saved.id}/publish`), mode, followUp: null };
        }
      } catch (err) {
        return { a: saved, mode, followUp: err };
      }
      return { a: saved, mode, followUp: null };
    },
    onSuccess: ({ a, mode, followUp }) => {
      cache(a);
      if (followUp) toast.error(`Saved, but it could not be ${mode === 'publish' ? 'published' : 'submitted'}: ${errorMessage(followUp)}`);
      else if (mode === 'publish') toast.success(`Published to ${audienceShort(a.audience, a.locality)}`);
      else if (mode === 'submit') toast.success('Sent for approval');
      else if (a.status === 'PUBLISHED') toast.success('Changes saved. The app shows them now.');
      else toast.success(existing ? 'Changes saved' : 'Draft saved');
      navigate(`/announcements/${a.id}`);
    },
    onError: (err) => {
      if (isApiError(err) && Object.keys(err.fields).length) {
        setErrors(err.fields);
        if (Object.keys(err.fields).some((k) => k.startsWith('translations'))) setTranslationsOpen(true);
        setBanner('Some fields need attention.');
      } else if (isApiError(err) && err.code === 'INVALID_IMAGE') setErrors({ imageFileId: err.message });
      else if (isApiError(err) && err.code === 'INVALID_LOCALITY') setErrors({ localityId: err.message });
      else setBanner(errorMessage(err));
    },
  });

  const run = (mode: Mode) => {
    setBanner(null);
    const local = validate(s);
    setErrors(local);
    if (Object.keys(local).length) {
      if (Object.keys(local).some((k) => k.startsWith('translations'))) setTranslationsOpen(true);
      setBanner('Some fields need attention.');
      return;
    }
    if (mode === 'publish') setConfirming(true);
    else save.mutate(mode);
  };

  // States in which the API refuses edits.
  if (existing?.status === 'ARCHIVED') {
    return (
      <Blocked title="Archived announcements cannot be edited" back={`/announcements/${existing.id}`}>
        Write a new announcement if the notice needs to go out again.
      </Blocked>
    );
  }
  if (existing?.status === 'PUBLISHED' && !canPublish) {
    return (
      <Blocked title="Only a publisher can edit a published announcement" back={`/announcements/${existing.id}`}>
        Ask a colleague with publishing rights to make the change.
      </Blocked>
    );
  }

  const status = existing?.status ?? 'DRAFT';
  const localityName = meta.data?.localities.find((l) => l.id === s.localityId)?.name ?? null;
  const translated = (['hi', 'mr'] as const).filter((l) => s[l].title.trim() || s[l].body.trim()).length;

  return (
    <>
      <PageHeader
        title={existing ? 'Edit announcement' : 'New announcement'}
        description={
          status === 'PUBLISHED'
            ? 'This announcement is live. Saved changes show in the app at once. No new notification is sent.'
            : canPublish
              ? 'Save it as a draft, or publish it now. Publishing sends it to the audience you choose.'
              : 'Save it as a draft, then submit it. Someone with publishing rights approves it before it goes out.'
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              run('save');
            }}
          >
            <Section title="Message">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Type" error={errors.type}>
                  {(fid) => (
                    <Select id={fid} value={s.type} onChange={(e) => set('type', e.target.value as AnnouncementType)}>
                      {TYPES.map((t) => (
                        <option key={t} value={t}>
                          {ANNOUNCEMENT_TYPE[t]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
              <Field label="Title" error={errors.title}>
                {(fid, d) => (
                  <Input
                    id={fid}
                    aria-describedby={d}
                    invalid={!!errors.title}
                    maxLength={200}
                    value={s.title}
                    onChange={(e) => set('title', e.target.value)}
                    placeholder="For example: Water supply cut in Ward 4 on Saturday"
                  />
                )}
              </Field>
              <Field
                label="Message"
                error={errors.body}
                hint={<span className="tabular-nums">{fmtNumber(s.body.trim().length)} / 5,000 characters. Line breaks are kept.</span>}
              >
                {(fid, d) => (
                  <Textarea
                    id={fid}
                    aria-describedby={d}
                    invalid={!!errors.body}
                    rows={7}
                    maxLength={5000}
                    value={s.body}
                    onChange={(e) => set('body', e.target.value)}
                    placeholder="What is happening, where and when, and what people should do."
                  />
                )}
              </Field>
            </Section>

            <Section title="Who receives it">
              <fieldset className="flex flex-col gap-1.5">
                <legend className="sr-only">Audience</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {AUDIENCES.map((o) => (
                    <label
                      key={o.value}
                      className={cx(
                        'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors',
                        s.audience === o.value ? 'border-accent bg-accent-soft' : 'border-line hover:bg-raised',
                      )}
                    >
                      <input
                        type="radio"
                        name="audience"
                        className="mt-0.5 size-4 accent-accent"
                        checked={s.audience === o.value}
                        onChange={() => {
                          set('audience', o.value);
                          clear('localityId');
                        }}
                      />
                      <span className="flex flex-col">
                        <span className="text-base text-ink">{AUDIENCE[o.value]}</span>
                        <span className="text-sm text-ink-3">{o.hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {s.audience === 'LOCALITY' && (
                <Field label="Village or ward" error={fieldError(errors, 'localityId')}>
                  {(fid) => (
                    <Select id={fid} invalid={!!errors.localityId} value={s.localityId} onChange={(e) => set('localityId', e.target.value)}>
                      <option value="">Choose a village or ward</option>
                      <LocalityOptions meta={meta.data} activeOnly />
                    </Select>
                  )}
                </Field>
              )}
            </Section>

            <Section title="Image" optional description="Shown above the text in the app. A wide photo works best.">
              <ImageField value={s.image} onChange={(image) => set('image', image, 'imageFileId')} error={errors.imageFileId} />
            </Section>

            <Section title="Delivery">
              <Switch
                checked={s.sendPush}
                onChange={(v) => set('sendPush', v)}
                label="Send a push notification when published"
                description={s.sendPush ? 'Phones in the audience get an alert with the title.' : 'It appears in the app feed without an alert.'}
              />
              <Switch
                checked={s.isPinned}
                onChange={(v) => set('isPinned', v)}
                label="Pin to the top of the feed"
                description="Pinned announcements stay above newer ones until they are unpinned or archived."
              />
              <Field label="Remove from the app after" optional error={errors.expiresAt} hint="It stops showing at the end of this day (IST).">
                {(fid, d) => (
                  <Input
                    id={fid}
                    type="date"
                    aria-describedby={d}
                    invalid={!!errors.expiresAt}
                    min={todayInput()}
                    value={s.expiresOn}
                    onChange={(e) => set('expiresOn', e.target.value, 'expiresAt')}
                    className="w-48"
                  />
                )}
              </Field>
            </Section>

            <details className="group border-b border-line" open={translationsOpen} onToggle={(e) => setTranslationsOpen(e.currentTarget.open)}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-6 py-4 select-none [&::-webkit-details-marker]:hidden">
                <ChevronRight className="text-ink-3 transition-transform group-open:rotate-90" aria-hidden />
                <span className="flex flex-1 flex-col">
                  <span className="text-md font-medium text-ink">Hindi and Marathi versions</span>
                  <span className="text-sm text-ink-3">Optional. People who use the app in that language see it. Blank fields show the English text.</span>
                </span>
                <span className="text-sm text-ink-3 tabular-nums">{translated} of 2 added</span>
              </summary>
              <div className="flex flex-col gap-6 px-6 pb-6">
                {(['hi', 'mr'] as const).map((lang) => (
                  <div key={lang} lang={lang} className="flex flex-col gap-4 rounded-lg border border-line bg-page p-4">
                    <p className="text-sm font-medium text-ink">{lang === 'hi' ? 'Hindi · हिन्दी' : 'Marathi · मराठी'}</p>
                    <Field label="Title" error={errors[`translations.${lang}.title`]}>
                      {(fid) => (
                        <Input
                          id={fid}
                          maxLength={200}
                          invalid={!!errors[`translations.${lang}.title`]}
                          value={s[lang].title}
                          onChange={(e) => setT(lang, 'title', e.target.value)}
                          className="bg-card"
                        />
                      )}
                    </Field>
                    <Field label="Message" error={errors[`translations.${lang}.body`]}>
                      {(fid) => (
                        <Textarea
                          id={fid}
                          rows={4}
                          maxLength={5000}
                          invalid={!!errors[`translations.${lang}.body`]}
                          value={s[lang].body}
                          onChange={(e) => setT(lang, 'body', e.target.value)}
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
                <Button variant="ghost" onClick={() => navigate(existing ? `/announcements/${existing.id}` : '/announcements')}>
                  Cancel
                </Button>
                <Actions status={status} canPublish={canPublish} busy={save.isPending ? save.variables : undefined} run={run} />
              </div>
            </div>
          </form>
        </Card>

        <div className="flex max-w-[560px] flex-col gap-3 xl:sticky xl:top-20 xl:max-w-none">
          <p className="text-sm text-ink-3">How it reads in the app</p>
          <AnnouncementPreview
            draft
            data={{
              type: s.type,
              title: s.title.trim(),
              body: s.body.trim(),
              translations: { hi: s.hi, mr: s.mr },
              imageUrl: s.image ? absoluteUrl(s.image.url) : null,
              isPinned: s.isPinned,
              audience: s.audience === 'LOCALITY' ? (localityName ?? AUDIENCE.LOCALITY) : AUDIENCE[s.audience],
              publishedAt: existing?.publishedAt,
            }}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Publish this announcement?"
        description={`It goes live in the app for ${audiencePhrase(s.audience, localityName)}${
          s.sendPush ? ', and a push notification goes to their phones.' : '. No push notification is sent.'
        } This cannot be undone, only archived.`}
        confirmLabel={existing ? 'Save and publish' : 'Publish'}
        onConfirm={() => save.mutateAsync('publish')}
      />
    </>
  );
}

function Actions({ status, canPublish, busy, run }: { status: string; canPublish: boolean; busy?: Mode; run: (m: Mode) => void }) {
  const pending = busy !== undefined;
  if (status === 'PUBLISHED') {
    return (
      <Button type="submit" variant="primary" loading={busy === 'save'} disabled={pending}>
        Save changes
      </Button>
    );
  }
  const draft = status === 'DRAFT';
  return (
    <>
      <Button type="submit" variant={canPublish || draft ? 'secondary' : 'primary'} loading={busy === 'save'} disabled={pending}>
        {draft ? 'Save draft' : 'Save changes'}
      </Button>
      {canPublish ? (
        <Button variant="primary" loading={busy === 'publish'} disabled={pending} onClick={() => run('publish')}>
          Save and publish
        </Button>
      ) : (
        draft && (
          <Button variant="primary" loading={busy === 'submit'} disabled={pending} onClick={() => run('submit')}>
            Save and submit for approval
          </Button>
        )
      )}
    </>
  );
}

function Section({ title, description, optional, children }: { title: string; description?: string; optional?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-b border-line px-6 py-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-md font-medium text-ink">
          {title}
          {optional && <span className="ml-1.5 text-sm font-normal text-ink-3">Optional</span>}
        </h2>
        {description && <p className="text-sm text-ink-3">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Blocked({ title, back, children }: { title: string; back: string; children: ReactNode }) {
  return (
    <Card className="mt-2">
      <EmptyState
        icon={<Lock size={18} />}
        title={title}
        action={
          <LinkButton to={back} size="sm">
            Back to the announcement
          </LinkButton>
        }
      >
        {children}
      </EmptyState>
    </Card>
  );
}

// ── Image ───────────────────────────────────────────────────────────────────

function ImageField({
  value,
  onChange,
  error,
}: {
  value: FormState['image'];
  onChange: (v: FormState['image']) => void;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    if (!IMAGE_TYPES.includes(file.type)) {
      setProblem('Choose a JPG, PNG or WebP image');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setProblem(`This image is ${fmtBytes(file.size)}. The limit is 10 MB.`);
      return;
    }
    setBusy(true);
    try {
      const f = await api.upload<FileView>(file, 'PUBLIC_ASSET');
      onChange({ id: f.id, url: `/api/v1/public/files/${f.id}`, name: f.originalName, size: f.sizeBytes });
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const shown = problem ?? error;
  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {value ? (
        <div className="flex items-center gap-4 rounded-lg border border-line p-3">
          <img src={absoluteUrl(value.url)} alt="" className="h-20 w-32 shrink-0 rounded-md bg-raised object-cover" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-base text-ink">{value.name}</span>
            <span className="text-sm text-ink-3">{value.size ? fmtBytes(value.size) : 'Public image'}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button size="sm" loading={busy} onClick={() => input.current?.click()}>
              Replace
            </Button>
            <Button size="sm" variant="ghost" icon={<Trash2 />} disabled={busy} onClick={() => onChange(null)}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void pick(e.dataTransfer.files?.[0]);
          }}
          className={cx(
            'flex h-28 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed bg-page text-center transition-colors hover:bg-raised',
            shown ? 'border-negative' : 'border-line-2',
          )}
        >
          <span className="flex items-center gap-2 text-base text-ink">
            {busy ? 'Uploading…' : (
              <>
                <ImagePlus className="text-ink-3" aria-hidden />
                Choose an image
              </>
            )}
          </span>
          <span className="text-sm text-ink-3">or drop it here · JPG, PNG or WebP, up to 10 MB</span>
        </button>
      )}
      {shown && <FieldError>{shown}</FieldError>}
    </div>
  );
}
