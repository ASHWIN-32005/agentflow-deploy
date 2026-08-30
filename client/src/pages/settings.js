import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Moon, Sun, ShieldCheck } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuthStore } from '@/store/authStore';
import api from '@/services/api';

const KEY_LABELS = {
  jwtSecretSet: 'JWT secret configured (not using dev default)',
  credentialEncryptionKeySet: 'Credential encryption key configured (not using dev default)',
  openrouterConfigured: 'OpenRouter API key (workflow generation, primary)',
  geminiConfigured: 'Gemini API key (workflow generation, fallback)',
  gmailConfigured: 'Gmail OAuth client configured',
  slackConfigured: 'Slack OAuth client configured',
  discordConfigured: 'Discord bot token configured',
  googleSheetsConfigured: 'Google Sheets OAuth client configured',
};

function KeyRow({ label, ok }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 py-2.5 last:border-0">
      <span className="text-xs text-slate-600">{label}</span>
      {ok ? (
        <span className="flex items-center gap-1 text-xs font-medium text-emerald-600">
          <CheckCircle2 size={13} /> Set
        </span>
      ) : (
        <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
          <XCircle size={13} /> Not set
        </span>
      )}
    </div>
  );
}

export default function Settings() {
  const user = useAuthStore((s) => s.user);
  const [health, setHealth] = useState(null);
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    api.get('/health').then(({ data }) => setHealth(data.data)).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('agentflow-theme') : null;
    if (saved) applyTheme(saved);
  }, []);

  function applyTheme(next) {
    setTheme(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('agentflow-theme', next);
    }
  }

  return (
    <ProtectedRoute>
      <AppShell title="Settings" subtitle="Profile, role, and system health">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">Profile</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Name</span>
                <span className="font-medium text-slate-700">{user?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Email</span>
                <span className="font-medium text-slate-700">{user?.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Role</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium capitalize text-brand-700">
                  <ShieldCheck size={12} /> {user?.role}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Last login</span>
                <span className="font-medium text-slate-700">
                  {user?.lastLogin ? new Date(user.lastLogin).toLocaleString() : '—'}
                </span>
              </div>
            </div>

            <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-700">Theme</h2>
            <div className="flex gap-2">
              <button
                onClick={() => applyTheme('light')}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  theme === 'light' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-500'
                }`}
              >
                <Sun size={13} /> Light
              </button>
              <button
                onClick={() => applyTheme('dark')}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  theme === 'dark' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-500'
                }`}
              >
                <Moon size={13} /> Dark
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">System &amp; key health</h2>
            {!health ? (
              <p className="text-xs text-slate-400">Checking backend health…</p>
            ) : (
              <>
                <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-400">Database</p>
                    <p className="font-medium capitalize text-slate-700">{health.dbMode}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-400">Execution queue</p>
                    <p className="font-medium capitalize text-slate-700">{health.queueMode}</p>
                  </div>
                </div>
                <div>
                  {Object.entries(KEY_LABELS).map(([key, label]) => (
                    <KeyRow key={key} label={label} ok={Boolean(health.keys?.[key])} />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
