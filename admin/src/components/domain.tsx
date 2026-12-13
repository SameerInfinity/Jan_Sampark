import { useEffect, useState, type ReactNode } from 'react';
import { Download, FileText, Search, X } from 'lucide-react';
import { api, absoluteUrl, errorMessage, type Query } from '@/lib/api';
import { fmtBytes, fmtDateTime, fmtRelative } from '@/lib/format';
import type { FileView, Locality, Meta } from '@/lib/types';
import { TONE, type Tone } from '@/lib/status';
import { Button, Tag, cx, useToast } from '@/components/ui';

// ── Option lists from /admin/masters/meta ───────────────────────────────────

/** "Pimpalgaon · पिंपळगाव" — English name with the Marathi (or Hindi) name beside it. */
export const localityLabel = (l: Pick<Locality, 'name' | 'nameMr' | 'nameHi'>) => {
  const local = l.nameMr ?? l.nameHi;
  return local ? `${l.name} · ${local}` : l.name;
};

export function LocalityOptions({ meta, activeOnly = false }: { meta?: Meta; activeOnly?: boolean }) {
  const list = (meta?.localities ?? []).filter((l) => !activeOnly || l.isActive);
  const villages = list.filter((l) => l.type === 'VILLAGE');
  const wards = list.filter((l) => l.type === 'WARD');
  return (
    <>
      {villages.length > 0 && (
        <optgroup label="Villages">
          {villages.map((l) => (
            <option key={l.id} value={l.id}>
              {localityLabel(l)}
            </option>
          ))}
        </optgroup>
      )}
      {wards.length > 0 && (
        <optgroup label="Wards">
          {wards.map((l) => (
            <option key={l.id} value={l.id}>
              {localityLabel(l)}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
}

export function CategoryOptions({ meta, activeOnly = false }: { meta?: Meta; activeOnly?: boolean }) {
  return (
    <>
      {(meta?.categories ?? [])
        .filter((c) => !activeOnly || c.isActive)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </>
  );
}

export function DepartmentOptions({ meta, activeOnly = false }: { meta?: Meta; activeOnly?: boolean }) {
  return (
    <>
      {(meta?.departments ?? [])
        .filter((d) => !activeOnly || d.isActive)
        .map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
    </>
  );
}

// ── Filters ─────────────────────────────────────────────────────────────────

/** Search box that reports its value after the person stops typing. */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
  className,
  label = 'Search',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  label?: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => onChange(text.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <div className={cx('relative min-w-[220px]', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        type="search"
        aria-label={label}
        className="control pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setText('');
            onChange('');
          }}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-ink-3 hover:text-ink"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/** A row of filters above a table. */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('flex flex-wrap items-center gap-2 border-b border-line px-4 py-3', className)}>{children}</div>;
}

/** Compact select used inside filter bars. */
export function FilterSelect({
  label,
  value,
  onChange,
  children,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cx('control h-9 w-auto max-w-[220px] text-ink-2', value && 'text-ink', className)}>
      {children}
    </select>
  );
}

export function ClearFilters({ active, onClear }: { active: number; onClear: () => void }) {
  if (!active) return null;
  return (
    <button type="button" onClick={onClear} className="h-9 px-2 text-sm text-ink-3 transition-colors hover:text-ink">
      Clear filters
    </button>
  );
}

// ── Exports ─────────────────────────────────────────────────────────────────

/** Downloads a protected export (Bearer header) and saves it under the server's filename. */
export function ExportButton({
  path,
  query,
  children,
  icon,
  variant = 'secondary',
  size = 'md',
}: {
  path: string;
  query?: Query;
  children: ReactNode;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      icon={icon ?? <Download />}
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const name = await api.download(path, query);
          toast.success(`Downloaded ${name}`);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
    </Button>
  );
}

// ── Files ───────────────────────────────────────────────────────────────────

/** Opens a protected file with a fresh signed link (links expire after 10 minutes). */
export async function openFile(fileId: string, download = false) {
  const f = await api.get<FileView>(`/files/${fileId}`);
  const href = absoluteUrl(f.url) + (download ? '&download=1' : '');
  window.open(href, '_blank', 'noopener');
}

export function FileRow({ file, tag, className }: { file: FileView; tag?: ReactNode; className?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className={cx('flex items-center gap-3 rounded-md border border-line px-3 py-2', className)}>
      <FileText className="shrink-0 text-ink-3" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base text-ink">{file.originalName}</span>
        <span className="text-xs text-ink-3">
          {fmtBytes(file.sizeBytes)} · {fmtDateTime(file.createdAt)}
        </span>
      </div>
      {tag}
      <Button
        size="sm"
        variant="ghost"
        loading={busy}
        icon={<Download />}
        onClick={async () => {
          setBusy(true);
          try {
            await openFile(file.id, true);
          } catch (err) {
            toast.error(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        Download
      </Button>
    </div>
  );
}

// ── Timeline ────────────────────────────────────────────────────────────────

export interface TimelineEntry {
  id: string;
  tone?: Tone;
  title: ReactNode;
  body?: ReactNode;
  actor?: string | null;
  at: string;
  internal?: boolean;
}

/** History of a record, oldest first, like the movement column of a docket file. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol className="relative flex flex-col">
      {entries.map((e, i) => (
        <li key={e.id} className="relative flex gap-4 pb-5 last:pb-0">
          {i < entries.length - 1 && <span aria-hidden className="absolute top-4 bottom-0 left-[3.5px] w-px bg-line" />}
          <span
            aria-hidden
            className={cx('relative mt-1.5 size-2 shrink-0 rounded-full', !e.tone && 'border border-line-2 bg-card')}
            style={e.tone ? { background: TONE[e.tone] } : undefined}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-base text-ink">{e.title}</span>
              {e.internal && <Tag>Internal</Tag>}
            </div>
            {e.body && <div className="text-base whitespace-pre-line text-ink-2">{e.body}</div>}
            <p className="text-xs text-ink-3" title={fmtDateTime(e.at)}>
              {e.actor ? `${e.actor} · ` : ''}
              {fmtDateTime(e.at)} <span className="text-ink-4">· {fmtRelative(e.at)}</span>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Section of a detail page: a small heading and its content, no card chrome. */
export function DetailSection({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('flex flex-col gap-3', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-md font-medium text-ink">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
