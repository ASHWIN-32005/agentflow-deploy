import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { RefreshCw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import api from '@/services/api';

const STATUS_STYLES = {
  PENDING: 'bg-slate-100 text-slate-600',
  RUNNING: 'bg-brand-100 text-brand-700',
  RETRYING: 'bg-amber-100 text-amber-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-rose-100 text-rose-700',
  PAUSED: 'bg-amber-100 text-amber-700',
  CANCELLED: 'bg-slate-100 text-slate-400',
};

const STATUS_OPTIONS = ['', 'PENDING', 'RUNNING', 'RETRYING', 'COMPLETED', 'FAILED', 'PAUSED', 'CANCELLED'];

export default function ExecutionsIndex() {
  const router = useRouter();
  const [executions, setExecutions] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/executions', { params: { status: status || undefined, page } });
      setExecutions(data.data.items);
      setPagination(data.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 4000);
    return () => clearInterval(interval);
  }, [load]);

  return (
    <ProtectedRoute>
      <AppShell
        title="Executions"
        subtitle="Run history and live timelines"
        actions={
          <button
            onClick={load}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        }
      >
        <div className="mb-4 flex items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s || 'all'} value={s}>
                {s || 'All statuses'}
              </option>
            ))}
          </select>
        </div>

        {loading && executions.length === 0 && <p className="text-sm text-slate-400">Loading executions…</p>}

        {!loading && executions.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-500">No executions yet.</p>
            <p className="mt-1 text-xs text-slate-400">Run a workflow to see it appear here in real time.</p>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Execution</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Current node</th>
                <th className="px-4 py-2.5">Retries</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5">Started</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {executions.map((ex) => {
                const id = ex._id || ex.id;
                return (
                  <tr
                    key={id}
                    onClick={() => router.push(`/executions/${id}`)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{id.slice(-8)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[ex.status]}`}>
                        {ex.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{ex.currentNode || '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{ex.retryCount}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {ex.duration ? `${(ex.duration / 1000).toFixed(2)}s` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-400">
                      {ex.startTime ? new Date(ex.startTime).toLocaleString() : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {pagination && pagination.pages > 1 && (
          <div className="mt-3 flex items-center justify-end gap-2 text-xs">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-slate-400">
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border border-slate-200 px-2 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
