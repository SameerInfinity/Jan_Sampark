import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from './cx';

/**
 * A small popover anchored to a trigger. Closes on outside click, Escape and item click.
 * `trigger` receives the button props to spread.
 */
export function Popover({
  trigger,
  children,
  align = 'end',
  className,
}: {
  trigger: (props: { onClick: () => void; 'aria-expanded': boolean; 'aria-controls': string; 'aria-haspopup': 'menu' }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'start' | 'end';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-controls': id, 'aria-haspopup': 'menu' })}
      {open && (
        <div
          id={id}
          className={cx(
            'absolute top-full z-40 mt-1.5 min-w-[200px] animate-pop rounded-lg border border-line bg-card p-1 shadow-pop',
            align === 'end' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  danger,
  disabled,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-base transition-colors disabled:opacity-40',
        danger ? 'text-negative-ink hover:bg-negative-soft' : 'text-ink hover:bg-raised',
      )}
    >
      {icon && <span className={cx('flex w-4 shrink-0 justify-center', danger ? '' : 'text-ink-3')}>{icon}</span>}
      {children}
    </button>
  );
}

export const MenuSeparator = () => <div className="my-1 h-px bg-line" role="separator" />;
