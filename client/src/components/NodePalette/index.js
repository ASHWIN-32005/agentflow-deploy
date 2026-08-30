import { Zap, PlayCircle, Sparkles, GitBranch, SplitSquareHorizontal } from 'lucide-react';

const PALETTE = [
  { type: 'trigger', label: 'Trigger', icon: Zap, className: 'border-amber-300 bg-amber-50 text-amber-700' },
  { type: 'action', label: 'Action', icon: PlayCircle, className: 'border-brand-300 bg-brand-50 text-brand-700' },
  { type: 'ai', label: 'AI', icon: Sparkles, className: 'border-violet-300 bg-violet-50 text-violet-700' },
  { type: 'logic', label: 'Logic', icon: SplitSquareHorizontal, className: 'border-teal-300 bg-teal-50 text-teal-700' },
  { type: 'condition', label: 'Condition', icon: GitBranch, className: 'border-slate-300 bg-slate-50 text-slate-700' },
];

export default function NodePalette() {
  function handleDragStart(event, nodeType) {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  }

  return (
    <div className="flex w-52 shrink-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3">
      <p className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Node palette</p>
      {PALETTE.map(({ type, label, icon: Icon, className }) => (
        <div
          key={type}
          draggable
          onDragStart={(e) => handleDragStart(e, type)}
          className={`flex cursor-grab items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium active:cursor-grabbing ${className}`}
        >
          <Icon size={14} />
          {label}
        </div>
      ))}
      <p className="mt-2 px-1 text-[11px] leading-relaxed text-slate-400">
        Drag a node onto the canvas, then connect it and configure it on the right.
      </p>
    </div>
  );
}
