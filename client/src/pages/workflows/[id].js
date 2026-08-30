import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { ReactFlowProvider, useReactFlow, useNodesState, useEdgesState, addEdge } from '@xyflow/react';
import { Save, Copy, Trash2, Play, ArrowLeft, Loader2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import NodePalette from '@/components/NodePalette';
import NodeConfigPanel from '@/components/NodeConfigPanel';
import WorkflowCanvas from '@/components/WorkflowCanvas';
import { useWorkflowStore } from '@/store/workflowStore';

let nodeSeq = 0;

function EditorInner({ id }) {
  const router = useRouter();
  const fetchWorkflow = useWorkflowStore((s) => s.fetchWorkflow);
  const updateWorkflow = useWorkflowStore((s) => s.updateWorkflow);
  const duplicateWorkflow = useWorkflowStore((s) => s.duplicateWorkflow);
  const deleteWorkflow = useWorkflowStore((s) => s.deleteWorkflow);
  const executeWorkflow = useWorkflowStore((s) => s.executeWorkflow);

  const [workflow, setWorkflow] = useState(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('draft');
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState('');
  const wrapperRef = useRef(null);
  const { screenToFlowPosition } = useReactFlow();

  useEffect(() => {
    if (!id) return;
    fetchWorkflow(id).then((wf) => {
      if (!wf) return;
      setWorkflow(wf);
      setName(wf.name);
      setStatus(wf.status);
      setNodes(wf.nodes || []);
      setEdges(wf.edges || []);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge({ ...params, animated: true, id: `e-${params.source}-${params.target}-${Date.now()}` }, eds)),
    [setEdges]
  );

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      nodeSeq += 1;
      const newNode = {
        id: `${type}-${Date.now()}-${nodeSeq}`,
        type,
        position,
        data: { label: `New ${type}`, provider: 'none', config: {} },
      };
      setNodes((nds) => nds.concat(newNode));
    },
    [screenToFlowPosition, setNodes]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  function handleNodeClick(_event, node) {
    setSelectedNodeId(node.id);
  }

  function handleNodeConfigChange(nodeId, partial) {
    setNodes((nds) =>
      nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...partial } } : n))
    );
  }

  function handleNodeDelete(nodeId) {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNodeId(null);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await updateWorkflow(id, { name, status, nodes, edges });
      setToast('Workflow saved');
    } catch {
      setToast('Failed to save workflow');
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicate() {
    const copy = await duplicateWorkflow(id);
    router.push(`/workflows/${copy._id || copy.id}`);
  }

  async function handleDelete() {
    if (!confirm('Delete this workflow? This cannot be undone.')) return;
    await deleteWorkflow(id);
    router.push('/workflows');
  }

  async function handleRun() {
    setRunning(true);
    try {
      await handleSave();
      await executeWorkflow(id, {});
      setToast('Execution started — check the Executions page for live progress');
    } catch (err) {
      setToast(err?.response?.data?.message || 'Failed to start execution');
    } finally {
      setRunning(false);
    }
  }

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <AppShell
      title={workflow ? name : 'Loading workflow…'}
      subtitle={workflow ? `v${workflow.version} · ${nodes.length} nodes · ${edges.length} edges` : ''}
      actions={
        workflow && (
          <div className="flex items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              {['draft', 'active', 'paused', 'archived'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              onClick={handleDuplicate}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Copy size={13} /> Duplicate
            </button>
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              <Trash2 size={13} /> Delete
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
            </button>
            <button
              onClick={handleRun}
              disabled={running}
              className="flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {running ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />} Run
            </button>
          </div>
        )
      }
    >
      {!workflow ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : (
        <div className="flex h-[calc(100vh-140px)] flex-col gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/workflows')}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft size={13} /> All workflows
            </button>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={handleSave}
              className="rounded-lg border border-transparent px-2 py-1 text-sm font-semibold hover:border-slate-200 focus:border-brand-400 focus:outline-none"
            />
            {toast && <span className="ml-auto text-xs text-emerald-600">{toast}</span>}
          </div>

          <div ref={wrapperRef} className="flex flex-1 gap-3 overflow-hidden">
            <NodePalette />
            <WorkflowCanvas
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={handleNodeClick}
              onPaneClick={() => setSelectedNodeId(null)}
              onDrop={onDrop}
              onDragOver={onDragOver}
            />
            <NodeConfigPanel
              node={selectedNode}
              onChange={handleNodeConfigChange}
              onDelete={handleNodeDelete}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function WorkflowEditorPage() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <ProtectedRoute>
      <ReactFlowProvider>{id && <EditorInner id={id} />}</ReactFlowProvider>
    </ProtectedRoute>
  );
}
