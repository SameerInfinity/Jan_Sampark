import type { PermissionGroup, StaffPreset } from '@/lib/types';
import { Checkbox, FieldError, cx } from '@/components/ui';

/** Grouped permission checkboxes with preset starting points. */
export function PermissionPicker({
  value,
  onChange,
  groups,
  presets,
  readOnly,
  error,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  groups: PermissionGroup[];
  presets: StaffPreset[];
  readOnly?: boolean;
  error?: string;
}) {
  const total = groups.reduce((n, g) => n + g.permissions.length, 0);
  const selected = new Set(value);
  const same = (list: string[]) => list.length === value.length && list.every((p) => selected.has(p));
  const toggle = (key: string, on: boolean) => onChange(on ? [...value, key] : value.filter((p) => p !== key));
  const setGroup = (g: PermissionGroup, on: boolean) => {
    const keys = g.permissions.map((p) => p.key);
    onChange(on ? [...new Set([...value, ...keys])] : value.filter((p) => !keys.includes(p)));
  };

  return (
    <div className="flex flex-col gap-3" role="group" aria-labelledby="perm-heading">
      <div className="flex items-baseline justify-between gap-3">
        <span id="perm-heading" className="text-sm font-medium text-ink">
          Access
        </span>
        <span className="text-sm text-ink-3 tabular-nums">
          {readOnly ? 'Every permission' : `${value.length} of ${total} selected`}
        </span>
      </div>

      {readOnly ? (
        <p className="text-sm text-ink-3">The MLA account holds every permission, including staff management. This cannot be changed.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm text-ink-3">Start from</span>
          {presets.map((p) => {
            const active = same(p.permissions);
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChange([...p.permissions])}
                className={cx(
                  'h-7 rounded-md border px-2.5 text-sm transition-colors',
                  active ? 'border-accent-line bg-accent-soft text-accent' : 'border-line bg-card text-ink-2 hover:border-line-2 hover:text-ink',
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="divide-y divide-line rounded-lg border border-line">
        {groups.map((g) => {
          const keys = g.permissions.map((p) => p.key);
          const on = keys.filter((k) => selected.has(k)).length;
          return (
            <div key={g.group} className="flex flex-col gap-3 px-4 py-3.5" role="group" aria-label={g.group}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink-2">{g.group}</span>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setGroup(g, on < keys.length)}
                    className="text-xs text-ink-3 transition-colors hover:text-ink"
                  >
                    {on < keys.length ? 'Select all' : 'Clear'}
                  </button>
                )}
              </div>
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {g.permissions.map((p) => (
                  <Checkbox
                    key={p.key}
                    checked={readOnly || selected.has(p.key)}
                    disabled={readOnly}
                    onChange={(checked) => toggle(p.key, checked)}
                    label={p.label}
                    description={p.description}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {!readOnly && value.length === 0 && <p className="text-sm text-warning-ink">With no permissions, this person sees only the overview page.</p>}
      {!readOnly && value.length > 0 && !selected.has('complaints.view') && selected.has('complaints.update') && (
        <p className="text-sm text-ink-3">Without “View all complaints”, they see only complaints assigned to them.</p>
      )}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
