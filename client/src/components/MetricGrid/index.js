import { Workflow, Activity, CheckCircle2, AlertOctagon } from 'lucide-react';

function Metric({ icon: Icon, label, value, tone = 'brand' }) {
  const toneClasses = {
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${toneClasses[tone]}`}>
          <Icon size={16} />
        </div>
      </div>
      <p className="mt-3 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function MetricGrid({ stats }) {
  if (!stats) return null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Metric icon={Workflow} label="Total workflows" value={stats.totalWorkflows} tone="brand" />
      <Metric icon={Activity} label="Running executions" value={stats.runningExecutions} tone="amber" />
      <Metric icon={CheckCircle2} label="Success rate" value={`${stats.successRate}%`} tone="emerald" />
      <Metric icon={AlertOctagon} label="Failed executions" value={stats.failedExecutions} tone="rose" />
    </div>
  );
}
