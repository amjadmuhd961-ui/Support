import React from 'react';
import {
  ArrowRight,
  BarChart2,
  Bot,
  Cpu,
  Layers,
  MessageSquare,
  Rocket,
  ShieldCheck,
  UserCheck,
  Workflow,
} from 'lucide-react';

interface MasterclassGuideViewProps {
  onAskTopic: (topic: string) => void;
}

const SYLLABUS_PARTS = [
  {
    part: 'Part 1',
    title: 'Understand Your AI Ads Manager',
    description:
      'Fahami konsep AI Digital Marketer, peranan ChatGPT & Supermetrics, selling price, COGS, hidden cost, profit margin, ROAS/CPA/CPL, Master Prompt serta Approval Mode vs Auto Mode.',
    topic: 'Boleh terangkan asas Part 1 dan cara kira profit margin sebelum run Ads?',
    icon: Bot,
  },
  {
    part: 'Part 2',
    title: 'Build, Setup & Launch Ads',
    description:
      'Integrasi ChatGPT & Supermetrics, connect Meta Ads & TikTok Ads, isi Business Profile Template, jana Custom Master Prompt, Ads Readiness Checklist, PASATB copywriting & launch kempen.',
    topic: 'Bantu saya mula langkah onboarding 9-Step untuk bina AI Ads Manager sendiri (Part 2).',
    icon: Rocket,
  },
  {
    part: 'Part 3',
    title: 'Monitor, Optimise & Scale',
    description:
      'Analisis prestasi winning & losing Ads, budget optimisation, creative testing, scaling berperingkat, stop-loss, analisis keuntungan sebenar serta reporting Product GMV Max & LIVE GMV Max.',
    topic: 'Macam mana cara baca prestasi Ads dan buat keputusan optimise atau scale dalam Part 3?',
    icon: BarChart2,
  },
  {
    part: 'Part 4',
    title: 'Automate Your Ads Management',
    description:
      'Sediakan scheduled monitoring, laporan automatik, KPI alerts, approval workflow, pengurusan kempen automatik yang disokong, budget safety rules dan pengurusan risiko.',
    topic: 'Macam mana nak setup Approval Mode dan automasi pelaporan dalam Part 4?',
    icon: Workflow,
  },
];

const ECOSYSTEM = [
  {
    role: 'ChatGPT · Otak',
    detail: 'Menganalisis data bisnes, merancang KPI, menulis copywriting dan memberi arahan.',
    icon: Cpu,
  },
  {
    role: 'Supermetrics · Jambatan',
    detail: 'Menghubungkan AI dengan data dan platform iklan anda secara tersusun.',
    icon: Layers,
  },
  {
    role: 'Meta & TikTok Ads · Platform',
    detail: 'Saluran menjalankan iklan Website Sales, WhatsApp, Leads dan TikTok Funnel.',
    icon: BarChart2,
  },
  {
    role: 'Anda · CEO',
    detail: 'Menetapkan objektif, bajet, peraturan keselamatan dan kelulusan keputusan.',
    icon: UserCheck,
  },
];

export function MasterclassGuideView({ onAskTopic }: MasterclassGuideViewProps) {
  return (
    <div className="min-h-[calc(100vh-65px)] bg-white dark:bg-zinc-950 py-10 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            AI Ads Master by AiDigita · PROFIT FIRST. GROWTH SECOND. SCALE THIRD.
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance">
            Bina AI Ads Manager Sendiri. Urus Iklan Berdasarkan Untung Sebenar.
          </h1>
          <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Direka untuk founder, pemilik bisnes dan beginner (zero knowledge dialu-alukan) supaya
            mampu merancang kos, KPI, setup iklan Meta & TikTok, serta memantau prestasi secara
            sistematik.
          </p>
        </div>

        {/* 4-Part Official Syllabus */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SYLLABUS_PARTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.part}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      {item.part}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-zinc-950 dark:text-white">
                    {item.title}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onAskTopic(item.topic)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline w-fit"
                >
                  Tanya Tutor mengenai {item.part}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Ecosystem Analogy */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            Bagaimana Ekosistem AI Ads Master Berfungsi
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ECOSYSTEM.map((node) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.role}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-2"
                >
                  <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <p className="text-sm font-semibold text-zinc-950 dark:text-white">{node.role}</p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {node.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Tutor CTA */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              AI adalah Digital Marketer anda. Anda tetap CEO.
            </div>
            <h3 className="text-xl font-bold">
              Nak kira KPI bisnes atau mula bina AI Ads Manager sekarang?
            </h3>
            <p className="text-sm text-zinc-300 leading-relaxed">
              AiDigita AI Support sedia membimbing anda langkah demi langkah — daripada kiraan kos &
              margin untung dalam RM hinggalah semakan screenshot Ads Manager.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onAskTopic('Saya nak mula bina AI Ads Manager sendiri, apa langkah pertama?')
            }
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            Mula di Support Chat
          </button>
        </div>
      </div>
    </div>
  );
}
