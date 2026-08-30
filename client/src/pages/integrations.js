import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { Mail, Hash, MessageSquare, Table2, CheckCircle2, Link2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import api from '@/services/api';

const PROVIDERS = [
  { key: 'gmail', label: 'Gmail', icon: Mail, blurb: 'Send and read email as part of your automations.' },
  { key: 'slack', label: 'Slack', icon: Hash, blurb: 'Post messages to channels and subscribe to events.' },
  { key: 'discord', label: 'Discord', icon: MessageSquare, blurb: 'Post bot messages to a channel (requires a server-configured bot token).' },
  { key: 'google-sheets', label: 'Google Sheets', icon: Table2, blurb: 'Append rows and read ranges from a spreadsheet.' },
];

export default function Integrations() {
  const router = useRouter();
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(null);
  const [banner, setBanner] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/integrations');
      setIntegrations(data.data.integrations);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!router.isReady) return;
    const { connected, error } = router.query;
    if (connected) setBanner({ type: 'success', message: `${connected} connected successfully.` });
    if (error) setBanner({ type: 'error', message: String(error) });
    if (connected || error) {
      router.replace('/integrations', undefined, { shallow: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady]);

  async function handleConnect(provider) {
    setConnecting(provider);
    try {
      const { data } = await api.get(`/integrations/oauth/${provider}/start`);
      window.location.href = data.data.url;
    } catch (err) {
      setBanner({
        type: 'error',
        message: err?.response?.data?.message || `Could not start ${provider} OAuth. Is it configured on the server?`,
      });
      setConnecting(null);
    }
  }

  function findStatus(key) {
    return integrations.find((i) => i.provider === key);
  }

  return (
    <ProtectedRoute>
      <AppShell title="Integrations" subtitle="Gmail, Slack, Discord, Google Sheets">
        {banner && (
          <div
            className={`mb-4 rounded-lg px-4 py-2.5 text-sm ${
              banner.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {banner.message}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-400">Loading integrations…</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {PROVIDERS.map(({ key, label, icon: Icon, blurb }) => {
              const st = findStatus(key);
              const isConnected = st?.isConnected;
              return (
                <div key={key} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <Icon size={18} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{label}</p>
                        <p className="text-xs text-slate-400">{blurb}</p>
                      </div>
                    </div>
                    {isConnected ? (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 size={12} /> Connected
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">
                        Not connected
                      </span>
                    )}
                  </div>

                  {isConnected && st?.expiresAt && (
                    <p className="mt-3 text-[11px] text-slate-400">
                      Token expires: {new Date(st.expiresAt).toLocaleString()}
                    </p>
                  )}

                  <button
                    onClick={() => handleConnect(key)}
                    disabled={connecting === key}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Link2 size={13} />
                    {isConnected ? 'Reconnect' : 'Connect'} {label}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
