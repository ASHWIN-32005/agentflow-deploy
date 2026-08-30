import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  LayoutDashboard,
  Workflow,
  ListChecks,
  Plug,
  Settings,
  Bell,
  LogOut,
  Bot,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import NotificationsDrawer from '@/components/NotificationsDrawer';
import api from '@/services/api';
import { getSocket, subscribeToUser } from '@/services/socket';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'Workflows', icon: Workflow },
  { href: '/executions', label: 'Executions', icon: ListChecks },
  { href: '/integrations', label: 'Integrations', icon: Plug },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({ title, subtitle, actions, children }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!user?.id) return undefined;

    let mounted = true;
    api
      .get('/notifications')
      .then(({ data }) => {
        if (mounted) setNotifications(data?.data?.notifications || []);
      })
      .catch(() => {});

    subscribeToUser(user.id);
    const socket = getSocket();
    function handleNew(notification) {
      setNotifications((prev) => [notification, ...prev]);
    }
    socket.on('notification:new', handleNew);

    return () => {
      mounted = false;
      socket.off('notification:new', handleNew);
    };
  }, [user?.id]);

  async function handleMarkRead(id) {
    setNotifications((prev) => prev.map((n) => ((n.id || n._id) === id ? { ...n, isRead: true } : n)));
    try {
      await api.post(`/notifications/${id}/read`);
    } catch {
      // non-critical — UI already reflects read state optimistically
    }
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  function handleLogout() {
    logout();
    router.replace('/login');
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-surface text-slate-900 dark:bg-surface-dark dark:text-slate-100">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-surface-darkCard">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">
            <Bot size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">Agentflow_AI</p>
            <p className="text-[11px] text-slate-400 leading-tight">Operations Console</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = router.pathname === href || router.pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center gap-2 rounded-lg px-2 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
              {(user?.name || '?').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{user?.name || 'Loading…'}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.role || ''}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Log out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-surface-darkCard">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            {actions}
            <button
              onClick={() => setDrawerOpen(true)}
              className="relative rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              title="Notifications"
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-semibold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-6 py-6">{children}</main>
      </div>

      <NotificationsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        notifications={notifications}
        onMarkRead={handleMarkRead}
      />
    </div>
  );
}
