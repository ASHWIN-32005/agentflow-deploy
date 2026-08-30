import { useState } from 'react';
import { useRouter } from 'next/router';
import { ReactFlowProvider } from '@xyflow/react';
import { Sparkles, Loader2, ArrowRight } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import WorkflowCanvas from '@/components/WorkflowCanvas';
import { useWorkflowStore } from '@/store/workflowStore';

const EXAMPLES = [
  'When a new invoice email arrives in Gmail, extract the amount and route it to Slack if it is over $1000',
  'Post a Discord notification whenever a new row is added to my tracking sheet',
  'Summarize incoming support emails with AI and draft a reply automatically',
];

export default function WorkflowBuilder() {
  const router = useRouter();
  const generateWorkflow = useWorkflowStore((s) => s.generateWorkflow);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleGenerate(e) {
    e?.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await generateWorkflow(prompt);
      setResult(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to generate workflow');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ProtectedRoute>
      <AppShell title="Workflow builder" subtitle="Describe an automation in plain English">
        <div className="flex h-[calc(100vh-140px)] gap-4">
          <div className="flex w-96 shrink-0 flex-col gap-4">
            <form
              onSubmit={handleGenerate}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Sparkles size={14} className="text-brand-500" /> Describe your automation
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={5}
                placeholder="e.g. When I receive an invoice email, extract the total and notify #finance on Slack if it's over $1,000"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
              />
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60"
              >
                {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                Generate workflow
              </button>
              {error && <p className="mt-2 text-xs text-rose-500">{error}</p>}
            </form>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-semibold text-slate-600">Try an example</p>
              <div className="flex flex-col gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setPrompt(ex)}
                    className="rounded-lg border border-slate-100 px-3 py-2 text-left text-xs text-slate-500 hover:border-brand-200 hover:bg-brand-50/50"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {result && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-600">{result.workflow.name}</p>
                <p className="mt-1 text-xs text-slate-400">{result.workflow.description}</p>
                <p className="mt-2 inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700">
                  generated via {result.source}
                </p>
                <button
                  onClick={() => router.push(`/workflows/${result.workflow._id || result.workflow.id}`)}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Open in editor <ArrowRight size={13} />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1">
            <ReactFlowProvider>
              {result ? (
                <WorkflowCanvas
                  nodes={result.workflow.nodes}
                  edges={result.workflow.edges}
                  onNodesChange={() => {}}
                  onEdgesChange={() => {}}
                  onConnect={() => {}}
                />
              ) : (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white text-sm text-slate-400">
                  Your generated graph preview will appear here.
                </div>
              )}
            </ReactFlowProvider>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
