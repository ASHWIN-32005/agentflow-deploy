import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { Pause, Play, Square, ArrowLeft } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import ExecutionTimeline from '@/components/ExecutionTimeline';
import api from '@/services/api';
import { getSocket, subscribeToExecution } from '@/services/socket';

const STATUS_STYLES = {
  PENDING: 'bg-slate-100 text-slate-600',
  RUNNING: 'bg-brand-100 text-brand-700',
  RETRYING: 'bg-amber-100 text-amber-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-rose-100 text-rose-700',
  PAUSED: 'bg-amber-100 text-amber-700',
  CANCELLED: 'bg-slate-100 text-slate-400',
};

function ExecutionDetail({ id }) {
  const router = useRouter();
  const [execution, setExecution] = useState(null);
  const [logs, setLogs] = useState([]);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    const [{ data: execData }, { data: logData }] = await Promise.all([
      api.get(`/executions/${id}`),
      api.get(`/executions/${id}/timeline`),
    ]);
    setExecution(execData.data.execution);
    setLogs(logData.data.logs);
  }, [id]);

  useEffect(() => {
    if (!id) return undefined;
    load();

    const unsubscribe = subscribeToExecution(id);
    const socket = getSocket();

    function handleAgentEvent(evt) {
      if (evt.executionId !== id) return;
      setLogs((prev) => [...prev, evt]);
    }
    function handleStatus(evt) {
      if (evt.executionId !== id) return;
      setExecution((prev) => (prev ? { ...prev, status: evt.status } : prev));
    }

    socket.on('agent:event', handleAgentEvent);
    socket.on('execution:status', handleStatus);

    // Belt-and-suspenders polling in case a socket event is missed.
    const interval = setInterval(load, 5000);

    return () => {
      unsubscribe();
      socket.off('agent:event', handleAgentEvent);
      socket.off('execution:status', handleStatus);
      clearInterval(interval);
    };
  }, [id, load]);

  async function handleAction(action) {
    setActionLoading(true);
    try {
      await api.post(`/executions/${id}/${action}`);
      await load();
    } finally {
      setActionLoading(false);
    }
  }

  if (!execution) {
    return <p className="text-sm text-slate-400">Loading execution…</p>;
  }

  const canPause = ['RUNNING', 'RETRYING'].includes(execution.status);
  const canResume = execution.status === 'PAUSED';
  const canCancel = !['COMPLETED', 'FAILED', 'CANCELLED'].includes(execution.status);

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={() => router.push('/executions')}
        className="flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft size={13} /> All executions
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <p className="font-mono text-xs text-slate-400">{execution._id || execution.id}</p>
          <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[execution.status]}`}>
            {execution.status}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            disabled={!canPause || actionLoading}
            onClick={() => handleAction('pause')}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <Pause size={13} /> Pause
          </button>
          <button
            disabled={!canResume || actionLoading}
            onClick={() => handleAction('resume')}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <Play size={13} /> Resume
          </button>
          <button
            disabled={!canCancel || actionLoading}
            onClick={() => handleAction('cancel')}
            className="flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40"
          >
            <Square size={13} /> Cancel
          </button>
        </div>
      </div>

      {execution.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <p className="font-semibold">{execution.error.code}</p>
          <p className="mt-0.5 text-xs">{execution.error.message}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Agent timeline</h2>
          <ExecutionTimeline logs={logs} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Outputs</h2>
          <pre className="max-h-96 overflow-auto rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
            {JSON.stringify(execution.outputs, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}

export default function ExecutionDetailPage() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <ProtectedRoute>
      <AppShell title="Execution detail" subtitle="Live agent timeline">
        {id && <ExecutionDetail id={id} />}
      </AppShell>
    </ProtectedRoute>
  );
}
