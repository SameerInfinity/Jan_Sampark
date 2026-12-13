import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, CircleAlert, RefreshCw } from 'lucide-react';
import { Button, IconButton } from './button';
import { cx } from './cx';
import { TONE, type StatusMeta, type Tone } from '@/lib/status';
import { errorMessage } from '@/lib/api';
import { fmtNumber, initials } from '@/lib/format';

// ── Surfaces ────────────────────────────────────────────────────────────────

export function Card({ className, children, as: As = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return <As className={cx('rounded-xl border border-line bg-card', className)}>{children}</As>;
}

export function CardHeader({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <header className={cx('flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-5 py-3', className)}>
      <div className="flex min-w-0 flex-col">
        <h2 className="text-md font-medium text-ink">{title}</h2>
        {description && <p className="text-sm text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Small line above the title, e.g. a docket number. */
  meta?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 max-w-3xl flex-col gap-1.5">
        {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{meta}</div>}
        <h1 className="text-2xl text-ink text-pretty">{title}</h1>
        {description && <p className="text-base text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ── The signature: docket numbers as register entries ──────────────────────

/**
 * Docket numbers (GRV-2026-000421, APP-2026-00012, APT-…, CERT-…, OPP-…) set like an
 * entry in the office's inward register: series and year quiet, serial in ink.
 * `stamp` draws it as the office stamp, in ink blue, for page headers.
 */
export function Docket({ value, stamp, className }: { value: string; stamp?: boolean; className?: string }) {
  const m = /^([A-Z]+)-(\d{4})-(\d+)$/.exec(value);
  if (stamp) {
    return (
      <span
        className={cx(
          'inline-flex h-6 items-center rounded-xs border border-accent-line bg-accent-soft/60 px-2 font-mono text-sm whitespace-nowrap text-accent tabular-nums',
          className,
        )}
      >
        {value}
      </span>
    );
  }
  return (
    <span className={cx('inline-flex items-baseline font-mono text-xs whitespace-nowrap tabular-nums', className)}>
      {m ? (
        <>
          <span className="text-ink-3">
            {m[1]}-{m[2]}-
          </span>
          <span className="font-medium text-ink">{m[3]}</span>
        </>
      ) : (
        <span className="text-ink-2">{value}</span>
      )}
    </span>
  );
}

// ── Status ──────────────────────────────────────────────────────────────────

export function Dot({ tone, className }: { tone: Tone; className?: string }) {
  return <span aria-hidden className={cx('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: TONE[tone] }} />;
}

export function StatusDot({ meta, className }: { meta: StatusMeta; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink-2', className)}>
      <Dot tone={meta.tone} />
      {meta.label}
    </span>
  );
}

/** Quiet text tag, e.g. "Internal", "Ward", "Pinned". */
export function Tag({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'warning' | 'negative'; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex h-5 items-center rounded-xs border px-1.5 text-xs whitespace-nowrap',
        tone === 'neutral' && 'border-line bg-card text-ink-2',
        tone === 'accent' && 'border-accent-line bg-accent-soft text-accent',
        tone === 'warning' && 'border-[#efd9a1] bg-warning-soft text-warning-ink',
        tone === 'negative' && 'border-[#f3c4c4] bg-negative-soft text-negative-ink',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-sunken font-medium text-ink-2',
        size === 'sm' ? 'size-6 text-[11px]' : 'size-8 text-xs',
      )}
    >
      {initials(name)}
    </span>
  );
}

// ── States ──────────────────────────────────────────────────────────────────

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx('skeleton block', className)} />;
}

export function TableSkeleton({ rows = 8, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="flex h-9 items-center gap-6 border-b border-line px-3">
        {Array.from({ length: cols }, (_, i) => (
          <Skeleton key={i} className="h-2.5 w-16" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex h-12 items-center gap-6 border-b border-line px-3 last:border-b-0">
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cx('h-3', c === 1 ? 'w-56 flex-1' : 'w-20')} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      {icon && <span className="flex size-9 items-center justify-center rounded-lg bg-raised text-ink-3">{icon}</span>}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-md font-medium text-ink">{title}</p>
        {children && <p className="text-sm text-ink-3">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cx('flex flex-col items-center justify-center gap-3 px-6 py-14 text-center', className)}>
      <span className="flex size-9 items-center justify-center rounded-lg bg-negative-soft text-negative">
        <CircleAlert size={18} />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-md font-medium text-ink">This could not be loaded</p>
        <p className="text-sm text-ink-3">{errorMessage(error)}</p>
      </div>
      {onRetry && (
        <Button size="sm" icon={<RefreshCw />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

// ── Lists ───────────────────────────────────────────────────────────────────

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  busy,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  busy?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-2.5">
      <p className="text-sm text-ink-3 tabular-nums">
        {total === 0 ? 'No entries' : `${fmtNumber(from)}–${fmtNumber(to)} of ${fmtNumber(total)}`}
      </p>
      <div className={cx('flex items-center gap-1', busy && 'opacity-60')}>
        <span className="mr-2 text-sm text-ink-3 tabular-nums">
          Page {fmtNumber(page)} of {fmtNumber(pages)}
        </span>
        <IconButton label="Previous page" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft />
        </IconButton>
        <IconButton label="Next page" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight />
        </IconButton>
      </div>
    </div>
  );
}

/** Status tabs with counts, as used above every register. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: { value: T; label: string; count?: number; tone?: Tone }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cx('flex items-end gap-5 overflow-x-auto border-b border-line px-4', className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cx(
              '-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 text-base whitespace-nowrap transition-colors',
              active ? 'border-accent text-ink' : 'border-transparent text-ink-3 hover:text-ink-2',
            )}
          >
            {item.tone && <Dot tone={item.tone} />}
            {item.label}
            {item.count !== undefined && <span className="font-mono text-xs text-ink-3 tabular-nums">{fmtNumber(item.count)}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Small segmented switch, e.g. 7 / 30 / 90 days. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-8 items-center rounded-md border border-line bg-raised p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'h-full rounded-[5px] px-3 text-sm transition-colors',
              active ? 'bg-card text-ink shadow-xs' : 'text-ink-3 hover:text-ink',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Two-column facts list for detail pages. */
export function Facts({ items, className }: { items: { label: string; value: ReactNode; hidden?: boolean }[]; className?: string }) {
  return (
    <dl className={cx('grid grid-cols-[minmax(110px,max-content)_1fr] gap-x-6 gap-y-3 text-base', className)}>
      {items
        .filter((i) => !i.hidden)
        .map((i) => (
          <div key={i.label} className="contents">
            <dt className="text-ink-3">{i.label}</dt>
            <dd className="min-w-0 text-ink break-words">{i.value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** A labelled figure: label, number, and what it compares to. Numbers only. */
export function Stat({ label, value, delta, hint }: { label: string; value: ReactNode; delta?: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-card px-5 py-4">
      <p className="text-sm text-ink-3">{label}</p>
      <p className="text-3xl leading-none font-medium text-ink">{value}</p>
      {(delta || hint) && <div className="text-sm text-ink-3">{delta ?? hint}</div>}
    </div>
  );
}

/**
 * "+12 vs previous 30 days" — direction coloured by whether up is good.
 * Pass upIsGood={null} when a rise is neither good nor bad (e.g. complaints received).
 */
export function Delta({ current, previous, period, upIsGood = true }: { current: number; previous: number; period: string; upIsGood?: boolean | null }) {
  const diff = current - previous;
  if (previous === 0 && current === 0) return <span className="text-ink-3">No change vs {period}</span>;
  const good = diff === 0 || upIsGood === null ? null : diff > 0 === upIsGood;
  const pct = previous > 0 ? Math.round((Math.abs(diff) / previous) * 100) : null;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  return (
    <span className="tabular-nums">
      <span className={cx(good === true && 'text-positive-ink', good === false && 'text-negative-ink', good === null && 'text-ink-2')}>
        {sign}
        {fmtNumber(Math.abs(diff))}
        {pct !== null && diff !== 0 ? ` (${pct}%)` : ''}
      </span>{' '}
      <span className="text-ink-3">vs {period}</span>
    </span>
  );
}
