import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Lock } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useFieldErrors, useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { EVENT_STATUS, EVENT_TYPE } from '@/lib/status';
import { fmtNumber, fromDateTimeInput, toDateTimeInput } from '@/lib/format';
import type { EventDetail, EventType } from '@/lib/types';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  FieldError,
  Input,
  LinkButton,
  PageHeader,
  Select,
  Skeleton,
  StatusDot,
  Switch,
  Textarea,
  useToast,
} from '@/components/ui';
import { LocalityOptions } from '@/components/domain';
import { NotFound } from '@/pages/NotFound';

const TYPES = Object.keys(EVENT_TYPE) as EventType[];

export default function EventForm() {
  const { id } = useParams();
  const editing = !!id;
  const query = useQuery({
    queryKey: ['event', id],
    queryFn: () => api.get<EventDetail>(`/admin/events/${id}`),
    enabled: editing,
  });
  const e = query.data;
  usePage(
    { label: 'Public outreach' },
    { label: 'Events', to: '/events' },
    ...(editing ? [{ label: e?.title ?? 'Event', to: `/events/${id}` }, { label: 'Edit' }] : [{ label: 'New event' }]),
  );

  if (editing) {
    if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="event" />;
    if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
    if (!e) return <FormSkeleton />;
    if (e.status === 'CANCELLED' || e.status === 'COMPLETED') {
      return (
        <Card className="mt-2">
          <EmptyState
            icon={<Lock size={18} />}
            title="This event can no longer be edited"
            action={
              <LinkButton to={`/events/${e.id}`} size="sm">
                Back to the event
              </LinkButton>
            }
          >
            It is {EVENT_STATUS[e.status].label.toLowerCase()}. Its details stay as they were for the record.
          </EmptyState>
        </Card>
      );
    }
  }
  return <EventFormView key={e?.id ?? 'new'} event={e} />;
}

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading event">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>
      <Card className="max-w-[920px] p-6">
        <div className="flex flex-col gap-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

interface FormState {
  title: string;
  type: EventType;
  description: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  localityId: string;
  registrationOpen: boolean;
  capacity: string;
  mrTitle: string;
  mrDescription: string;
  hiTitle: string;
  hiDescription: string;
}

const fromEvent = (e?: EventDetail): FormState => ({
  title: e?.title ?? '',
  type: e?.type ?? 'PUBLIC_MEETING',
  description: e?.description ?? '',
  startsAt: e ? toDateTimeInput(e.startsAt) : '',
  endsAt: e?.endsAt ? toDateTimeInput(e.endsAt) : '',
  venue: e?.venue ?? '',
  localityId: e?.localityId ?? '',
  registrationOpen: e?.registrationOpen ?? true,
  capacity: e?.capacity != null ? String(e.capacity) : '',
  mrTitle: e?.translations?.mr?.title ?? '',
  mrDescription: e?.translations?.mr?.description ?? '',
  hiTitle: e?.translations?.hi?.title ?? '',
  hiDescription: e?.translations?.hi?.description ?? '',
});

/** API field paths → form keys, so server errors land beside the right control. */
const FIELD_KEYS: Record<string, keyof FormState> = {
  'translations.mr.title': 'mrTitle',
  'translations.mr.description': 'mrDescription',
  'translations.hi.title': 'hiTitle',
  'translations.hi.description': 'hiDescription',
};

type Intent = 'draft' | 'publish' | 'save';

function EventFormView({ event }: { event?: EventDetail }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const meta = useMeta();
  const [v, setV] = useState<FormState>(() => fromEvent(event));
  const [intent, setIntent] = useState<Intent>('draft');
  const { errors, setErrors, clear } = useFieldErrors();
  const isDraft = !event || event.status === 'DRAFT';
  const hasTranslations = !!(v.mrTitle || v.mrDescription || v.hiTitle || v.hiDescription);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setV((prev) => ({ ...prev, [key]: value }));
    clear(key);
    clear('_');
  };

  const body = () => {
    const lang = (title: string, description: string) => {
      const out: { title?: string; description?: string } = {};
      if (title.trim()) out.title = title.trim();
      if (description.trim()) out.description = description.trim();
      return Object.keys(out).length ? out : undefined;
    };
    const mr = lang(v.mrTitle, v.mrDescription);
    const hi = lang(v.hiTitle, v.hiDescription);
    const translations = { ...(mr ? { mr } : {}), ...(hi ? { hi } : {}) };
    return {
      title: v.title.trim(),
      description: v.description.trim(),
      type: v.type,
      venue: v.venue.trim(),
      localityId: v.localityId || null,
      startsAt: fromDateTimeInput(v.startsAt),
      endsAt: fromDateTimeInput(v.endsAt),
      capacity: v.capacity.trim() ? Number(v.capacity) : null,
      registrationOpen: v.registrationOpen,
      // An empty object clears saved translations; null on create means none.
      translations: Object.keys(translations).length ? translations : event ? {} : null,
    };
  };

  const save = useMutation({
    mutationFn: async (how: Intent) => {
      if (!event) return api.post<EventDetail>('/admin/events', body(), how === 'publish' ? { publish: 'true' } : undefined);
      const saved = await api.put<EventDetail>(`/admin/events/${event.id}`, body());
      if (how !== 'publish') return saved;
      try {
        return await api.post<EventDetail>(`/admin/events/${event.id}/publish`);
      } catch (err) {
        // The edits are saved; only publishing failed.
        qc.setQueryData(['event', event.id], saved);
        throw err;
      }
    },
    onSuccess: (data, how) => {
      qc.setQueryData(['event', data.id], data);
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(how === 'publish' ? 'Event published. Citizens can see it in the app.' : how === 'draft' ? 'Saved as draft' : 'Changes saved');
      navigate(`/events/${data.id}`);
    },
    onError: (err, how) => {
      const prefix = event && how === 'publish' ? 'Your changes are saved as a draft, but it could not be published. ' : '';
      if (isApiError(err) && err.code === 'START_IN_PAST') setErrors({ startsAt: err.message, ...(prefix ? { _: prefix.trim() } : {}) });
      else if (isApiError(err) && Object.keys(err.fields).length) {
        const mapped: Record<string, string> = {};
        for (const [k, msg] of Object.entries(err.fields)) mapped[FIELD_KEYS[k] ?? k] = msg;
        setErrors(mapped);
      } else setErrors({ _: prefix + errorMessage(err) });
    },
  });

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const how = ((ev.nativeEvent as SubmitEvent).submitter?.getAttribute('value') as Intent | null) ?? (isDraft ? 'draft' : 'save');
    setIntent(how);
    const local: Record<string, string> = {};
    if (v.title.trim().length < 4) local.title = 'Write a title of at least 4 characters';
    if (v.description.trim().length < 10) local.description = 'Describe the event in at least 10 characters';
    if (v.venue.trim().length < 3) local.venue = 'Enter the venue';
    if (!v.startsAt) local.startsAt = 'Choose when the event starts';
    else if (how === 'publish' && new Date(fromDateTimeInput(v.startsAt)!) < new Date()) local.startsAt = 'The start time must be in the future to publish';
    if (v.endsAt && v.startsAt && v.endsAt <= v.startsAt) local.endsAt = 'End time must be after the start time';
    if (v.capacity.trim()) {
      const n = Number(v.capacity);
      if (!Number.isInteger(n) || n < 1 || n > 100000) local.capacity = 'Enter a whole number from 1 to 1,00,000';
    }
    setErrors(local);
    if (Object.keys(local).length) return;
    save.mutate(how);
  };

  return (
    <>
      <PageHeader
        title={event ? 'Edit event' : 'New event'}
        meta={event && <StatusDot meta={EVENT_STATUS[event.status]} />}
        description={
          event
            ? event.status === 'PUBLISHED'
              ? 'This event is live in the app. Changes show to citizens as soon as you save.'
              : 'This event is a draft. Citizens see it only after it is published.'
            : 'Save as a draft to finish later, or publish so citizens can see it and register.'
        }
      />
      <form noValidate onSubmit={submit} className="max-w-[920px]">
        <Card>
          <Section title="About the event" description="Shown to citizens in the app.">
            <Field label="Title" error={errors.title}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  invalid={!!errors.title}
                  maxLength={200}
                  value={v.title}
                  placeholder="For example: Janata Darbar with the MLA"
                  onChange={(e) => set('title', e.target.value)}
                />
              )}
            </Field>
            <Field label="Type" error={errors.type}>
              {(id, d) => (
                <Select id={id} aria-describedby={d} value={v.type} onChange={(e) => set('type', e.target.value as EventType)} className="sm:max-w-[280px]">
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {EVENT_TYPE[t]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Description" error={errors.description} hint="Who it is for, what to bring, and anything citizens should know.">
              {(id, d) => (
                <Textarea id={id} aria-describedby={d} rows={5} maxLength={5000} invalid={!!errors.description} value={v.description} onChange={(e) => set('description', e.target.value)} />
              )}
            </Field>
          </Section>

          <Section title="When and where" description="Times are in IST.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts" error={errors.startsAt}>
                {(id, d) => <Input id={id} aria-describedby={d} type="datetime-local" invalid={!!errors.startsAt} value={v.startsAt} onChange={(e) => set('startsAt', e.target.value)} />}
              </Field>
              <Field label="Ends" optional error={errors.endsAt}>
                {(id, d) => (
                  <Input id={id} aria-describedby={d} type="datetime-local" min={v.startsAt || undefined} invalid={!!errors.endsAt} value={v.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
                )}
              </Field>
            </div>
            <Field label="Venue" error={errors.venue}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  maxLength={200}
                  invalid={!!errors.venue}
                  value={v.venue}
                  placeholder="For example: Gram Panchayat Hall, Nandgaon"
                  onChange={(e) => set('venue', e.target.value)}
                />
              )}
            </Field>
            <Field label="Village or ward" optional error={errors.localityId} hint="Leave as the whole constituency when the event is for everyone.">
              {(id, d) => (
                <Select id={id} aria-describedby={d} value={v.localityId} onChange={(e) => set('localityId', e.target.value)} className="sm:max-w-[360px]">
                  <option value="">Whole constituency</option>
                  <LocalityOptions meta={meta.data} />
                </Select>
              )}
            </Field>
          </Section>

          <Section title="Registration" description="Citizens register from the app. Each registration can bring family members.">
            <Switch
              checked={v.registrationOpen}
              onChange={(c) => set('registrationOpen', c)}
              label="Citizens can register"
              description={v.registrationOpen ? 'Open from publishing until the event starts, or until it is full.' : 'Citizens see the event but cannot register.'}
            />
            <Field
              label="Capacity"
              optional
              error={errors.capacity}
              hint={
                event && event.registeredCount > 0
                  ? `${fmtNumber(event.registeredCount)} people have registered so far. Leave empty for no limit.`
                  : 'Total people, counting family members. Leave empty for no limit.'
              }
            >
              {(id, d) => (
                <Input id={id} aria-describedby={d} type="number" min={1} max={100000} invalid={!!errors.capacity} value={v.capacity} onChange={(e) => set('capacity', e.target.value)} className="w-40" />
              )}
            </Field>
          </Section>

          <details className="group border-b border-line" open={hasTranslations || undefined}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-6 py-4 text-md font-medium text-ink select-none [&::-webkit-details-marker]:hidden">
              <ChevronRight className="text-ink-3 transition-transform group-open:rotate-90" aria-hidden />
              Marathi and Hindi
              <span className="text-sm font-normal text-ink-3">Optional. Shown to citizens who use the app in that language.</span>
            </summary>
            <div className="grid gap-6 px-6 pb-6 md:grid-cols-2">
              <LanguageFields
                label="Marathi"
                lang="mr"
                title={v.mrTitle}
                description={v.mrDescription}
                errors={{ title: errors.mrTitle, description: errors.mrDescription }}
                onTitle={(t) => set('mrTitle', t)}
                onDescription={(t) => set('mrDescription', t)}
              />
              <LanguageFields
                label="Hindi"
                lang="hi"
                title={v.hiTitle}
                description={v.hiDescription}
                errors={{ title: errors.hiTitle, description: errors.hiDescription }}
                onTitle={(t) => set('hiTitle', t)}
                onDescription={(t) => set('hiDescription', t)}
              />
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl bg-page px-6 py-4">
            <div className="min-w-0 flex-1">{errors._ && <FieldError>{errors._}</FieldError>}</div>
            <div className="flex items-center gap-2">
              <LinkButton to={event ? `/events/${event.id}` : '/events'} variant="ghost">
                Cancel
              </LinkButton>
              {isDraft ? (
                <>
                  <Button type="submit" value="draft" loading={save.isPending && intent === 'draft'} disabled={save.isPending}>
                    Save as draft
                  </Button>
                  <Button type="submit" value="publish" variant="primary" loading={save.isPending && intent === 'publish'} disabled={save.isPending}>
                    Save and publish
                  </Button>
                </>
              ) : (
                <Button type="submit" value="save" variant="primary" loading={save.isPending}>
                  Save changes
                </Button>
              )}
            </div>
          </div>
        </Card>
      </form>
    </>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-4 border-b border-line px-6 py-6 md:grid-cols-[200px_minmax(0,1fr)]">
      <div className="flex flex-col gap-1">
        <h2 className="text-md font-medium text-ink">{title}</h2>
        {description && <p className="text-sm text-ink-3">{description}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

function LanguageFields({
  label,
  lang,
  title,
  description,
  errors,
  onTitle,
  onDescription,
}: {
  label: string;
  lang: 'mr' | 'hi';
  title: string;
  description: string;
  errors: { title?: string; description?: string };
  onTitle: (v: string) => void;
  onDescription: (v: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm text-ink-3">{label}</legend>
      <Field label="Title" optional error={errors.title}>
        {(id, d) => <Input id={id} aria-describedby={d} lang={lang} maxLength={200} invalid={!!errors.title} value={title} onChange={(e) => onTitle(e.target.value)} />}
      </Field>
      <Field label="Description" optional error={errors.description}>
        {(id, d) => (
          <Textarea id={id} aria-describedby={d} lang={lang} rows={4} maxLength={5000} invalid={!!errors.description} value={description} onChange={(e) => onDescription(e.target.value)} />
        )}
      </Field>
    </fieldset>
  );
}
