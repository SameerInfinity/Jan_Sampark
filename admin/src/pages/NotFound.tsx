import { Lock, FileQuestion } from 'lucide-react';
import { usePage } from '@/lib/page';
import { Card, EmptyState, LinkButton } from '@/components/ui';

const EXAMPLES: Record<string, string> = {
  complaint: 'GRV-2026-000421',
  application: 'APP-2026-00012',
  appointment: 'APT-2026-00015',
};

export function NotFound({ what = 'page' }: { what?: string }) {
  const example = EXAMPLES[what];
  usePage({ label: 'Not found' });
  return (
    <Card className="mt-2">
      <EmptyState
        icon={<FileQuestion size={18} />}
        title={`This ${what} does not exist`}
        action={
          <LinkButton to="/" size="sm">
            Back to overview
          </LinkButton>
        }
      >
        The link may be mistyped, or the entry may have been removed.
        {example && (
          <>
            {' '}
            Numbers for this register look like <span className="font-mono text-ink-2">{example}</span>.
          </>
        )}
      </EmptyState>
    </Card>
  );
}

export function Forbidden() {
  usePage({ label: 'No access' });
  return (
    <Card className="mt-2">
      <EmptyState
        icon={<Lock size={18} />}
        title="Your account cannot open this section"
        action={
          <LinkButton to="/" size="sm">
            Back to overview
          </LinkButton>
        }
      >
        Access is set by the MLA office for each staff account. Ask the super administrator if your work needs it.
      </EmptyState>
    </Card>
  );
}
