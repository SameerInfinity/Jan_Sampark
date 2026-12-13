import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Ellipsis, KeyRound, Pencil, UserPlus, UserRoundCheck, UserRoundX, UsersRound } from 'lucide-react';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors, useMeta, useUrlFilters } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { fmtDateTime, fmtNumber, fmtPhone, fmtRelative, fmtTime } from '@/lib/format';
import type { PermissionGroup, StaffList, StaffMember, StaffPreset } from '@/lib/types';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  Dot,
  EmptyState,
  ErrorState,
  Field,
  FieldError,
  Input,
  MenuItem,
  MenuSeparator,
  PageHeader,
  Popover,
  Select,
  Switch,
  TableSkeleton,
  Tabs,
  cx,
  useToast,
} from '@/components/ui';
import { DepartmentOptions, FilterBar, SearchInput } from '@/components/domain';
import { PermissionPicker } from './PermissionPicker';

type Secret = { name: string; email: string | null; password: string; kind: 'created' | 'reset' };
type Confirm = { kind: 'reset' | 'toggle'; s: StaffMember };

const DEFAULTS = { status: 'active', q: '' };

export default function Staff() {
  usePage({ label: 'People' }, { label: 'Staff' });
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const { values: f, set } = useUrlFilters(DEFAULTS);
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);

  const query = useQuery({ queryKey: ['staff'], queryFn: () => api.get<StaffList>('/admin/staff') });
  const items = useMemo(() => {
    const all = [...(query.data?.items ?? [])].sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'ADMIN' ? -1 : 1));
    return all;
  }, [query.data]);
  const counts = { active: items.filter((s) => s.isActive).length, disabled: items.filter((s) => !s.isActive).length };
  const needle = f.q.toLowerCase();
  const shown = items.filter(
    (s) =>
      (f.status === 'all' || (f.status === 'active') === s.isActive) &&
      (!needle || [s.name, s.email, s.designation, s.department?.name].some((v) => v?.toLowerCase().includes(needle))),
  );

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['staff'] });
    void qc.invalidateQueries({ queryKey: ['meta'] });
    void qc.invalidateQueries({ queryKey: ['assignees'] });
  };

  const runConfirm = async () => {
    if (!confirm) return;
    const { s, kind } = confirm;
    if (kind === 'reset') {
      const res = await api.post<{ temporaryPassword: string }>(`/admin/staff/${s.id}/reset-password`);
      refresh();
      setSecret({ name: s.name, email: s.email, password: res.temporaryPassword, kind: 'reset' });
    } else {
      await api.put<StaffMember>(`/admin/staff/${s.id}`, bodyFrom(s, { isActive: !s.isActive }));
      refresh();
      toast.success(s.isActive ? `${s.name} has been signed out and disabled` : `${s.name} can sign in again`);
    }
  };

  return (
    <>
      <PageHeader
        title="Staff"
        description="Office accounts and what each person is allowed to do. Only the MLA account can add staff or change their access."
        actions={
          <Button variant="primary" icon={<UserPlus />} onClick={() => setEditing('new')} disabled={!query.data}>
            Add staff member
          </Button>
        }
      />

      <Card>
        <Tabs
          value={f.status as 'active' | 'disabled' | 'all'}
          onChange={(status) => set({ status })}
          items={[
            { value: 'active' as const, label: 'Active', count: query.data ? counts.active : undefined },
            { value: 'disabled' as const, label: 'Disabled', count: query.data ? counts.disabled : undefined },
            { value: 'all' as const, label: 'All', count: query.data ? items.length : undefined },
          ]}
        />
        <FilterBar>
          <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Name, email or department" className="w-80" />
        </FilterBar>

        {query.isLoading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : shown.length === 0 ? (
          <EmptyState icon={<UsersRound size={18} />} title={f.q ? 'No one matches this search' : f.status === 'disabled' ? 'No disabled accounts' : 'No staff accounts yet'}>
            {f.q ? 'Try a name or an email address.' : f.status === 'disabled' ? 'Accounts you deactivate are listed here.' : 'Add the first member of the office team.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Designation</th>
                  <th>Access</th>
                  <th className="text-right">Open complaints</th>
                  <th>Last sign-in</th>
                  <th>Status</th>
                  <th className="w-12">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id} className="row-link" onClick={() => setEditing(s)}>
                    <td className="max-w-[280px] py-2">
                      <div className="flex flex-col">
                        <span className="truncate text-ink">
                          {s.name}
                          {s.id === user?.id && <span className="ml-1.5 text-sm text-ink-3">(you)</span>}
                        </span>
                        <span className="truncate text-sm text-ink-3">{s.email}</span>
                      </div>
                    </td>
                    <td className="max-w-[260px] py-2">
                      <div className="flex flex-col">
                        <span className="truncate text-ink-2">{s.designation ?? '—'}</span>
                        <span className="truncate text-sm text-ink-3">{s.department?.name ?? 'Office-wide'}</span>
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <AccessSummary s={s} groups={query.data?.permissionGroups ?? []} />
                    </td>
                    <td className={cx('text-right tabular-nums', s.openAssignments ? 'text-ink' : 'text-ink-4')}>{fmtNumber(s.openAssignments ?? 0)}</td>
                    <td className="text-sm whitespace-nowrap text-ink-3 tabular-nums" title={s.lastLoginAt ? fmtDateTime(s.lastLoginAt) : undefined}>
                      {s.lastLoginAt ? fmtRelative(s.lastLoginAt) : 'Never'}
                    </td>
                    <td>
                      <StaffStatus s={s} />
                    </td>
                    <td onClick={(e) => e.stopPropagation()} className="text-right">
                      <RowMenu
                        s={s}
                        self={s.id === user?.id}
                        onEdit={() => setEditing(s)}
                        onReset={() => setConfirm({ kind: 'reset', s })}
                        onToggle={() => setConfirm({ kind: 'toggle', s })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {query.data && (
        <p className="mt-3 text-xs text-ink-3">
          Disabling an account signs the person out everywhere. Complaints assigned to them stay with them until reassigned.
        </p>
      )}

      {query.data && (
        <StaffDialog
          editing={editing}
          list={query.data}
          onClose={() => setEditing(null)}
          onCreated={(s, password) => {
            refresh();
            setEditing(null);
            setSecret({ name: s.name, email: s.email, password, kind: 'created' });
          }}
          onSaved={() => {
            refresh();
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={
          confirm?.kind === 'reset'
            ? `Reset the password for ${confirm.s.name}?`
            : confirm?.s.isActive
              ? `Deactivate ${confirm.s.name}?`
              : `Reactivate ${confirm?.s.name ?? ''}?`
        }
        description={
          confirm?.kind === 'reset'
            ? 'Their current password stops working and they are signed out on every device. You will see a new temporary password once.'
            : confirm?.s.isActive
              ? 'They are signed out at once and cannot sign in until you reactivate the account.'
              : 'They can sign in again with their existing password.'
        }
        confirmLabel={confirm?.kind === 'reset' ? 'Reset password' : confirm?.s.isActive ? 'Deactivate' : 'Reactivate'}
        danger={confirm?.kind === 'toggle' && confirm.s.isActive}
        onConfirm={runConfirm}
      />

      <PasswordDialog secret={secret} onClose={() => setSecret(null)} />
    </>
  );
}

/** The full PUT body for a row, with changes applied. */
function bodyFrom(s: StaffMember, patch: Partial<{ isActive: boolean }>) {
  return {
    name: s.name,
    email: s.email,
    phone: s.phone ? `+${s.phone}` : null,
    designation: s.designation ?? '',
    departmentId: s.department?.id ?? null,
    permissions: s.permissions,
    isActive: s.isActive,
    ...patch,
  };
}

function StaffStatus({ s }: { s: StaffMember }) {
  const locked = s.lockedUntil && new Date(s.lockedUntil).getTime() > Date.now();
  if (!s.isActive)
    return (
      <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink-2">
        <Dot tone="rejected" /> Disabled
      </span>
    );
  if (locked)
    return (
      <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-warning-ink" title="Too many wrong passwords. Resetting the password unlocks it.">
        <Dot tone="review" /> Locked until {fmtTime(s.lockedUntil)}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink-2">
      <Dot tone="done" /> Active
    </span>
  );
}

function AccessSummary({ s, groups }: { s: StaffMember; groups: PermissionGroup[] }) {
  if (s.role === 'ADMIN') return <span className="text-sm text-ink-2">Full access</span>;
  if (s.permissions.length === 0) return <span className="text-sm text-ink-4">No permissions</span>;
  const granted = groups
    .map((g) => ({ group: g.group, items: g.permissions.filter((p) => s.permissions.includes(p.key)) }))
    .filter((g) => g.items.length > 0);
  return (
    <Popover
      align="start"
      className="w-72"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="rounded-xs text-sm whitespace-nowrap text-ink-2 underline decoration-line-2 decoration-dotted underline-offset-4 hover:text-ink"
        >
          {s.permissions.length} {s.permissions.length === 1 ? 'permission' : 'permissions'}
        </button>
      )}
    >
      {() => (
        <div className="flex flex-col gap-3 p-2">
          {granted.map((g) => (
            <div key={g.group} className="flex flex-col gap-1">
              <span className="text-xs text-ink-3">{g.group}</span>
              <ul className="flex flex-col gap-0.5">
                {g.items.map((p) => (
                  <li key={p.key} className="text-sm text-ink">
                    {p.label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Popover>
  );
}

function RowMenu({ s, self, onEdit, onReset, onToggle }: { s: StaffMember; self: boolean; onEdit: () => void; onReset: () => void; onToggle: () => void }) {
  return (
    <Popover
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Actions for ${s.name}`}
          className="inline-flex size-8 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-raised hover:text-ink"
        >
          <Ellipsis />
        </button>
      )}
    >
      {(close) => (
        <div role="menu">
          <MenuItem
            icon={<Pencil />}
            onClick={() => {
              close();
              onEdit();
            }}
          >
            Edit details and access
          </MenuItem>
          {s.role === 'STAFF' && (
            <MenuItem
              icon={<KeyRound />}
              onClick={() => {
                close();
                onReset();
              }}
            >
              Reset password
            </MenuItem>
          )}
          {s.role === 'STAFF' && !self && (
            <>
              <MenuSeparator />
              <MenuItem
                icon={s.isActive ? <UserRoundX /> : <UserRoundCheck />}
                danger={s.isActive}
                onClick={() => {
                  close();
                  onToggle();
                }}
              >
                {s.isActive ? 'Deactivate' : 'Reactivate'}
              </MenuItem>
            </>
          )}
        </div>
      )}
    </Popover>
  );
}

// ── Create and edit ─────────────────────────────────────────────────────────

function StaffDialog({
  editing,
  list,
  onClose,
  onCreated,
  onSaved,
}: {
  editing: StaffMember | 'new' | null;
  list: StaffList;
  onClose: () => void;
  onCreated: (s: StaffMember, password: string) => void;
  onSaved: () => void;
}) {
  const isNew = editing === 'new';
  return (
    <Dialog
      open={!!editing}
      onClose={onClose}
      title={isNew ? 'Add staff member' : `Edit ${editing?.name ?? ''}`}
      description={isNew ? 'A temporary password is created for them. You will see it once, after saving.' : 'Changes to access apply the next time they load a page.'}
      size="lg"
      bare
    >
      {editing && (
        <StaffForm
          key={isNew ? 'new' : editing.id}
          s={isNew ? null : editing}
          groups={list.permissionGroups}
          presets={list.presets}
          onClose={onClose}
          onCreated={onCreated}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

const validPhone = (v: string) => {
  let d = v.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d);
};

function StaffForm({
  s,
  groups,
  presets,
  onClose,
  onCreated,
  onSaved,
}: {
  s: StaffMember | null;
  groups: PermissionGroup[];
  presets: StaffPreset[];
  onClose: () => void;
  onCreated: (s: StaffMember, password: string) => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const meta = useMeta();
  const { user, reloadUser } = useAuth();
  const isAdminRow = s?.role === 'ADMIN';
  const isSelf = !!s && s.id === user?.id;
  const [name, setName] = useState(s?.name ?? '');
  const [email, setEmail] = useState(s?.email ?? '');
  const [phone, setPhone] = useState(s?.phone ? fmtPhone(s.phone) : '');
  const [designation, setDesignation] = useState(s?.designation ?? '');
  const [departmentId, setDepartmentId] = useState(s?.department?.id ?? '');
  const [permissions, setPermissions] = useState<string[]>(s?.permissions ?? []);
  const [isActive, setActive] = useState(s?.isActive ?? true);
  const { errors, setErrors, clear } = useFieldErrors();

  const body = () => ({
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim() || null,
    designation: designation.trim(),
    departmentId: departmentId || null,
    permissions,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!s) return { created: await api.post<{ staff: StaffMember; temporaryPassword: string }>('/admin/staff', body()) };
      return { updated: await api.put<StaffMember>(`/admin/staff/${s.id}`, { ...body(), isActive }) };
    },
    onSuccess: (res) => {
      if (res.created) {
        onCreated(res.created.staff, res.created.temporaryPassword);
        return;
      }
      toast.success(`Saved changes for ${name.trim()}`);
      if (isSelf) void reloadUser();
      onSaved();
    },
    onError: (err) => {
      if (!isApiError(err)) return setErrors({ _: errorMessage(err) });
      if (err.code === 'EMAIL_TAKEN') return setErrors({ email: err.message });
      if (err.code === 'PHONE_TAKEN') return setErrors({ phone: err.message });
      if (err.code === 'INVALID_DEPARTMENT') return setErrors({ departmentId: err.message });
      if (err.code === 'DUPLICATE') return setErrors({ email: err.message });
      if (Object.keys(err.fields).length) return setErrors(friendly(err.fields));
      setErrors({ _: err.message });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (name.trim().length < 2) local.name = 'Enter the full name';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) local.email = 'Enter a valid email address. They sign in with it.';
    if (phone.trim() && !validPhone(phone)) local.phone = 'Enter a 10-digit mobile number';
    if (designation.trim().length < 2) local.designation = 'Enter the designation, for example Grievance Officer';
    setErrors(local);
    if (Object.keys(local).length) return;
    save.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={errors.name}>
          {(id, d) => (
            <Input id={id} aria-describedby={d} invalid={!!errors.name} value={name} autoFocus={!s} onChange={(e) => (setName(e.target.value), clear('name'))} />
          )}
        </Field>
        <Field label="Email" error={errors.email} hint={!s ? 'Used to sign in to this dashboard' : undefined}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              type="email"
              autoComplete="off"
              invalid={!!errors.email}
              value={email}
              onChange={(e) => (setEmail(e.target.value), clear('email'))}
            />
          )}
        </Field>
        <Field label="Mobile number" optional error={errors.phone}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              inputMode="tel"
              placeholder="98765 43210"
              invalid={!!errors.phone}
              value={phone}
              onChange={(e) => (setPhone(e.target.value), clear('phone'))}
            />
          )}
        </Field>
        <Field label="Designation" error={errors.designation}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              placeholder="Grievance Officer"
              invalid={!!errors.designation}
              value={designation}
              onChange={(e) => (setDesignation(e.target.value), clear('designation'))}
            />
          )}
        </Field>
        <Field label="Department" error={errors.departmentId} hint="Field officers are listed under their department when complaints are assigned." className="sm:col-span-2">
          {(id, d) => (
            <Select id={id} aria-describedby={d} invalid={!!errors.departmentId} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">Office-wide, no department</option>
              <DepartmentOptions meta={meta.data} activeOnly />
            </Select>
          )}
        </Field>
      </div>

      <PermissionPicker
        value={permissions}
        onChange={setPermissions}
        groups={groups}
        presets={presets}
        readOnly={isAdminRow}
        error={errors.permissions}
      />

      {s && (
        <div className="rounded-lg border border-line px-4 py-3">
          <Switch
            checked={isActive}
            onChange={setActive}
            disabled={isAdminRow || isSelf}
            label="Account active"
            description={
              isAdminRow
                ? 'The MLA account cannot be disabled.'
                : isActive
                  ? 'They can sign in to the dashboard.'
                  : 'They are signed out and cannot sign in.'
            }
          />
        </div>
      )}

      {errors._ && <FieldError>{errors._}</FieldError>}
      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          {s ? 'Save changes' : 'Create account'}
        </Button>
      </div>
    </form>
  );
}

/** Replaces the validator's wording with plain messages for the fields people type. */
function friendly(fields: Record<string, string>) {
  const out: Record<string, string> = { ...fields };
  if (out.email) out.email = 'Enter a valid email address';
  if (out.name) out.name = 'Enter the full name, 2 to 120 characters';
  if (out.designation) out.designation = 'Enter the designation, 2 to 100 characters';
  return out;
}

// ── One-time password ───────────────────────────────────────────────────────

function PasswordDialog({ secret, onClose }: { secret: Secret | null; onClose: () => void }) {
  return (
    <Dialog
      open={!!secret}
      onClose={onClose}
      size="sm"
      title={secret?.kind === 'created' ? 'Account created' : 'Password reset'}
      description={secret?.kind === 'created' ? `${secret.name} can now sign in to the dashboard.` : `${secret?.name ?? ''} has been signed out on every device.`}
      bare
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      {secret && <PasswordSlip secret={secret} />}
    </Dialog>
  );
}

function PasswordSlip({ secret }: { secret: Secret }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret.password);
      setCopied(true);
      toast.success('Password copied');
    } catch {
      toast.error('Could not copy. Select the password and copy it by hand.');
    }
  };
  return (
    <div className="flex flex-col gap-4 px-6 pt-5">
      <div className="flex flex-col gap-2 rounded-lg border border-line bg-raised px-4 py-3.5">
        <span className="text-sm text-ink-3">Temporary password</span>
        <div className="flex items-center justify-between gap-3">
          <code className="font-mono text-xl tracking-wide text-ink select-all" data-testid="temp-password">
            {secret.password}
          </code>
          <Button size="sm" icon={<Copy />} onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        {secret.email && <span className="text-xs text-ink-3">Signs in as {secret.email}</span>}
      </div>
      <p className="text-sm text-ink-2">
        This password is shown only now and cannot be seen again. Give it to {secret.name} in person, not over chat. They should change it from the user
        menu after signing in.
      </p>
    </div>
  );
}
