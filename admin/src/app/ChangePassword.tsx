import { useState, type FormEvent } from 'react';
import { api, isApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFieldErrors } from '@/lib/hooks';
import { Button, Dialog, Field, FieldError, Input } from '@/components/ui';

export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Change password" description="You will be signed out everywhere, including here." size="sm" bare>
      {open && <ChangePasswordForm onClose={onClose} />}
    </Dialog>
  );
}

function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const { logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { errors, setErrors, clear } = useFieldErrors();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!current) local.currentPassword = 'Enter your current password';
    if (next.length < 10) local.newPassword = 'Use at least 10 characters';
    else if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) local.newPassword = 'Use letters and numbers';
    if (confirm !== next) local.confirm = 'The two passwords do not match';
    setErrors(local);
    if (Object.keys(local).length) return;

    setBusy(true);
    setFormError(null);
    try {
      await api.post('/auth/change-password', { currentPassword: current, newPassword: next });
      onClose();
      await logout('Password changed. Sign in with your new password.');
    } catch (err) {
      if (isApiError(err) && err.code === 'INVALID_PASSWORD') setErrors({ currentPassword: err.message });
      else if (isApiError(err) && Object.keys(err.fields).length) setErrors(err.fields);
      else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-6 pt-5 pb-5">
      <Field label="Current password" error={errors.currentPassword}>
        {(id, d) => (
          <Input
            id={id}
            aria-describedby={d}
            type="password"
            autoComplete="current-password"
            autoFocus
            invalid={!!errors.currentPassword}
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              clear('currentPassword');
            }}
          />
        )}
      </Field>
      <Field label="New password" hint="At least 10 characters, with letters and numbers" error={errors.newPassword}>
        {(id, d) => (
          <Input
            id={id}
            aria-describedby={d}
            type="password"
            autoComplete="new-password"
            invalid={!!errors.newPassword}
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              clear('newPassword');
            }}
          />
        )}
      </Field>
      <Field label="Repeat new password" error={errors.confirm}>
        {(id, d) => (
          <Input
            id={id}
            aria-describedby={d}
            type="password"
            autoComplete="new-password"
            invalid={!!errors.confirm}
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              clear('confirm');
            }}
          />
        )}
      </Field>
      {formError && <FieldError>{formError}</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          Change password
        </Button>
      </div>
    </form>
  );
}
