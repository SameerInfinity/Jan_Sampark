import { Dot } from '@/components/ui';

/** Active or disabled account, as a dot and a word. */
export function AccountStatus({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink-2">
      <Dot tone={active ? 'done' : 'rejected'} />
      {active ? 'Active' : 'Disabled'}
    </span>
  );
}
