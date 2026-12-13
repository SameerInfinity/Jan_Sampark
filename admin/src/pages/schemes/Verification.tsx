import { Stamp } from 'lucide-react';
import { fmtDate } from '@/lib/format';
import { cx } from '@/components/ui';
import type { SchemeRecord } from './util';

type V = Pick<SchemeRecord, 'status' | 'verifiedBy' | 'lastVerifiedAt'>;

/**
 * The verifier's stamp, set like the office stamp on a docket: ink blue when
 * the published text is the verified text, a dashed outline otherwise.
 */
export function VerificationStamp({ s, className }: { s: V; className?: string }) {
  const verifier = s.verifiedBy?.name ?? 'the office';
  if (s.status === 'PUBLISHED' && s.lastVerifiedAt) {
    return (
      <span
        className={cx(
          'inline-flex min-h-7 items-center gap-2 rounded-xs border border-accent-line bg-accent-soft/60 px-2.5 py-1 text-sm text-accent',
          className,
        )}
      >
        <Stamp size={14} aria-hidden className="shrink-0" />
        <span>
          Verified by <span className="font-medium">{verifier}</span> on <span className="tabular-nums">{fmtDate(s.lastVerifiedAt)}</span>
        </span>
      </span>
    );
  }
  return (
    <span
      className={cx(
        'inline-flex min-h-7 items-center gap-2 rounded-xs border border-dashed border-line-2 px-2.5 py-1 text-sm text-ink-3',
        className,
      )}
    >
      <Stamp size={14} aria-hidden className="shrink-0" />
      {s.lastVerifiedAt ? (
        <span>
          Last verified by {verifier} on <span className="tabular-nums">{fmtDate(s.lastVerifiedAt)}</span>
          {s.status !== 'ARCHIVED' && ' · changed since'}
        </span>
      ) : (
        <span>Not verified yet</span>
      )}
    </span>
  );
}

/** Two-line verification cell for the register. */
export function VerificationCell({ s }: { s: V }) {
  if (!s.lastVerifiedAt) return <span className="text-sm text-ink-4">Not verified</span>;
  const live = s.status === 'PUBLISHED';
  return (
    <span className="flex flex-col">
      <span className={cx('truncate text-sm', live ? 'text-ink-2' : 'text-ink-3')}>
        {live ? 'Verified by' : 'Last verified by'} {s.verifiedBy?.name ?? 'the office'}
      </span>
      <span className="text-xs text-ink-3 tabular-nums">{fmtDate(s.lastVerifiedAt)}</span>
    </span>
  );
}
