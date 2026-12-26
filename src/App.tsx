import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Moon, Sun } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SupportChatView, type PublicConfig } from './components/SupportChatView';
import { MasterclassGuideView } from './components/MasterclassGuideView';
import { subscribeAuthState, testConnection } from './lib/firebase';

type AppPage = 'support' | 'guide';

const DEFAULT_PUBLIC_CONFIG: PublicConfig = {
  brandName: 'AiDigita',
  productName: 'AI Ads Master by AiDigita',
  founder: 'Coach Amjad',
  positioning: 'PROFIT FIRST. GROWTH SECOND. SCALE THIRD.',
  supportTagline: 'AI adalah Digital Marketer anda. Anda tetap CEO.',
  welcomeMessage:
    'Hi! 👋 Selamat datang ke AiDigita AI Support. Ada apa yang saya boleh bantu untuk AI Ads Master hari ini?',
  quickTopics: [
    'Cara mula belajar (Part 1)',
    'Bina AI Ads Manager (9-Step)',
    'Kira KPI, ROAS & Profit',
    'Setup Supermetrics & ChatGPT',
    'Setup Meta Website / WhatsApp Ads',
    'TikTok Ads & GMV Max',
    'Review Content & Copywriting',
    'Masalah teknikal & akses',
  ],
};

function getOrCreateVisitorId(): string {
  const key = 'aidigita_visitor_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const generated = `vis_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `vis_${Date.now().toString(36)}`;
  }
}

export default function App() {
  const [page, setPage] = useState<AppPage>('support');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('aidigita_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [visitorId] = useState<string>(() => getOrCreateVisitorId());
  const [publicConfig, setPublicConfig] = useState<PublicConfig>(DEFAULT_PUBLIC_CONFIG);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [queuedTopic, setQueuedTopic] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('aidigita_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    testConnection();
    const unsub = subscribeAuthState((user) => {
      setFirebaseUser(user);
    });
    return unsub;
  }, []);

  useEffect(() => {
    async function loadPublicConfig() {
      try {
        const res = await fetch('/api/public-config');
        if (res.ok) {
          const data = (await res.json()) as PublicConfig;
          setPublicConfig(data);
        }
      } catch {
        // keep default
      }
    }
    loadPublicConfig();
  }, []);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
        {/* Clean 3-Zone Top Bar — Public Customer Support Only */}
        <header className="h-[65px] px-4 sm:px-6 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-between gap-4 sm:gap-8 shrink-0">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setPage('support')}
            className="text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            AiDigita
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="flex items-center gap-5 sm:gap-8 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => setPage('support')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                page === 'support'
                  ? 'border-blue-600 text-zinc-950 dark:text-white'
                  : 'border-transparent hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Support Chat
            </button>
            <button
              type="button"
              onClick={() => setPage('guide')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                page === 'guide'
                  ? 'border-blue-600 text-zinc-950 dark:text-white'
                  : 'border-transparent hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Masterclass Guide
            </button>
          </nav>

          {/* Zone 3: Theme Toggle Primary Control */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle color theme"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 transition-colors"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Active Public View */}
        {page === 'support' && (
          <SupportChatView
            visitorId={visitorId}
            publicConfig={publicConfig}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            firebaseUser={firebaseUser}
            initialTopic={queuedTopic}
            onTopicConsumed={() => setQueuedTopic(null)}
          />
        )}

        {page === 'guide' && (
          <MasterclassGuideView
            onAskTopic={(topic) => {
              setQueuedTopic(topic);
              setPage('support');
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
