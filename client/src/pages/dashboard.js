import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { Sparkles, Plus, ArrowRight } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import MetricGrid from '@/components/MetricGrid';
import { useWorkflowStore } from '@/store/workflowStore';

const STATUS_DOT = {
  COMPLETED: 'bg-emerald-500',
  RUNNING: 'bg-brand-500',
  RETRYING: 'bg-amber-500',
  PENDING: 'bg-slate-400',
  FAILED: 'bg-rose-500',
  PAUSED: 'bg-amber-400',
  CANCELLED: 'bg-slate-300',
};

export default function Dashboard() {
  const router = useRouter();
  const dashboard = useWorkflowStore((s) => s.dashboard);
  const loading = useWorkflowStore((s) => s.loading);
  const fetchDashboard = useWorkflowStore((s) => s.fetchDashboard);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  return (
    <ProtectedRoute>
      <AppShell
        title="Dashboard"
        subtitle="Operator console overview"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push('/workflows/builder')}
              className="flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
            >
              <Sparkles size={13} /> Generate from prompt
            </button>
            <button
              onClick={() => router.push('/workflows')}
              className="flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600"
            >
              <Plus size={13} /> New workflow
            </button>
          </div>
        }
      >
        {loading && !dashboard && <p className="text-sm text-slate-400">Loading metrics…</p>}

        {dashboard && (
          <div className="flex flex-col gap-5">
            <MetricGrid stats={dashboard} />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-700">Recent executions</h2>
                  <button
                    onClick={() => router.push('/executions')}
                    className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                  >
                    View all <ArrowRight size={12} />
                  </button>
                </div>
                {dashboard.recentExecutions.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No executions yet. Run a workflow to see its timeline here.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {dashboard.recentExecutions.map((ex) => (
                      <li key={ex._id || ex.id} className="flex items-center gap-3 py-2.5">
                        <span className={`h-2 w-2 rounded-full ${STATUS_DOT[ex.status] || 'bg-slate-300'}`} />
                        <span className="flex-1 truncate text-xs text-slate-600">{ex._id || ex.id}</span>
                        <span className="text-[11px] font-medium text-slate-400">{ex.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-sm font-semibold text-slate-700">Workflows by status</h2>
                <ul className="space-y-2">
                  {Object.entries(dashboard.workflowsByStatus).map(([status, count]) => (
                    <li key={status} className="flex items-center justify-between text-xs">
                      <span className="capitalize text-slate-500">{status}</span>
                      <span className="font-semibold text-slate-800">{count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
