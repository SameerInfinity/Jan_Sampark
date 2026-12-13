import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Bell } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtRelative } from '@/lib/format';
import type { NotificationItem, Paged } from '@/lib/types';
import { IconButton, Popover, Skeleton, cx } from '@/components/ui';

function linkFor(n: NotificationItem): string | null {
  const d = n.data ?? {};
  if (d.complaintId) return `/grievances/${d.complaintId}`;
  if (d.applicationId) return `/applications/${d.applicationId}`;
  if (d.appointmentId) return `/appointments/${d.appointmentId}`;
  if (d.eventId) return `/events/${d.eventId}`;
  if (d.announcementId) return `/announcements/${d.announcementId}`;
  return null;
}

function NotificationList({ close }: { close: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const list = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: () => api.get<Paged<NotificationItem> & { unreadCount: number }>('/notifications', { pageSize: 12 }),
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] });
  };
  const readAll = useMutation({ mutationFn: () => api.post('/notifications/read-all'), onSuccess: refresh });
  const readOne = useMutation({ mutationFn: (id: string) => api.post(`/notifications/${id}/read`), onSuccess: refresh });

  const open = (n: NotificationItem) => {
    if (!n.readAt) readOne.mutate(n.id);
    const to = linkFor(n);
    if (to) {
      close();
      navigate(to);
    }
  };

  const unread = list.data?.unreadCount ?? 0;

  return (
    <div className="w-[380px]">
      <div className="flex items-center justify-between px-2.5 pt-1.5 pb-2">
        <p className="text-base font-medium text-ink">
          Notifications {unread > 0 && <span className="ml-1 font-mono text-xs font-normal text-ink-3">{unread} unread</span>}
        </p>
        {unread > 0 && (
          <button type="button" onClick={() => readAll.mutate()} className="text-sm text-accent transition-colors hover:text-accent-hover">
            Mark all as read
          </button>
        )}
      </div>
      <div className="max-h-[420px] overflow-y-auto border-t border-line">
        {list.isLoading && (
          <div className="flex flex-col gap-3 p-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        )}
        {list.isError && <p className="p-4 text-sm text-ink-3">Notifications could not be loaded.</p>}
        {list.data && list.data.items.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-ink-3">Nothing new. Assignments and updates for you will appear here.</p>
        )}
        {list.data?.items.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => open(n)}
            className="flex w-full gap-3 border-b border-line px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-raised"
          >
            <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-accent')} aria-hidden />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cx('text-base', n.readAt ? 'text-ink-2' : 'font-medium text-ink')}>{n.title}</span>
              <span className="line-clamp-2 text-sm text-ink-3">{n.body}</span>
              <span className="text-xs text-ink-3">{fmtRelative(n.createdAt)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Notifications() {
  const count = useQuery({
    queryKey: ['notifications', 'count'],
    queryFn: () => api.get<{ unreadCount: number }>('/notifications/unread-count'),
    refetchInterval: 60_000,
  });
  const unread = count.data?.unreadCount ?? 0;
  return (
    <Popover
      trigger={(props) => (
        <IconButton label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} {...props} className="relative">
          <Bell size={18} />
          {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-accent ring-2 ring-page" aria-hidden />}
        </IconButton>
      )}
    >
      {(close) => <NotificationList close={close} />}
    </Popover>
  );
}
