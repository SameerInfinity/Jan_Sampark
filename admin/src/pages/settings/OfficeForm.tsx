import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useFieldErrors, useOffice } from '@/lib/hooks';
import type { OfficeSettings } from '@/lib/types';
import { Button, Card, ErrorState, Field, FieldError, Input, Skeleton, Textarea, useToast } from '@/components/ui';

export function OfficeForm() {
  const office = useOffice();
  if (office.isError) {
    return (
      <Card>
        <ErrorState error={office.error} onRetry={() => void office.refetch()} />
      </Card>
    );
  }
  if (!office.data) return <OfficeSkeleton />;
  return <OfficeEditor key={JSON.stringify(office.data)} initial={office.data} />;
}

function OfficeSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Loading office details">
      {[0, 1, 2].map((s) => (
        <div key={s} className="grid gap-6 border-b border-line px-6 py-6 last:border-b-0 lg:grid-cols-[240px_minmax(0,1fr)]">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-44" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}

type TextKey = Exclude<keyof OfficeSettings, 'autoCloseResolvedDays'>;

function OfficeEditor({ initial }: { initial: OfficeSettings }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [v, setV] = useState<OfficeSettings>(initial);
  const [days, setDays] = useState(String(initial.autoCloseResolvedDays));
  const { errors, setErrors, clear } = useFieldErrors();
  const dirty = JSON.stringify({ ...v, autoCloseResolvedDays: days }) !== JSON.stringify({ ...initial, autoCloseResolvedDays: String(initial.autoCloseResolvedDays) });

  const save = useMutation({
    mutationFn: () => api.put<OfficeSettings>('/admin/settings/office', { ...v, autoCloseResolvedDays: Number(days) }),
    onSuccess: (data) => {
      qc.setQueryData(['settings', 'office'], data);
      toast.success('Office details saved');
    },
    onError: (err) => {
      if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ _: errorMessage(err) });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (v.mlaName.trim().length < 2) local.mlaName = 'Enter the MLA’s name as it should be printed';
    if (v.officeName.trim().length < 2) local.officeName = 'Enter the office name';
    if (v.constituencyName.trim().length < 2) local.constituencyName = 'Enter the constituency name';
    if (v.email.trim() && !/^\S+@\S+\.\S+$/.test(v.email.trim())) local.email = 'Enter a valid email address';
    const n = Number(days);
    if (!Number.isInteger(n) || n < 1 || n > 60) local.autoCloseResolvedDays = 'Enter a whole number of days from 1 to 60';
    setErrors(local);
    if (Object.keys(local).length) return;
    save.mutate();
  };

  const text = (key: TextKey, label: string, opts: { hint?: string; optional?: boolean; placeholder?: string; type?: string; className?: string } = {}) => (
    <Field label={label} error={errors[key]} hint={opts.hint} optional={opts.optional} className={opts.className}>
      {(id, d) => (
        <Input
          id={id}
          aria-describedby={d}
          type={opts.type}
          placeholder={opts.placeholder}
          invalid={!!errors[key]}
          value={v[key]}
          onChange={(e) => {
            setV((prev) => ({ ...prev, [key]: e.target.value }));
            clear(key);
          }}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate>
      <Card className="overflow-hidden">
        <Section title="Office" description="Printed at the top of reports, the grievance summary and internship certificates.">
          {text('mlaName', 'MLA’s name', { hint: 'As it should appear in print, for example Hon. MLA, Sahyadri Nagar' })}
          {text('officeName', 'Office name')}
          {text('constituencyName', 'Constituency')}
          {text('district', 'District', { optional: true })}
          <Field label="Office address" optional error={errors.officeAddress} className="sm:col-span-2">
            {(id, d) => (
              <Textarea
                id={id}
                aria-describedby={d}
                rows={2}
                value={v.officeAddress}
                onChange={(e) => {
                  setV((prev) => ({ ...prev, officeAddress: e.target.value }));
                  clear('officeAddress');
                }}
              />
            )}
          </Field>
        </Section>

        <Section title="Contact" description="Shown to citizens in the app under Contact the office.">
          {text('helpline', 'Helpline', { optional: true, placeholder: '1800 233 0101' })}
          {text('whatsapp', 'WhatsApp number', { optional: true, placeholder: '98765 43210' })}
          {text('email', 'Email', { optional: true, type: 'email' })}
          {text('website', 'Website', { optional: true, placeholder: 'https://' })}
          {text('officeHours', 'Office hours', { optional: true, placeholder: 'Mon–Sat, 10:00–18:00', className: 'sm:col-span-2' })}
        </Section>

        <Section title="Grievances" description="How long a resolved complaint stays open for the citizen to reopen it.">
          <Field
            label="Close resolved complaints after"
            error={errors.autoCloseResolvedDays}
            hint="If the citizen does not reopen it in this time, the complaint closes on its own."
          >
            {(id, d) => (
              <div className="flex items-center gap-2">
                <Input
                  id={id}
                  aria-describedby={d}
                  type="number"
                  min={1}
                  max={60}
                  className="w-24 tabular-nums"
                  invalid={!!errors.autoCloseResolvedDays}
                  value={days}
                  onChange={(e) => {
                    setDays(e.target.value);
                    clear('autoCloseResolvedDays');
                  }}
                />
                <span className="text-base text-ink-2">days</span>
              </div>
            )}
          </Field>
        </Section>

        <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-line bg-card px-6 py-3">
          {errors._ && <FieldError>{errors._}</FieldError>}
          {dirty && <span className="mr-auto text-sm text-ink-3">You have unsaved changes</span>}
          <Button
            variant="ghost"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setV(initial);
              setDays(String(initial.autoCloseResolvedDays));
              setErrors({});
            }}
          >
            Discard
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!dirty}>
            Save changes
          </Button>
        </div>
      </Card>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-b border-line px-6 py-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <div className="flex flex-col gap-1">
        <h2 className="text-md font-medium text-ink">{title}</h2>
        <p className="text-sm text-ink-3">{description}</p>
      </div>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
