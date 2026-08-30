import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { Plus, Sparkles, Search, Copy, Trash2, Loader2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useWorkflowStore } from '@/store/workflowStore';

const STATUS_STYLES = {
  draft: 'bg-slate-100 text-slate-600',
  active: 'bg-emerald-100 text-emerald-700',
  paused: 'bg-amber-100 text-amber-700',
  archived: 'bg-slate-100 text-slate-400',
};

export default function WorkflowsIndex() {
  const router = useRouter();
  const workflows = useWorkflowStore((s) => s.workflows);
  const loading = useWorkflowStore((s) => s.loading);
  const fetchWorkflows = useWorkflowStore((s) => s.fetchWorkflows);
  const createWorkflow = useWorkflowStore((s) => s.createWorkflow);
  const duplicateWorkflow = useWorkflowStore((s) => s.duplicateWorkflow);
  const deleteWorkflow = useWorkflowStore((s) => s.deleteWorkflow);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchWorkflows({ search });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function handleCreateBlank() {
    setCreating(true);
    try {
      const wf = await createWorkflow({ name: 'Untitled workflow', description: '' });
      router.push(`/workflows/${wf._id || wf.id}`);
    } finally {
      setCreating(false);
    }
  }

  async function handleDuplicate(id) {
    await duplicateWorkflow(id);
    fetchWorkflows({ search });
  }

  async function handleDelete(id) {
    if (!confirm('Delete this workflow?')) return;
    await deleteWorkflow(id);
  }

  return (
    <ProtectedRoute>
      <AppShell
        title="Workflows"
        subtitle="All your automations"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push('/workflows/builder')}
              className="flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
            >
              <Sparkles size={13} /> Generate from prompt
            </button>
            <button
              onClick={handleCreateBlank}
              disabled={creating}
              className="flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {creating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} New workflow
            </button>
          </div>
        }
      >
        <div className="mb-4 flex items-center gap-2">
          <div className="relative w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workflows…"
              className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-sm outline-none focus:border-brand-400"
            />
          </div>
        </div>

        {loading && <p className="text-sm text-slate-400">Loading workflows…</p>}

        {!loading && workflows.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-500">No workflows yet.</p>
            <p className="mt-1 text-xs text-slate-400">
              Generate one from a prompt or start with a blank canvas.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {workflows.map((wf) => {
            const id = wf._id || wf.id;
            return (
              <div
                key={id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-card"
              >
                <div className="flex items-start justify-between">
                  <button
                    onClick={() => router.push(`/workflows/${id}`)}
                    className="text-left text-sm font-semibold text-slate-800 hover:text-brand-600"
                  >
                    {wf.name}
                  </button>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${STATUS_STYLES[wf.status] || STATUS_STYLES.draft}`}>
                    {wf.status}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{wf.description || 'No description'}</p>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
                  <span>{(wf.nodes || []).length} nodes</span>
                  <span>·</span>
                  <span>v{wf.version}</span>
                  <span>·</span>
                  <span>{wf.generationSource}</span>
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => handleDuplicate(id)}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-50"
                  >
                    <Copy size={12} /> Duplicate
                  </button>
                  <button
                    onClick={() => handleDelete(id)}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
