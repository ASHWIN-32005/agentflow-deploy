import { X, CheckCircle2, XCircle, AlertTriangle, Info } from 'lucide-react';

const ICONS = {
  success: { icon: CheckCircle2, className: 'text-emerald-500' },
  failure: { icon: XCircle, className: 'text-rose-500' },
  escalation: { icon: AlertTriangle, className: 'text-amber-500' },
  info: { icon: Info, className: 'text-brand-500' },
};

export default function NotificationsDrawer({ open, onClose, notifications = [], onMarkRead }) {
  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/20 transition-opacity ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-96 max-w-[90vw] flex-col border-l border-slate-200 bg-white shadow-xl transition-transform ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold">Notifications</h2>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {notifications.length === 0 && (
            <p className="px-2 py-6 text-center text-sm text-slate-400">
              No notifications yet. Execution events will show up here.
            </p>
          )}
          <ul className="space-y-2">
            {notifications.map((n) => {
              const cfg = ICONS[n.type] || ICONS.info;
              const Icon = cfg.icon;
              const id = n.id || n._id;
              return (
                <li
                  key={id}
                  onClick={() => !n.isRead && onMarkRead?.(id)}
                  className={`flex cursor-pointer gap-3 rounded-lg border border-slate-100 p-3 ${
                    n.isRead ? 'bg-white' : 'bg-brand-50/40'
                  }`}
                >
                  <Icon size={18} className={`mt-0.5 shrink-0 ${cfg.className}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{n.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{n.message}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </>
  );
}
