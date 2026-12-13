import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, MapPinned, Plus, Tags } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useFieldErrors, useMeta } from '@/lib/hooks';
import type { Category, Department, Locality, LocalityType, Meta } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  Dot,
  EmptyState,
  ErrorState,
  Field,
  FieldError,
  Input,
  Segmented,
  Select,
  Switch,
  TableSkeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { DepartmentOptions } from '@/components/domain';

// ── Shared pieces ───────────────────────────────────────────────────────────

/** Marathi and Hindi names under the English one. */
function LocalNames({ mr, hi }: { mr: string | null; hi: string | null }) {
  if (!mr && !hi) return null;
  return (
    <span className="truncate text-sm text-ink-3">
      {mr && <span lang="mr">{mr}</span>}
      {mr && hi && <span className="text-ink-4"> · </span>}
      {hi && <span lang="hi">{hi}</span>}
    </span>
  );
}

function Shown({ active, on = 'Active', off = 'Hidden' }: { active: boolean; on?: string; off?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink-2">
      <Dot tone={active ? 'done' : 'closed'} />
      {active ? on : off}
    </span>
  );
}

function Panel({
  meta,
  title,
  description,
  addLabel,
  onAdd,
  empty,
  children,
  toolbar,
}: {
  meta: ReturnType<typeof useMeta>;
  title: string;
  description: string;
  addLabel: string;
  onAdd: () => void;
  empty: ReactNode;
  children: (m: Meta) => ReactNode;
  toolbar?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        actions={
          <Button size="sm" icon={<Plus />} onClick={onAdd} disabled={!meta.data}>
            {addLabel}
          </Button>
        }
      />
      {toolbar}
      {meta.isLoading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : meta.isError ? (
        <ErrorState error={meta.error} onRetry={() => void meta.refetch()} />
      ) : meta.data ? (
        children(meta.data) ?? empty
      ) : null}
    </Card>
  );
}

const nullIfBlank = (s: string) => (s.trim() ? s.trim() : null);

/** Shared save handling: invalidate the master lists, toast, close; map field errors. */
function useMasterSave<T>(fn: () => Promise<T>, done: string, onClose: () => void, setErrors: (e: Record<string, string>) => void) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['meta'] });
      toast.success(done);
      onClose();
    },
    onError: (err) => {
      if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else if (isApiError(err) && err.code === 'DUPLICATE') setErrors({ name: err.message });
      else setErrors({ _: errorMessage(err) });
    },
  });
}

function FormFooter({ onClose, busy, label, error }: { onClose: () => void; busy: boolean; label: string; error?: string }) {
  return (
    <>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {label}
        </Button>
      </div>
    </>
  );
}

function NamesFields({
  name,
  mr,
  hi,
  onName,
  onMr,
  onHi,
  errors,
  nameLabel = 'Name in English',
}: {
  name: string;
  mr: string;
  hi: string;
  onName: (v: string) => void;
  onMr: (v: string) => void;
  onHi: (v: string) => void;
  errors: Record<string, string>;
  nameLabel?: string;
}) {
  return (
    <>
      <Field label={nameLabel} error={errors.name} className="sm:col-span-2">
        {(id, d) => <Input id={id} aria-describedby={d} invalid={!!errors.name} value={name} autoFocus onChange={(e) => onName(e.target.value)} />}
      </Field>
      <Field label="Name in Marathi" optional error={errors.nameMr}>
        {(id, d) => <Input id={id} aria-describedby={d} lang="mr" value={mr} onChange={(e) => onMr(e.target.value)} />}
      </Field>
      <Field label="Name in Hindi" optional error={errors.nameHi}>
        {(id, d) => <Input id={id} aria-describedby={d} lang="hi" value={hi} onChange={(e) => onHi(e.target.value)} />}
      </Field>
    </>
  );
}

// ── Categories ──────────────────────────────────────────────────────────────

export function CategoriesPanel() {
  const meta = useMeta();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const deptName = (id: string | null) => meta.data?.departments.find((d) => d.id === id)?.name;
  return (
    <>
      <Panel
        meta={meta}
        title="Complaint categories"
        description="What citizens choose when they file a complaint. Target days set the due date; the default department receives new complaints."
        addLabel="Add category"
        onAdd={() => setEditing('new')}
        empty={<EmptyState icon={<Tags size={18} />} title="No categories yet">Add the first category citizens can file under.</EmptyState>}
      >
        {(m) =>
          m.categories.length === 0 ? null : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th className="w-14 text-right">Order</th>
                    <th>Category</th>
                    <th>Default department</th>
                    <th className="text-right">Target</th>
                    <th>In the app</th>
                  </tr>
                </thead>
                <tbody>
                  {m.categories.map((c) => (
                    <tr key={c.id} className="row-link" onClick={() => setEditing(c)}>
                      <td className="text-right font-mono text-xs text-ink-3">{c.sortOrder}</td>
                      <td className="max-w-[420px] py-2">
                        <div className="flex flex-col">
                          <span className="truncate text-ink">{c.name}</span>
                          <LocalNames mr={c.nameMr} hi={c.nameHi} />
                        </div>
                      </td>
                      <td className="max-w-[260px] truncate text-sm text-ink-2">{deptName(c.defaultDepartmentId) ?? <span className="text-ink-4">None</span>}</td>
                      <td className="text-right text-sm whitespace-nowrap text-ink-2 tabular-nums">{c.slaDays} days</td>
                      <td>
                        <Shown active={c.isActive} on="Shown" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Panel>
      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add category' : 'Edit category'}
        description="Names appear in the citizen app in the language each person has chosen."
        size="md"
        bare
      >
        {editing && <CategoryForm c={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}

function CategoryForm({ c, onClose }: { c: Category | null; onClose: () => void }) {
  const meta = useMeta();
  const [name, setName] = useState(c?.name ?? '');
  const [nameMr, setMr] = useState(c?.nameMr ?? '');
  const [nameHi, setHi] = useState(c?.nameHi ?? '');
  const [description, setDescription] = useState(c?.description ?? '');
  const [icon, setIcon] = useState(c?.icon ?? '');
  const [slaDays, setSla] = useState(String(c?.slaDays ?? 7));
  const [departmentId, setDepartmentId] = useState(c?.defaultDepartmentId ?? '');
  const [sortOrder, setSort] = useState(String(c?.sortOrder ?? (meta.data?.categories.length ?? 0)));
  const [isActive, setActive] = useState(c?.isActive ?? true);
  const { errors, setErrors } = useFieldErrors();

  const body = {
    name: name.trim(),
    nameMr: nullIfBlank(nameMr),
    nameHi: nullIfBlank(nameHi),
    description: nullIfBlank(description),
    icon: nullIfBlank(icon),
    slaDays: Number(slaDays),
    defaultDepartmentId: departmentId || null,
    sortOrder: Number(sortOrder),
    isActive,
  };
  const save = useMasterSave(
    () => (c ? api.put<Category>(`/admin/masters/categories/${c.id}`, body) : api.post<Category>('/admin/masters/categories', body)),
    c ? `Saved ${body.name}` : `Added ${body.name}`,
    onClose,
    setErrors,
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (body.name.length < 2) local.name = 'Enter the category name';
    if (!Number.isInteger(body.slaDays) || body.slaDays < 1 || body.slaDays > 180) local.slaDays = 'Enter a whole number of days from 1 to 180';
    if (!Number.isInteger(body.sortOrder) || body.sortOrder < 0 || body.sortOrder > 999) local.sortOrder = 'Enter a number from 0 to 999';
    setErrors(local);
    if (!Object.keys(local).length) save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <NamesFields name={name} mr={nameMr} hi={nameHi} onName={setName} onMr={setMr} onHi={setHi} errors={errors} />
        <Field label="Description" optional error={errors.description} hint="Helps citizens pick the right category." className="sm:col-span-2">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <Field label="Target days" error={errors.slaDays} hint="A complaint is overdue after this many days.">
          {(id, d) => (
            <Input id={id} aria-describedby={d} type="number" min={1} max={180} className="tabular-nums" invalid={!!errors.slaDays} value={slaDays} onChange={(e) => setSla(e.target.value)} />
          )}
        </Field>
        <Field label="Default department" optional error={errors.defaultDepartmentId}>
          {(id, d) => (
            <Select id={id} aria-describedby={d} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">None</option>
              <DepartmentOptions meta={meta.data} />
            </Select>
          )}
        </Field>
        <Field label="Icon" optional error={errors.icon} hint="Icon name used in the app, for example droplets or construction.">
          {(id, d) => <Input id={id} aria-describedby={d} className="font-mono text-sm" value={icon} onChange={(e) => setIcon(e.target.value)} />}
        </Field>
        <Field label="Order in the list" error={errors.sortOrder} hint="Lower numbers come first.">
          {(id, d) => (
            <Input id={id} aria-describedby={d} type="number" min={0} max={999} className="tabular-nums" invalid={!!errors.sortOrder} value={sortOrder} onChange={(e) => setSort(e.target.value)} />
          )}
        </Field>
      </div>
      <Switch
        checked={isActive}
        onChange={setActive}
        label="Show in the app"
        description={isActive ? 'Citizens can file complaints under this category.' : 'Hidden from citizens. Existing complaints keep it.'}
      />
      <FormFooter onClose={onClose} busy={save.isPending} label={c ? 'Save changes' : 'Add category'} error={errors._} />
    </form>
  );
}

// ── Departments ─────────────────────────────────────────────────────────────

export function DepartmentsPanel() {
  const meta = useMeta();
  const [editing, setEditing] = useState<Department | 'new' | null>(null);
  return (
    <>
      <Panel
        meta={meta}
        title="Departments"
        description="Government departments the office forwards complaints to. Field officers are placed under one."
        addLabel="Add department"
        onAdd={() => setEditing('new')}
        empty={<EmptyState icon={<Building2 size={18} />} title="No departments yet">Add the departments complaints are sent to.</EmptyState>}
      >
        {(m) =>
          m.departments.length === 0 ? null : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Contact person</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {m.departments.map((d) => (
                    <tr key={d.id} className="row-link" onClick={() => setEditing(d)}>
                      <td className="max-w-[380px] py-2">
                        <div className="flex flex-col">
                          <span className="truncate text-ink">{d.name}</span>
                          <LocalNames mr={d.nameMr} hi={d.nameHi} />
                        </div>
                      </td>
                      <td className="max-w-[240px] truncate text-sm text-ink-2">{d.contactName ?? <span className="text-ink-4">—</span>}</td>
                      <td className="text-sm whitespace-nowrap text-ink-2 tabular-nums">{d.contactPhone ?? <span className="text-ink-4">—</span>}</td>
                      <td className="max-w-[220px] truncate text-sm text-ink-2">{d.email ?? <span className="text-ink-4">—</span>}</td>
                      <td>
                        <Shown active={d.isActive} off="Inactive" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Panel>
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add department' : 'Edit department'} size="md" bare>
        {editing && <DepartmentForm d={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}

function DepartmentForm({ d, onClose }: { d: Department | null; onClose: () => void }) {
  const [name, setName] = useState(d?.name ?? '');
  const [nameMr, setMr] = useState(d?.nameMr ?? '');
  const [nameHi, setHi] = useState(d?.nameHi ?? '');
  const [contactName, setContactName] = useState(d?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(d?.contactPhone ?? '');
  const [email, setEmail] = useState(d?.email ?? '');
  const [isActive, setActive] = useState(d?.isActive ?? true);
  const { errors, setErrors } = useFieldErrors();

  const body = {
    name: name.trim(),
    nameMr: nullIfBlank(nameMr),
    nameHi: nullIfBlank(nameHi),
    contactName: nullIfBlank(contactName),
    contactPhone: nullIfBlank(contactPhone),
    email: nullIfBlank(email),
    isActive,
  };
  const save = useMasterSave(
    () => (d ? api.put<Department>(`/admin/masters/departments/${d.id}`, body) : api.post<Department>('/admin/masters/departments', body)),
    d ? `Saved ${body.name}` : `Added ${body.name}`,
    onClose,
    setErrors,
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (body.name.length < 2) local.name = 'Enter the department name';
    if (body.email && !/^\S+@\S+\.\S+$/.test(body.email)) local.email = 'Enter a valid email address';
    if (body.contactPhone && body.contactPhone.length > 20) local.contactPhone = 'Keep the number under 20 characters';
    setErrors(local);
    if (!Object.keys(local).length) save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <NamesFields name={name} mr={nameMr} hi={nameHi} onName={setName} onMr={setMr} onHi={setHi} errors={errors} />
        <Field label="Contact person" optional error={errors.contactName} hint="Usually a designation, for example Executive Engineer.">
          {(id, h) => <Input id={id} aria-describedby={h} value={contactName} onChange={(e) => setContactName(e.target.value)} />}
        </Field>
        <Field label="Contact phone" optional error={errors.contactPhone}>
          {(id, h) => (
            <Input id={id} aria-describedby={h} inputMode="tel" invalid={!!errors.contactPhone} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          )}
        </Field>
        <Field label="Email" optional error={errors.email} className="sm:col-span-2">
          {(id, h) => <Input id={id} aria-describedby={h} type="email" invalid={!!errors.email} value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
      </div>
      <Switch
        checked={isActive}
        onChange={setActive}
        label="Active"
        description={isActive ? 'Complaints can be assigned to this department.' : 'Not offered when assigning. Existing complaints keep it.'}
      />
      <FormFooter onClose={onClose} busy={save.isPending} label={d ? 'Save changes' : 'Add department'} error={errors._} />
    </form>
  );
}

// ── Villages and wards ──────────────────────────────────────────────────────

const TYPE_LABEL: Record<LocalityType, string> = { VILLAGE: 'Village', WARD: 'Ward' };

export function LocalitiesPanel() {
  const meta = useMeta();
  const [editing, setEditing] = useState<Locality | 'new' | null>(null);
  const [type, setType] = useState<'ALL' | LocalityType>('ALL');
  const all = meta.data?.localities ?? [];
  const count = (t: LocalityType) => all.filter((l) => l.type === t).length;
  return (
    <>
      <Panel
        meta={meta}
        title="Villages and wards"
        description="Citizens pick one when they register and when they file a complaint. Reports group complaints by these."
        addLabel="Add village or ward"
        onAdd={() => setEditing('new')}
        empty={<EmptyState icon={<MapPinned size={18} />} title="No villages or wards yet">Add the villages and municipal wards of the constituency.</EmptyState>}
        toolbar={
          <div className="flex items-center border-b border-line px-4 py-2.5">
            <Segmented<'ALL' | LocalityType>
              label="Show"
              value={type}
              onChange={setType}
              options={[
                { value: 'ALL', label: `All ${all.length}` },
                { value: 'VILLAGE', label: `Villages ${count('VILLAGE')}` },
                { value: 'WARD', label: `Wards ${count('WARD')}` },
              ]}
            />
          </div>
        }
      >
        {(m) => {
          const rows = m.localities.filter((l) => type === 'ALL' || l.type === type);
          if (m.localities.length === 0) return null;
          return (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th className="w-20">Code</th>
                    <th>Name</th>
                    <th>Marathi</th>
                    <th>Hindi</th>
                    <th>Type</th>
                    <th>In the app</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((l) => (
                    <tr key={l.id} className="row-link" onClick={() => setEditing(l)}>
                      <td className="font-mono text-xs text-ink-2">{l.code ?? <span className="text-ink-4">—</span>}</td>
                      <td className="max-w-[280px] truncate text-ink">{l.name}</td>
                      <td className="max-w-[240px] truncate text-ink-2" lang="mr">
                        {l.nameMr ?? <span className="text-ink-4">—</span>}
                      </td>
                      <td className="max-w-[240px] truncate text-ink-2" lang="hi">
                        {l.nameHi ?? <span className="text-ink-4">—</span>}
                      </td>
                      <td className="text-sm text-ink-2">{TYPE_LABEL[l.type]}</td>
                      <td>
                        <Shown active={l.isActive} on="Shown" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </Panel>
      <Dialog
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add village or ward' : `Edit ${editing ? TYPE_LABEL[editing.type].toLowerCase() : ''}`}
        size="md"
        bare
      >
        {editing && <LocalityForm l={editing === 'new' ? null : editing} defaultType={type === 'ALL' ? 'VILLAGE' : type} onClose={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}

function LocalityForm({ l, defaultType, onClose }: { l: Locality | null; defaultType: LocalityType; onClose: () => void }) {
  const meta = useMeta();
  const constituencies = meta.data?.constituencies ?? [];
  const [constituencyId, setConstituency] = useState(l?.constituencyId ?? constituencies[0]?.id ?? '');
  const [type, setType] = useState<LocalityType>(l?.type ?? defaultType);
  const [name, setName] = useState(l?.name ?? '');
  const [nameMr, setMr] = useState(l?.nameMr ?? '');
  const [nameHi, setHi] = useState(l?.nameHi ?? '');
  const [code, setCode] = useState(l?.code ?? '');
  const [isActive, setActive] = useState(l?.isActive ?? true);
  const { errors, setErrors } = useFieldErrors();

  const body = { constituencyId, type, name: name.trim(), nameMr: nullIfBlank(nameMr), nameHi: nullIfBlank(nameHi), code: nullIfBlank(code), isActive };
  const save = useMasterSave(
    () => (l ? api.put<Locality>(`/admin/masters/localities/${l.id}`, body) : api.post<Locality>('/admin/masters/localities', body)),
    l ? `Saved ${body.name}` : `Added ${body.name}`,
    onClose,
    setErrors,
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (body.name.length < 2) local.name = `Enter the ${type === 'WARD' ? 'ward' : 'village'} name`;
    if (!constituencyId) local.constituencyId = 'Choose the constituency';
    if (body.code && body.code.length > 20) local.code = 'Keep the code under 20 characters';
    setErrors(local);
    if (!Object.keys(local).length) save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-ink">Type</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['VILLAGE', 'WARD'] as const).map((t) => (
            <label
              key={t}
              className={
                'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 transition-colors ' +
                (type === t ? 'border-accent bg-accent-soft' : 'border-line hover:bg-raised')
              }
            >
              <input type="radio" name="locality-type" className="size-4 accent-accent" checked={type === t} onChange={() => setType(t)} />
              <span className="flex flex-col">
                <span className="text-base text-ink">{TYPE_LABEL[t]}</span>
                <span className="text-xs text-ink-3">{t === 'VILLAGE' ? 'Gram panchayat area' : 'Municipal ward'}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <NamesFields
          name={name}
          mr={nameMr}
          hi={nameHi}
          onName={setName}
          onMr={setMr}
          onHi={setHi}
          errors={errors}
          nameLabel={type === 'WARD' ? 'Ward name in English' : 'Village name in English'}
        />
        <Field label="Code" optional error={errors.code} hint={type === 'WARD' ? 'For example W07' : 'For example V09'}>
          {(id, d) => <Input id={id} aria-describedby={d} className="font-mono text-sm uppercase" invalid={!!errors.code} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />}
        </Field>
        {constituencies.length > 1 ? (
          <Field label="Constituency" error={errors.constituencyId}>
            {(id, d) => (
              <Select id={id} aria-describedby={d} value={constituencyId} onChange={(e) => setConstituency(e.target.value)}>
                {constituencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          constituencies[0] && (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">Constituency</span>
              <span className="flex h-9 items-center text-base text-ink-2">
                {constituencies[0].name} <span className="ml-2 font-mono text-xs text-ink-3">{constituencies[0].code}</span>
              </span>
            </div>
          )
        )}
      </div>
      <Switch
        checked={isActive}
        onChange={setActive}
        label="Show in the app"
        description={isActive ? 'Citizens can choose it when registering or filing a complaint.' : 'Hidden from citizens. Existing records keep it.'}
      />
      {errors.constituencyId && constituencies.length <= 1 && <FieldError>{errors.constituencyId}</FieldError>}
      <FormFooter onClose={onClose} busy={save.isPending} label={l ? 'Save changes' : 'Add'} error={errors._} />
    </form>
  );
}
