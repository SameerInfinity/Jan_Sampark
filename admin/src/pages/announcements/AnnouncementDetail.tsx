import { useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Archive, Pencil, Send } from 'lucide-react';
import { api, absoluteUrl, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePage } from '@/lib/page';
import { P } from '@/lib/permissions';
import { ANNOUNCEMENT_TYPE, CONTENT_STATUS } from '@/lib/status';
import { fmtDate, fmtDateTime } from '@/lib/format';
import type { Announcement } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  ErrorState,
  Facts,
  LinkButton,
  PageHeader,
  Skeleton,
  StatusDot,
  Tag,
  useToast,
} from '@/components/ui';
import { NotFound } from '@/pages/NotFound';
import { AnnouncementPreview } from './Preview';
import { audienceLabel, audiencePhrase, audienceShort, isExpired, useAnnouncementCache } from './util';

export default function AnnouncementDetail() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['announcement', id],
    queryFn: () => api.get<Announcement>(`/admin/announcements/${encodeURIComponent(id)}`),
  });
  const a = query.data;
  usePage({ label: 'Public outreach' }, { label: 'Announcements', to: '/announcements' }, { label: a?.title ?? 'Announcement' });

  if (query.isError && isApiError(query.error) && (query.error.status === 404 || query.error.status === 400)) return <NotFound what="announcement" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!a) return <DetailSkeleton />;
  return <AnnouncementView a={a} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading announcement">
      <div className="mb-6 flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-7 w-[420px]" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-6">
          <Skeleton className="mb-4 h-48 w-full max-w-[560px]" />
          <div className="flex max-w-[560px] flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}

type Pending = null | 'publish' | 'submit' | 'archive';

function AnnouncementView({ a }: { a: Announcement }) {
  const { can } = useAuth();
  const toast = useToast();
  const cache = useAnnouncementCache();
  const [confirm, setConfirm] = useState<Pending>(null);
  const canPublish = can(P.ANNOUNCEMENTS_PUBLISH);
  const expired = a.status === 'PUBLISHED' && isExpired(a.expiresAt);
  const audience = audienceLabel(a.audience, a.locality);

  const act = useMutation({
    mutationFn: (step: Exclude<Pending, null>) => api.post<Announcement>(`/admin/announcements/${a.id}/${step}`),
    onSuccess: (data, step) => {
      cache(data);
      toast.success(
        step === 'publish' ? `Published to ${audienceShort(data.audience, data.locality)}` : step === 'submit' ? 'Sent for approval' : 'Announcement archived',
      );
    },
  });

  const editable = a.status !== 'ARCHIVED' && (a.status !== 'PUBLISHED' || canPublish);
  const canArchive = a.status !== 'ARCHIVED' && (a.status !== 'PUBLISHED' || canPublish);
  const publishable = canPublish && (a.status === 'DRAFT' || a.status === 'PENDING_APPROVAL');
  const submittable = !canPublish && a.status === 'DRAFT';

  return (
    <>
      <PageHeader
        meta={
          <>
            <StatusDot meta={CONTENT_STATUS[a.status]} />
            <span className="text-sm text-ink-3">{ANNOUNCEMENT_TYPE[a.type]}</span>
            {a.isPinned && <Tag tone="accent">Pinned</Tag>}
            {expired && <Tag>Expired {fmtDate(a.expiresAt)}</Tag>}
          </>
        }
        title={a.title}
        description={describe(a)}
        actions={
          <>
            {publishable && (
              <Button variant="primary" icon={<Send />} onClick={() => setConfirm('publish')}>
                Publish
              </Button>
            )}
            {submittable && (
              <Button variant="primary" icon={<Send />} onClick={() => setConfirm('submit')}>
                Submit for approval
              </Button>
            )}
            {editable && (
              <LinkButton to={`/announcements/${a.id}/edit`} icon={<Pencil />}>
                Edit
              </LinkButton>
            )}
            {canArchive && (
              <Button icon={<Archive />} onClick={() => setConfirm('archive')}>
                Archive
              </Button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          <CardHeader title="How it reads in the app" description={note(a, canPublish)} />
          <div className="bg-page px-6 py-6">
            <AnnouncementPreview
              className="max-w-[560px]"
              data={{
                type: a.type,
                title: a.title,
                body: a.body,
                translations: a.translations,
                imageUrl: a.imageUrl ? absoluteUrl(a.imageUrl) : null,
                isPinned: a.isPinned,
                audience,
                publishedAt: a.publishedAt,
              }}
            />
          </div>
        </Card>

        <Card className="xl:sticky xl:top-20">
          <CardHeader title="Details" />
          <div className="px-5 py-4">
            <Facts
              items={[
                { label: 'Type', value: ANNOUNCEMENT_TYPE[a.type] },
                {
                  label: 'Audience',
                  value: (
                    <span className="flex flex-col">
                      <span>{audience}</span>
                      <span className="text-sm text-ink-3">{a.audience === 'LOCALITY' ? 'People registered there' : capitalise(audiencePhrase(a.audience))}</span>
                    </span>
                  ),
                },
                { label: 'Push alert', value: !a.sendPush ? 'None' : a.publishedAt ? 'Sent to phones' : 'Goes out on publishing' },
                { label: 'Pinned', value: a.isPinned ? 'Yes, at the top of the feed' : 'No' },
                {
                  label: 'Shown until',
                  value: a.expiresAt ? <span className="tabular-nums">{fmtDate(a.expiresAt)}</span> : <span className="text-ink-3">No end date</span>,
                },
                {
                  label: 'Written by',
                  value: (
                    <span className="flex flex-col">
                      <span>{a.createdBy?.name ?? '—'}</span>
                      <span className="text-sm text-ink-3 tabular-nums">{fmtDateTime(a.createdAt)}</span>
                    </span>
                  ),
                },
                {
                  label: 'Published by',
                  hidden: !a.publishedAt,
                  value: (
                    <span className="flex flex-col">
                      <span>{a.approvedBy?.name ?? '—'}</span>
                      <span className="text-sm text-ink-3 tabular-nums">{fmtDateTime(a.publishedAt)}</span>
                    </span>
                  ),
                },
                { label: 'Last edited', value: <span className="tabular-nums">{fmtDateTime(a.updatedAt)}</span> },
              ]}
            />
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirm === 'publish'}
        onClose={() => setConfirm(null)}
        title="Publish this announcement?"
        description={`It goes live in the app for ${audiencePhrase(a.audience, a.locality?.name)}${
          a.sendPush ? ', and a push notification goes to their phones.' : '. No push notification is sent.'
        } This cannot be undone, only archived.`}
        confirmLabel="Publish"
        onConfirm={() => act.mutateAsync('publish')}
      />
      <ConfirmDialog
        open={confirm === 'submit'}
        onClose={() => setConfirm(null)}
        title="Submit for approval?"
        description="A colleague with publishing rights reviews it and publishes it. You can still edit it while it waits."
        confirmLabel="Submit for approval"
        onConfirm={() => act.mutateAsync('submit')}
      />
      <ConfirmDialog
        open={confirm === 'archive'}
        onClose={() => setConfirm(null)}
        title="Archive this announcement?"
        description={
          a.status === 'PUBLISHED'
            ? 'It is removed from the app feed at once. Archived announcements cannot be edited or published again.'
            : 'It is kept for the record. Archived announcements cannot be edited or published.'
        }
        confirmLabel="Archive"
        danger
        onConfirm={() => act.mutateAsync('archive')}
      />
    </>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function describe(a: Announcement) {
  if (a.status === 'PUBLISHED') return `Published ${fmtDateTime(a.publishedAt)}${a.approvedBy ? ` by ${a.approvedBy.name}` : ''}`;
  if (a.status === 'ARCHIVED') return `Archived. Last edited ${fmtDateTime(a.updatedAt)}`;
  return `Written by ${a.createdBy?.name ?? 'the office'} on ${fmtDate(a.createdAt)}`;
}

/** What happens next, in one line. */
function note(a: Announcement, canPublish: boolean) {
  switch (a.status) {
    case 'DRAFT':
      return canPublish ? 'Draft. Citizens see nothing until you publish it.' : 'Draft. Submit it when it is ready for a publisher to review.';
    case 'PENDING_APPROVAL':
      return canPublish ? 'Waiting for approval. Check the text, then publish it.' : 'Waiting for a publisher to approve it.';
    case 'PUBLISHED':
      return isExpired(a.expiresAt) ? 'Past its end date. The app no longer shows it.' : 'Live in the app feed.';
    case 'ARCHIVED':
      return 'Archived. The app no longer shows it.';
  }
}
