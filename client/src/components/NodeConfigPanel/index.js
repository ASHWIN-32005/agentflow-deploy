import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';

const PROVIDERS = ['none', 'gmail', 'slack', 'discord', 'google-sheets', 'ai'];

export default function NodeConfigPanel({ node, onChange, onDelete, onClose }) {
  const [label, setLabel] = useState('');
  const [provider, setProvider] = useState('none');
  const [configText, setConfigText] = useState('{}');
  const [configError, setConfigError] = useState('');

  useEffect(() => {
    if (!node) return;
    setLabel(node.data?.label || '');
    setProvider(node.data?.provider || 'none');
    setConfigText(JSON.stringify(node.data?.config || {}, null, 2));
    setConfigError('');
  }, [node?.id]);

  if (!node) {
    return (
      <div className="flex w-72 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center">
        <p className="text-xs text-slate-400">Select a node to configure it.</p>
      </div>
    );
  }

  function commit(partial) {
    onChange(node.id, partial);
  }

  function handleLabelBlur() {
    commit({ label });
  }

  function handleProviderChange(e) {
    const value = e.target.value;
    setProvider(value);
    commit({ provider: value });
  }

  function handleConfigBlur() {
    try {
      const parsed = JSON.parse(configText || '{}');
      setConfigError('');
      commit({ config: parsed });
    } catch {
      setConfigError('Invalid JSON — changes not saved until fixed.');
    }
  }

  return (
    <div className="flex w-72 shrink-0 flex-col rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Node config</p>
        <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
          <X size={14} />
        </button>
      </div>

      <label className="mb-1 text-[11px] font-medium text-slate-500">Label</label>
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={handleLabelBlur}
        className="mb-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-brand-400"
      />

      <p className="mb-3 text-[11px] text-slate-400">
        Node id (reference this node&apos;s output elsewhere with{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-600">{`{{${node.id}.field}}`}</code>):{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-600">{node.id}</code>
      </p>

      <label className="mb-1 text-[11px] font-medium text-slate-500">Provider</label>
      <select
        value={provider}
        onChange={handleProviderChange}
        className="mb-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-brand-400"
      >
        {PROVIDERS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <label className="mb-1 text-[11px] font-medium text-slate-500">Config (JSON)</label>
      <textarea
        value={configText}
        onChange={(e) => setConfigText(e.target.value)}
        onBlur={handleConfigBlur}
        rows={8}
        className="mb-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs outline-none focus:border-brand-400"
      />
      {configError && <p className="mb-2 text-[11px] text-rose-500">{configError}</p>}

      <button
        onClick={() => onDelete(node.id)}
        className="mt-auto flex items-center justify-center gap-2 rounded-lg border border-rose-200 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
      >
        <Trash2 size={13} /> Delete node
      </button>
    </div>
  );
}
