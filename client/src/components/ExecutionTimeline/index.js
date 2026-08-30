const AGENT_STYLES = {
  planner: 'bg-agent-planner/10 text-agent-planner border-agent-planner/30',
  execution: 'bg-agent-execution/10 text-agent-execution border-agent-execution/30',
  validation: 'bg-agent-validation/10 text-agent-validation border-agent-validation/30',
  recovery: 'bg-agent-recovery/10 text-agent-recovery border-agent-recovery/30',
  monitoring: 'bg-agent-monitoring/10 text-agent-monitoring border-agent-monitoring/30',
};

const LEVEL_DOT = {
  info: 'bg-slate-400',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  error: 'bg-rose-500',
};

export default function ExecutionTimeline({ logs }) {
  if (!logs || logs.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">No agent events yet.</p>;
  }

  return (
    <ol className="relative space-y-3 border-l border-slate-200 pl-4">
      {logs.map((log) => (
        <li key={log._id || log.id} className="relative">
          <span
            className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${LEVEL_DOT[log.level] || 'bg-slate-300'}`}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                AGENT_STYLES[log.agent] || 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              {log.agent}
            </span>
            {log.nodeId && <span className="text-[11px] text-slate-400">node: {log.nodeId}</span>}
            <span className="text-[11px] text-slate-300">
              {new Date(log.createdAt || log.timestamp).toLocaleTimeString()}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-700">{log.message}</p>
        </li>
      ))}
    </ol>
  );
}
