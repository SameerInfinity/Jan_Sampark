import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMeta } from '@/lib/hooks';
import { useCrumbs } from '@/lib/page';
import { Avatar, MenuItem, MenuSeparator, Popover, Skeleton, cx } from '@/components/ui';
import { NAV, activeNavPath, type NavItem } from './nav';
import { Notifications } from './Notifications';
import { ChangePasswordDialog } from './ChangePassword';

export function BrandMark({ size = 20 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-[5px] bg-accent font-medium text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.62), lineHeight: 1 }}
    >
      <span style={{ marginTop: Math.round(size * 0.08) }}>ज</span>
    </span>
  );
}

function Sidebar() {
  const { user, can, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const meta = useMeta();
  const active = activeNavPath(pathname);
  const constituency = meta.data?.constituencies[0];

  const allowed = (item: NavItem) => (item.adminOnly ? isAdmin : !item.perms || can(...item.perms));
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter(allowed) })).filter((g) => g.items.length > 0);

  return (
    <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col border-r border-line bg-page">
      <Link to="/" className="flex h-14 shrink-0 items-center gap-2.5 px-5" aria-label="Jan Sampark overview">
        <BrandMark size={22} />
        <span className="flex min-w-0 flex-col">
          <span className="text-md leading-tight font-semibold text-ink">Jan Sampark</span>
          {constituency ? (
            <span className="truncate text-xs text-ink-3">
              {constituency.name} <span className="font-mono">{constituency.code}</span>
            </span>
          ) : (
            <Skeleton className="mt-1 h-2.5 w-24" />
          )}
        </span>
      </Link>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pt-2 pb-4">
        {groups.map((g, gi) => (
          <div key={g.label ?? gi} className={cx(gi > 0 && 'mt-5')}>
            {g.label && <p className="mb-1.5 px-2.5 text-xs text-ink-3">{g.label}</p>}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((item) => {
                const isActive = item.to === active;
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end
                      aria-current={isActive ? 'page' : undefined}
                      className={cx(
                        'flex h-8 items-center gap-2.5 rounded-md border px-2.5 text-base transition-colors',
                        isActive
                          ? 'border-line bg-card text-ink shadow-xs'
                          : 'border-transparent text-ink-2 hover:bg-raised hover:text-ink',
                      )}
                    >
                      <Icon className={cx('shrink-0', isActive ? 'text-accent' : 'text-ink-3')} />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line px-5 py-4">
        {user && (
          <div className="flex items-center gap-2.5">
            <Avatar name={user.name} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-base font-medium text-ink">{user.name}</span>
              <span className="truncate text-xs text-ink-3">{user.designation ?? (user.role === 'ADMIN' ? 'Super administrator' : 'Office staff')}</span>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-4">by NKSKILLEDGE</p>
      </div>
    </aside>
  );
}

function Breadcrumbs() {
  const crumbs = useCrumbs();
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-2 text-base">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-2">
              {i > 0 && <span className="text-ink-4" aria-hidden>/</span>}
              {c.to && !last ? (
                <Link to={c.to} className={cx('truncate text-ink-3 transition-colors hover:text-ink', c.mono && 'font-mono text-sm')}>
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className={cx('truncate', last ? 'font-medium text-ink' : 'text-ink-3', c.mono && 'font-mono text-sm')}>
                  {c.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [changing, setChanging] = useState(false);
  if (!user) return null;
  return (
    <>
      <Popover
        trigger={(props) => (
          <button
            type="button"
            {...props}
            className="flex h-9 items-center gap-2 rounded-md pr-2 pl-1 text-base text-ink-2 transition-colors hover:bg-raised hover:text-ink"
          >
            <Avatar name={user.name} size="sm" />
            <span className="hidden max-w-40 truncate xl:inline">{user.name}</span>
            <ChevronDown className="text-ink-3" />
          </button>
        )}
      >
        {(close) => (
          <div role="menu" className="w-60">
            <div className="px-2.5 pt-1.5 pb-2">
              <p className="truncate text-base font-medium text-ink">{user.name}</p>
              <p className="truncate text-sm text-ink-3">{user.email}</p>
            </div>
            <MenuSeparator />
            <MenuItem
              icon={<KeyRound />}
              onClick={() => {
                close();
                setChanging(true);
              }}
            >
              Change password
            </MenuItem>
            <MenuItem
              icon={<LogOut />}
              onClick={() => {
                close();
                void logout();
              }}
            >
              Sign out
            </MenuItem>
          </div>
        )}
      </Popover>
      <ChangePasswordDialog open={changing} onClose={() => setChanging(false)} />
    </>
  );
}

export function PageFallback() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-3.5 w-96" />
      </div>
      <div className="rounded-xl border border-line bg-card p-5">
        <div className="flex flex-col gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function Shell() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-page px-8">
          <Breadcrumbs />
          <div className="flex items-center gap-1">
            <Notifications />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-8 pt-6 pb-16">
          <Suspense fallback={<PageFallback />}>
            <div key={pathname} className="animate-rise">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
