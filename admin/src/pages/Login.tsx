import { useEffect, useState, type FormEvent } from 'react';
import { CircleAlert, Info, Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { isApiError, errorMessage } from '@/lib/api';
import { Button, Dot, Field, Input, cx } from '@/components/ui';
import { BrandMark } from '@/app/Shell';
import type { Tone } from '@/lib/status';

type Problem = { kind: 'error' | 'locked' | 'info'; message: string };

export default function Login() {
  const { login, notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(notice ? { kind: 'info', message: notice } : null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    document.title = 'Sign in · Jan Sampark';
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = 'Enter your office email address';
    if (!password) errs.password = 'Enter your password';
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setProblem(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (isApiError(err) && err.code === 'ACCOUNT_LOCKED') setProblem({ kind: 'locked', message: err.message });
      else if (isApiError(err) && err.code === 'ACCOUNT_DISABLED')
        setProblem({ kind: 'locked', message: 'This account has been disabled. Contact the MLA office administrator.' });
      else if (isApiError(err) && err.code === 'INVALID_CREDENTIALS')
        setProblem({ kind: 'error', message: 'Incorrect email or password. After 5 failed attempts the account is locked for 15 minutes.' });
      else setProblem({ kind: 'error', message: errorMessage(err) });
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-card lg:grid-cols-[minmax(440px,560px)_1fr]">
      <div className="flex flex-col px-8 py-8 sm:px-14">
        <div className="flex items-center gap-2.5">
          <BrandMark size={24} />
          <span className="text-lg font-semibold text-ink">Jan Sampark</span>
        </div>

        <div className="flex flex-1 flex-col justify-center py-12">
          <div className="w-full max-w-[380px]">
            <h1 className="text-3xl text-ink">Office dashboard</h1>
            <p className="mt-2 text-md text-ink-2">Connecting citizens. Empowering students. Strengthening public service.</p>

            <form onSubmit={submit} noValidate className="mt-8 flex flex-col gap-4">
              {problem && (
                <div
                  role={problem.kind === 'info' ? 'status' : 'alert'}
                  className={cx(
                    'flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-sm',
                    problem.kind === 'info' ? 'border-accent-line bg-accent-soft text-ink' : 'border-[#f3c4c4] bg-negative-soft text-negative-ink',
                  )}
                >
                  <span className="mt-0.5 shrink-0">
                    {problem.kind === 'info' ? <Info className="text-accent" /> : problem.kind === 'locked' ? <Lock /> : <CircleAlert />}
                  </span>
                  <span>{problem.message}</span>
                </div>
              )}
              <Field label="Email" error={fieldErrors.email}>
                {(id, d) => (
                  <Input
                    id={id}
                    aria-describedby={d}
                    type="email"
                    autoComplete="username"
                    autoFocus
                    placeholder="name@jansampark.in"
                    invalid={!!fieldErrors.email}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setFieldErrors((f) => ({ ...f, email: undefined }));
                    }}
                    className="h-10"
                  />
                )}
              </Field>
              <Field label="Password" error={fieldErrors.password}>
                {(id, d) => (
                  <Input
                    id={id}
                    aria-describedby={d}
                    type="password"
                    autoComplete="current-password"
                    invalid={!!fieldErrors.password}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFieldErrors((f) => ({ ...f, password: undefined }));
                    }}
                    className="h-10"
                  />
                )}
              </Field>
              <Button type="submit" variant="primary" loading={busy} className="mt-2 h-10 w-full">
                Sign in
              </Button>
              <p className="text-sm text-ink-3">Accounts are created by the MLA office. Citizens and students use the Jan Sampark app.</p>
            </form>
          </div>
        </div>

        <p className="text-xs text-ink-3">
          Platform developed by <span className="text-ink-2">NKSKILLEDGE Private Limited</span>
        </p>
      </div>

      <aside className="relative hidden items-center justify-center overflow-hidden border-l border-line bg-raised lg:flex" aria-hidden>
        <div className="flex flex-col items-center gap-6">
          <Acknowledgement />
          <p className="max-w-[340px] text-center text-sm text-ink-3">
            Every complaint is entered in the register with a docket number the citizen keeps and can track.
          </p>
        </div>
      </aside>
    </div>
  );
}

const STEPS: { label: string; tone: Tone; done: boolean }[] = [
  { label: 'Submitted', tone: 'new', done: true },
  { label: 'Under review', tone: 'review', done: true },
  { label: 'Assigned', tone: 'assigned', done: true },
  { label: 'In progress', tone: 'progress', done: false },
  { label: 'Resolved', tone: 'done', done: false },
];

/** The acknowledgement slip a citizen keeps, drawn as a paper object. */
function Acknowledgement() {
  return (
    <div className="relative w-[360px] -rotate-1 rounded-lg border border-line bg-card shadow-[0_1px_2px_rgba(0,0,0,0.05),0_12px_32px_rgba(0,0,0,0.07)]">
      <div className="px-6 pt-5 pb-4">
        <p className="text-xs text-ink-3">Office of the MLA · Sahyadri Nagar</p>
        <p className="mt-0.5 text-sm text-ink-2">Acknowledgement of complaint</p>
        <p className="mt-4 font-mono text-2xl text-ink tabular-nums">
          <span className="text-ink-3">GRV-2026-</span>000421
        </p>
      </div>
      <div className="mx-6 border-t border-dashed border-line-2" />
      <dl className="grid grid-cols-[96px_1fr] gap-x-4 gap-y-2 px-6 py-4 text-sm">
        <dt className="text-ink-3">Received</dt>
        <dd className="text-ink tabular-nums">13 Dec 2026, 10:42 am</dd>
        <dt className="text-ink-3">Village</dt>
        <dd className="text-ink">
          Pimpalgaon <span className="text-ink-3">पिंपळगाव</span>
        </dd>
        <dt className="text-ink-3">Category</dt>
        <dd className="text-ink">Water supply</dd>
        <dt className="text-ink-3">Due by</dt>
        <dd className="text-ink tabular-nums">16 Dec 2026</dd>
      </dl>
      <div className="mx-6 border-t border-dashed border-line-2" />
      <ol className="flex flex-col gap-2 px-6 py-4">
        {STEPS.map((s) => (
          <li key={s.label} className={cx('flex items-center gap-2.5 text-sm', s.done ? 'text-ink' : 'text-ink-4')}>
            {s.done ? <Dot tone={s.tone} /> : <span className="size-2 rounded-full border border-line-2" />}
            {s.label}
          </li>
        ))}
      </ol>

      <div className="absolute right-6 bottom-7 flex size-[104px] rotate-[-12deg] items-center justify-center rounded-full border-2 border-accent/80 text-accent/85">
        <div className="flex size-[88px] flex-col items-center justify-center rounded-full border border-accent/60">
          <span className="text-[11px] leading-none">Jan Sampark</span>
          <span className="mt-1.5 text-md leading-none font-medium">Received</span>
          <span className="mt-1.5 font-mono text-[10px] leading-none">13.12.2026</span>
        </div>
      </div>
    </div>
  );
}
