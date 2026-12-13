import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtNumber } from '@/lib/format';
import type { CategoryBreakdown } from '@/lib/types';

// Chart colours follow the theme tokens: resolved in the accent, pending in a neutral grey.
const ACCENT = '#2f4bb8';
const NEUTRAL = '#a3a3a3';
const GRID = '#e5e5e5';
const MUTED = '#737373';
const INK_2 = '#525252';

const shorten = (s: string) => (s.length > 22 ? `${s.slice(0, 21)}…` : s);

/** Resolved and pending complaints per category, as thin stacked bars. */
export function CategoryChart({ rows }: { rows: CategoryBreakdown[] }) {
  const data = rows.filter((r) => r.total > 0);
  if (data.length === 0) return <p className="py-6 text-sm text-ink-3">No complaints in this period.</p>;
  const height = data.length * 30 + 36;
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-center justify-between gap-3">
        <span className="text-sm text-ink-2">Resolved and pending by category</span>
        <span className="flex items-center gap-3 text-xs text-ink-3">
          <Key color={ACCENT} label="Resolved" />
          <Key color={NEUTRAL} label="Pending" />
        </span>
      </figcaption>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap={8}>
            <CartesianGrid horizontal={false} stroke={GRID} strokeWidth={1} />
            <XAxis
              type="number"
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: MUTED, fontFamily: 'IBM Plex Mono, monospace' }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              axisLine={false}
              tickLine={false}
              tickFormatter={shorten}
              tick={{ fontSize: 12, fill: INK_2, fontFamily: 'IBM Plex Sans, sans-serif' }}
            />
            <Tooltip
              cursor={{ fill: '#f4f4f5' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const row = active && payload?.[0] ? (payload[0].payload as CategoryBreakdown) : null;
                if (!row) return null;
                return (
                  <div className="flex min-w-[180px] flex-col gap-1.5 rounded-md border border-line bg-card px-3 py-2.5 text-sm shadow-pop">
                    <span className="font-medium text-ink">{row.name}</span>
                    <TipRow color={ACCENT} label="Resolved" value={row.resolved} />
                    <TipRow color={NEUTRAL} label="Pending" value={row.open} />
                    <span className="flex justify-between gap-4 border-t border-line pt-1.5 text-ink-3">
                      <span>Total</span>
                      <span className="text-ink tabular-nums">{fmtNumber(row.total)}</span>
                    </span>
                    {row.overdue > 0 && (
                      <span className="flex justify-between gap-4 text-negative-ink">
                        <span>Overdue</span>
                        <span className="tabular-nums">{fmtNumber(row.overdue)}</span>
                      </span>
                    )}
                  </div>
                );
              }}
            />
            <Bar dataKey="resolved" stackId="c" fill={ACCENT} maxBarSize={16} isAnimationActive={false} />
            <Bar dataKey="open" stackId="c" fill={NEUTRAL} maxBarSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="size-2 rounded-xs" style={{ background: color }} />
      {label}
    </span>
  );
}

function TipRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="flex items-center justify-between gap-4 text-ink-2">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-2 rounded-xs" style={{ background: color }} />
        {label}
      </span>
      <span className="text-ink tabular-nums">{fmtNumber(value)}</span>
    </span>
  );
}
