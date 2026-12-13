import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, IconButton } from './button';
import { Field, FieldError, Textarea } from './form';
import { cx } from './cx';
import { errorMessage } from '@/lib/api';

const widths = { sm: 'w-[min(420px,calc(100vw-32px))]', md: 'w-[min(540px,calc(100vw-32px))]', lg: 'w-[min(720px,calc(100vw-32px))]' };

/**
 * Modal built on the native <dialog> element (focus trap, Escape and top layer for free).
 * Children render only while open, so form state resets each time it opens.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
  onSubmit,
  bare,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  size?: keyof typeof widths;
  children?: ReactNode;
  footer?: ReactNode;
  /** When set, the body and footer are wrapped in a form. */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  /** Render children without the padded body wrapper. */
  bare?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const body = (
    <>
      <div className="flex items-start justify-between gap-4 px-6 pt-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium text-ink">{title}</h2>
          {description && <p className="text-sm text-ink-3">{description}</p>}
        </div>
        <IconButton label="Close" size="sm" onClick={onClose} className="-mr-2 -mt-0.5">
          <X size={18} />
        </IconButton>
      </div>
      {children && (bare ? children : <div className="flex flex-col gap-4 px-6 pt-5 pb-1">{children}</div>)}
      {footer && <div className="flex items-center justify-end gap-2 px-6 pt-5 pb-5">{footer}</div>}
    </>
  );

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        'm-auto max-h-[calc(100vh-64px)] overflow-y-auto rounded-xl border border-line bg-card p-0 text-ink shadow-pop',
        widths[size],
      )}
    >
      {open &&
        (onSubmit ? (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit(e);
            }}
          >
            {body}
          </form>
        ) : (
          body
        ))}
    </dialog>
  );
}

/** A yes/no question, optionally asking for a reason the API requires. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  danger,
  reason,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Ask for a reason. `min` characters are required when `required` is set. */
  reason?: { label: string; required?: boolean; min?: number; placeholder?: string; hint?: string };
  onConfirm: (reason: string) => Promise<unknown> | unknown;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} description={description} size="sm" bare>
      {open && <ConfirmBody onClose={onClose} confirmLabel={confirmLabel} danger={danger} reason={reason} onConfirm={onConfirm} />}
    </Dialog>
  );
}

function ConfirmBody({
  onClose,
  confirmLabel,
  danger,
  reason,
  onConfirm,
}: {
  onClose: () => void;
  confirmLabel: string;
  danger?: boolean;
  reason?: { label: string; required?: boolean; min?: number; placeholder?: string; hint?: string };
  onConfirm: (reason: string) => Promise<unknown> | unknown;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const min = reason?.required ? (reason.min ?? 1) : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (reason?.required && text.trim().length < min) {
      setError(min > 1 ? `Write at least ${min} characters` : 'This is required');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(text.trim());
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      {reason && (
        <div className="px-6 pt-5">
          <Field label={reason.label} optional={!reason.required} hint={reason.hint}>
            {(id, describedBy) => (
              <Textarea
                id={id}
                aria-describedby={describedBy}
                rows={3}
                autoFocus
                placeholder={reason.placeholder}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            )}
          </Field>
        </div>
      )}
      {error && (
        <div className="px-6 pt-3">
          <FieldError>{error}</FieldError>
        </div>
      )}
      <div className="flex items-center justify-end gap-2 px-6 pt-5 pb-5">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy} autoFocus={!reason}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}
