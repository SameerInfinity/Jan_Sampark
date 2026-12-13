import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useFieldErrors, useMeta } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { INTERNSHIP_STATUS, WORK_MODE } from '@/lib/status';
import { addDaysInput, fmtDate, fromDateInput, toDateInput, todayInput } from '@/lib/format';
import type { Internship, InternshipDetail, InternshipStatus, WorkMode } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  Docket,
  ErrorState,
  Field,
  FieldError,
  Input,
  LinesInput,
  LinkButton,
  PageHeader,
  Segmented,
  Skeleton,
  TagsInput,
  Textarea,
  cx,
  fieldError,
  useToast,
} from '@/components/ui';
import { NotFound } from '@/pages/NotFound';

interface FormState {
  title: string;
  department: string;
  description: string;
  responsibilities: string[];
  eligibility: string;
  skillsRequired: string[];
  location: string;
  mode: WorkMode;
  durationWeeks: string;
  stipend: string;
  openings: string;
  startDate: string;
  applicationDeadline: string;
  status: InternshipStatus;
}

const STATUS_CHOICES: { value: InternshipStatus; label: string; detail: string }[] = [
  { value: 'DRAFT', label: 'Draft', detail: 'Only office staff can see it.' },
  { value: 'OPEN', label: 'Open for applications', detail: 'Students see it in the app and can apply until the deadline.' },
  { value: 'CLOSED', label: 'Closed', detail: 'No new applications. Existing applicants keep their status.' },
  { value: 'ARCHIVED', label: 'Archived', detail: 'Hidden from students and from the current list.' },
];

export default function InternshipForm() {
  const { id } = useParams();
  const editing = !!id;
  const query = useQuery({
    queryKey: ['internship', id],
    queryFn: () => api.get<InternshipDetail>(`/admin/internships/${id}`),
    enabled: editing,
  });
  const existing = query.data;
  usePage(
    { label: 'Internships' },
    { label: 'Opportunities', to: '/internships' },
    ...(editing ? [{ label: existing?.code ?? '…', to: `/internships/${id}`, mono: true }, { label: 'Edit' }] : [{ label: 'New opportunity' }]),
  );

  if (editing) {
    if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="opportunity" />;
    if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
    if (!existing) return <FormSkeleton />;
  }
  return <InternshipEditor key={existing?.id ?? 'new'} existing={existing} />;
}

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading opportunity">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-7 w-72" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="flex flex-col gap-5 p-6">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}

function initialState(i?: Internship): FormState {
  if (!i) {
    return {
      title: '',
      department: '',
      description: '',
      responsibilities: [],
      eligibility: '',
      skillsRequired: [],
      location: '',
      mode: 'ONSITE',
      durationWeeks: '8',
      stipend: '',
      openings: '2',
      startDate: '',
      applicationDeadline: addDaysInput(todayInput(), 21),
      status: 'DRAFT',
    };
  }
  return {
    title: i.title,
    department: i.department,
    description: i.description,
    responsibilities: i.responsibilities,
    eligibility: i.eligibility,
    skillsRequired: i.skillsRequired,
    location: i.location,
    mode: i.mode,
    durationWeeks: String(i.durationWeeks),
    stipend: i.stipend === null ? '' : String(i.stipend),
    openings: String(i.openings),
    startDate: toDateInput(i.startDate),
    applicationDeadline: toDateInput(i.applicationDeadline),
    status: i.status,
  };
}

const NO_SPIN = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

const intIn = (v: string, min: number, max: number) => /^\d+$/.test(v.trim()) && Number(v) >= min && Number(v) <= max;

function validate(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  const len = (v: string) => v.trim().length;
  if (len(f.title) < 4) e.title = 'Write a title of at least 4 characters';
  if (len(f.department) < 2) e.department = 'Name the department or desk the intern joins';
  if (len(f.description) < 20) e.description = 'Describe the role in at least 20 characters';
  if (f.responsibilities.length > 20) e.responsibilities = 'Keep it to 20 lines or fewer';
  else if (f.responsibilities.some((r) => r.length > 300)) e.responsibilities = 'Each line can be up to 300 characters';
  if (len(f.eligibility) < 5) e.eligibility = 'Say who can apply';
  if (f.skillsRequired.length > 20) e.skillsRequired = 'List up to 20 skills';
  else if (f.skillsRequired.some((s) => s.length > 60)) e.skillsRequired = 'Each skill can be up to 60 characters';
  if (len(f.location) < 2) e.location = 'Where does the intern report?';
  if (!intIn(f.durationWeeks, 1, 52)) e.durationWeeks = 'Between 1 and 52 weeks';
  if (!intIn(f.openings, 1, 500)) e.openings = 'Between 1 and 500';
  if (f.stipend.trim() && !intIn(f.stipend, 0, 200000)) e.stipend = 'A whole amount up to ₹2,00,000, or leave it empty';
  if (!f.applicationDeadline) e.applicationDeadline = 'Choose the last day to apply';
  else if (f.status === 'OPEN' && f.applicationDeadline < todayInput()) e.applicationDeadline = 'To open applications, the deadline must be today or later';
  return e;
}

function InternshipEditor({ existing }: { existing?: InternshipDetail }) {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const meta = useMeta();
  const [f, setF] = useState<FormState>(() => initialState(existing));
  const { errors, setErrors, clear } = useFieldErrors();

  const put = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setF((prev) => ({ ...prev, [key]: value }));
    clear(key);
    clear('_');
  };

  /** Keeps the stored timestamp when the date was not changed. */
  const dateValue = (value: string, original: string | null | undefined, time: string) =>
    original && value === toDateInput(original) ? original : fromDateInput(value, time);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title: f.title.trim(),
        department: f.department.trim(),
        description: f.description.trim(),
        responsibilities: f.responsibilities,
        eligibility: f.eligibility.trim(),
        skillsRequired: f.skillsRequired,
        location: f.location.trim(),
        mode: f.mode,
        durationWeeks: Number(f.durationWeeks),
        stipend: f.stipend.trim() ? Number(f.stipend) : null,
        openings: Number(f.openings),
        startDate: f.startDate ? dateValue(f.startDate, existing?.startDate, '10:00') : null,
        applicationDeadline: dateValue(f.applicationDeadline, existing?.applicationDeadline, '23:59'),
        status: f.status,
      };
      return existing ? api.put<Internship>(`/admin/internships/${existing.id}`, body) : api.post<Internship>('/admin/internships', body);
    },
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ['internships'] });
      void qc.invalidateQueries({ queryKey: ['internship', data.id] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(existing ? `${data.code} saved` : `${data.code} created as ${INTERNSHIP_STATUS[data.status].label.toLowerCase()}`);
      navigate(`/internships/${data.id}`);
    },
    onError: (err) => {
      if (isApiError(err) && err.code === 'DEADLINE_PASSED') setErrors({ applicationDeadline: err.message });
      else if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ _: errorMessage(err) });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local = validate(f);
    setErrors(local);
    if (Object.keys(local).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    save.mutate();
  };

  const err = (...keys: string[]) => fieldError(errors, ...keys);
  const errorCount = Object.keys(errors).filter((k) => k !== '_').length;
  const departments = [...new Set([...(meta.data?.departments ?? []).map((d) => d.name), 'Jan Sampark Desk'])];
  const durationEnd =
    f.startDate && intIn(f.durationWeeks, 1, 52) ? addDaysInput(f.startDate, Number(f.durationWeeks) * 7) : null;
  const choices = STATUS_CHOICES.filter((c) => c.value !== 'ARCHIVED' || existing);
  const saveLabel = existing ? 'Save changes' : f.status === 'OPEN' ? 'Create and open' : f.status === 'DRAFT' ? 'Save draft' : 'Create';

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        meta={existing ? <Docket value={existing.code} stamp /> : undefined}
        title={existing ? `Edit ${existing.title}` : 'New opportunity'}
        description={
          existing
            ? 'Changes show in the app straight away. Applicants keep their applications.'
            : 'Describe the internship the way a student would want to read it. Save it as a draft until it is ready.'
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title="The role" />
            <div className="flex flex-col gap-5 px-5 py-5">
              <Field label="Title" error={err('title')} hint="For example: Constituency Data Analyst Intern">
                {(id, d) => (
                  <Input id={id} aria-describedby={d} invalid={!!err('title')} maxLength={150} value={f.title} onChange={(e) => put('title', e.target.value)} />
                )}
              </Field>
              <Field label="Department or desk" error={err('department')} hint="Where the intern sits. Pick one or type a new name.">
                {(id, d) => (
                  <>
                    <Input
                      id={id}
                      aria-describedby={d}
                      invalid={!!err('department')}
                      list={`${id}-options`}
                      maxLength={120}
                      value={f.department}
                      onChange={(e) => put('department', e.target.value)}
                    />
                    <datalist id={`${id}-options`}>
                      {departments.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </>
                )}
              </Field>
              <Field label="Description" error={err('description')} hint="What the intern will work on and why it matters. At least 20 characters.">
                {(id, d) => (
                  <Textarea
                    id={id}
                    aria-describedby={d}
                    invalid={!!err('description')}
                    rows={5}
                    maxLength={5000}
                    value={f.description}
                    onChange={(e) => put('description', e.target.value)}
                  />
                )}
              </Field>
              <Field label="Responsibilities" optional error={err('responsibilities')} hint="One per line, up to 20.">
                {(id, d) => (
                  <LinesInput
                    id={id}
                    describedBy={d}
                    invalid={!!err('responsibilities')}
                    rows={5}
                    placeholder={'Clean and analyse complaint data\nPrepare the weekly report for the MLA'}
                    value={f.responsibilities}
                    onChange={(v) => put('responsibilities', v)}
                  />
                )}
              </Field>
              <Field label="Who can apply" error={err('eligibility')} hint="Course, year, languages or anything else that is required.">
                {(id, d) => (
                  <Textarea
                    id={id}
                    aria-describedby={d}
                    invalid={!!err('eligibility')}
                    rows={3}
                    maxLength={1000}
                    value={f.eligibility}
                    onChange={(e) => put('eligibility', e.target.value)}
                  />
                )}
              </Field>
              <Field label="Skills" optional error={err('skillsRequired')} hint="Separate with commas, for example: Excel, Marathi typing">
                {(id, d) => (
                  <TagsInput
                    id={id}
                    describedBy={d}
                    invalid={!!err('skillsRequired')}
                    value={f.skillsRequired}
                    onChange={(v) => put('skillsRequired', v)}
                  />
                )}
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Place and dates" />
            <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
              <Field label="Reporting location" error={err('location')} className="sm:col-span-2">
                {(id, d) => (
                  <Input id={id} aria-describedby={d} invalid={!!err('location')} maxLength={150} value={f.location} onChange={(e) => put('location', e.target.value)} />
                )}
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">Work mode</span>
                <div>
                  <Segmented
                    label="Work mode"
                    value={f.mode}
                    onChange={(v) => put('mode', v)}
                    options={(['ONSITE', 'HYBRID', 'REMOTE'] as WorkMode[]).map((m) => ({ value: m, label: WORK_MODE[m] }))}
                  />
                </div>
              </div>
              <Field label="Duration" error={err('durationWeeks')}>
                {(id, d) => (
                  <Affix suffix="weeks">
                    <Input
                      id={id}
                      aria-describedby={d}
                      invalid={!!err('durationWeeks')}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={52}
                      className={cx('pr-16 tabular-nums', NO_SPIN)}
                      value={f.durationWeeks}
                      onChange={(e) => put('durationWeeks', e.target.value)}
                    />
                  </Affix>
                )}
              </Field>
              <Field
                label="Starts on"
                optional
                error={err('startDate')}
                hint={durationEnd ? `Runs until about ${fmtDate(fromDateInput(durationEnd))}.` : 'Leave empty if the date is not fixed yet.'}
              >
                {(id, d) => (
                  <Input id={id} aria-describedby={d} invalid={!!err('startDate')} type="date" value={f.startDate} onChange={(e) => put('startDate', e.target.value)} />
                )}
              </Field>
              <Field label="Applications close on" error={err('applicationDeadline')} hint="Students can apply until the end of this day, IST.">
                {(id, d) => (
                  <Input
                    id={id}
                    aria-describedby={d}
                    invalid={!!err('applicationDeadline')}
                    type="date"
                    value={f.applicationDeadline}
                    onChange={(e) => put('applicationDeadline', e.target.value)}
                  />
                )}
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Seats and stipend" />
            <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
              <Field label="Openings" error={err('openings')} hint="How many students you will select.">
                {(id, d) => (
                  <Input
                    id={id}
                    aria-describedby={d}
                    invalid={!!err('openings')}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={500}
                    className={cx('tabular-nums', NO_SPIN)}
                    value={f.openings}
                    onChange={(e) => put('openings', e.target.value)}
                  />
                )}
              </Field>
              <Field label="Stipend" optional error={err('stipend')} hint="Leave empty for an unpaid internship.">
                {(id, d) => (
                  <Affix prefix="₹" suffix="per month">
                    <Input
                      id={id}
                      aria-describedby={d}
                      invalid={!!err('stipend')}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={200000}
                      step={500}
                      className={cx('pr-24 pl-7 tabular-nums', NO_SPIN)}
                      value={f.stipend}
                      onChange={(e) => put('stipend', e.target.value)}
                    />
                  </Affix>
                )}
              </Field>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-20">
          <Card>
            <CardHeader title="Status" />
            <fieldset className="flex flex-col gap-2 px-4 py-4">
              <legend className="sr-only">Status</legend>
              {choices.map((c) => (
                <label
                  key={c.value}
                  className={cx(
                    'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors',
                    f.status === c.value ? 'border-accent bg-accent-soft' : 'border-line hover:bg-raised',
                  )}
                >
                  <input
                    type="radio"
                    name="status"
                    className="mt-0.5 size-4 accent-accent"
                    checked={f.status === c.value}
                    onChange={() => {
                      put('status', c.value);
                      clear('applicationDeadline');
                    }}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-base text-ink">{c.label}</span>
                    <span className="text-sm text-ink-3">{c.detail}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-2 border-t border-line px-4 py-4">
              {errorCount > 0 && <FieldError>{errorCount === 1 ? 'One field needs attention.' : `${errorCount} fields need attention.`}</FieldError>}
              {errors._ && <FieldError>{errors._}</FieldError>}
              <Button type="submit" variant="primary" loading={save.isPending} className="w-full">
                {saveLabel}
              </Button>
              <LinkButton to={existing ? `/internships/${existing.id}` : '/internships'} variant="ghost" className="w-full">
                Cancel
              </LinkButton>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}

/** Puts a unit before or after a number input. */
function Affix({ prefix, suffix, children }: { prefix?: string; suffix?: string; children: ReactNode }) {
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-ink-3">{prefix}</span>}
      {children}
      {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-3">{suffix}</span>}
    </div>
  );
}
