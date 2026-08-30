import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Bot, Workflow, Radio, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const AGENTS = [
  { name: 'Planner', color: 'bg-agent-planner' },
  { name: 'Execution', color: 'bg-agent-execution' },
  { name: 'Validation', color: 'bg-agent-validation' },
  { name: 'Recovery', color: 'bg-agent-recovery' },
  { name: 'Monitoring', color: 'bg-agent-monitoring' },
];

export default function Landing() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (token) router.replace('/dashboard');
  }, [token, router]);

  if (token) return null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-surface text-slate-900">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">
            <Bot size={18} />
          </div>
          <span className="text-sm font-semibold">Agentflow_AI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-slate-900">
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            Get started
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <span className="inline-flex items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
              Agentic AI Automation Platform
            </span>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              Describe an automation. Watch it become a workflow.
            </h1>
            <p className="mt-4 text-base text-slate-500">
              Agentflow_AI turns a plain-English prompt into an executable graph of
              trigger, action, AI, and logic nodes — then runs it through a
              cooperating chain of planner, execution, validation, recovery, and
              monitoring agents, with every step streamed live.
            </p>
            <div className="mt-8 flex items-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-3 text-sm font-medium text-white hover:bg-brand-600"
              >
                Start building free <ArrowRight size={16} />
              </Link>
              <Link
                href="/login"
                className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                I have an account
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-2">
              {AGENTS.map((a) => (
                <span
                  key={a.name}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
                >
                  <span className={`h-2 w-2 rounded-full ${a.color}`} />
                  {a.name} Agent
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            {[
              {
                icon: Workflow,
                title: 'Prompt-to-workflow generation',
                body: 'OpenRouter or Gemini turns natural language into a runnable node graph, with a deterministic fallback so it always works.',
              },
              {
                icon: Radio,
                title: 'Live multi-agent execution',
                body: 'Every planner, execution, validation, recovery, and monitoring event streams to the browser over Socket.IO in real time.',
              },
              {
                icon: ShieldCheck,
                title: 'Real OAuth integrations',
                body: 'Connect Gmail, Slack, Discord, and Google Sheets with tokens encrypted at rest — never a plaintext credential.',
              },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon size={18} />
                </div>
                <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-slate-500">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
