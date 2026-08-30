import { Handle, Position } from '@xyflow/react';
import { Zap, PlayCircle, Sparkles, GitBranch, SplitSquareHorizontal } from 'lucide-react';

const TYPE_META = {
  trigger: { icon: Zap, className: 'border-amber-300 bg-amber-50 text-amber-700' },
  action: { icon: PlayCircle, className: 'border-brand-300 bg-brand-50 text-brand-700' },
  ai: { icon: Sparkles, className: 'border-violet-300 bg-violet-50 text-violet-700' },
  logic: { icon: SplitSquareHorizontal, className: 'border-teal-300 bg-teal-50 text-teal-700' },
  condition: { icon: GitBranch, className: 'border-slate-300 bg-slate-50 text-slate-700' },
};

function BaseNode({ data, type, selected }) {
  const meta = TYPE_META[type] || TYPE_META.action;
  const Icon = meta.icon;
  return (
    <div
      className={`min-w-[190px] rounded-xl border-2 bg-white px-3 py-2.5 shadow-card transition-shadow ${
        selected ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !bg-slate-400" />
      <div className="flex items-center gap-2">
        <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${meta.className}`}>
          <Icon size={13} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-800">{data?.label || type}</p>
          <p className="truncate text-[10px] uppercase tracking-wide text-slate-400">
            {type}
            {data?.provider && data.provider !== 'none' ? ` · ${data.provider}` : ''}
          </p>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !bg-slate-400" />
    </div>
  );
}

export const nodeTypes = {
  trigger: (props) => <BaseNode {...props} type="trigger" />,
  action: (props) => <BaseNode {...props} type="action" />,
  ai: (props) => <BaseNode {...props} type="ai" />,
  logic: (props) => <BaseNode {...props} type="logic" />,
  condition: (props) => <BaseNode {...props} type="condition" />,
};

export const NODE_TYPE_LIST = Object.keys(TYPE_META);
