import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  ShieldCheck,
  Star,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { SupportConversation, SupportMessage } from '../types/support';
import { MarkdownRenderer } from './MarkdownRenderer';
import { EscalationCard } from './EscalationCard';
import { PrivacyModal } from './PrivacyModal';
import {
  signInWithGooglePopup,
  signOutFirebase,
  syncConversationToFirestore,
} from '../lib/firebase';

export interface PublicConfig {
  brandName: string;
  productName: string;
  founder: string;
  positioning: string;
  supportTagline: string;
  welcomeMessage: string;
  quickTopics: string[];
}

interface SupportChatViewProps {
  visitorId: string;
  publicConfig: PublicConfig;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  firebaseUser: User | null;
  initialTopic?: string | null;
  onTopicConsumed?: () => void;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin}m lepas`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}j lepas`;
  return date.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' });
}

export function SupportChatView({
  visitorId,
  publicConfig,
  theme,
  onToggleTheme,
  firebaseUser,
  initialTopic,
  onTopicConsumed,
}: SupportChatViewProps) {
  const [conversations, setConversations] = useState<SupportConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [inputText, setInputText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; dataUrl: string } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [brandImgError, setBrandImgError] = useState(false);

  const [ratingComment, setRatingComment] = useState('');
  const [hoverStar, setHoverStar] = useState<number>(0);
  const [submittingRating, setSubmittingRating] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  useEffect(() => {
    if (initialTopic && !loadingList) {
      const topic = initialTopic;
      onTopicConsumed?.();
      sendMessage(topic);
    }
  }, [initialTopic, loadingList]);

  useEffect(() => {
    let cancelled = false;
    async function fetchConversations() {
      setLoadingList(true);
      try {
        const res = await fetch('/api/conversations', {
          headers: { 'x-visitor-id': visitorId },
        });
        if (!res.ok) throw new Error('Failed to load chat history.');
        const data = (await res.json()) as { conversations: SupportConversation[] };
        if (!cancelled) {
          setConversations(data.conversations || []);
          if (data.conversations && data.conversations.length > 0 && !activeId) {
            setActiveId(data.conversations[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setChatError(err instanceof Error ? err.message : 'Unable to load conversations.');
        }
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    }
    fetchConversations();
    return () => {
      cancelled = true;
    };
  }, [visitorId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, isSending]);

  async function handleNewConversation() {
    setChatError(null);
    setSidebarOpen(false);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-visitor-id': visitorId,
        },
      });
      if (!res.ok) throw new Error('Failed to create new conversation.');
      const data = (await res.json()) as { conversation: SupportConversation };
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveId(data.conversation.id);
      setInputText('');
      setAttachment(null);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not start a new chat.');
    }
  }

  async function handleDeleteConversation(id: string) {
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-visitor-id': visitorId },
      });
      if (!res.ok) throw new Error('Failed to delete conversation.');
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (activeId === id) {
          setActiveId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  async function handleClearAllHistory() {
    try {
      const res = await fetch('/api/conversations', {
        method: 'DELETE',
        headers: { 'x-visitor-id': visitorId },
      });
      if (!res.ok) throw new Error('Failed to clear history.');
      setConversations([]);
      setActiveId(null);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Clear history failed.');
    }
  }

  function processImageFile(file: File) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setChatError('Sila muat naik gambar format PNG, JPG, atau WEBP sahaja.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setChatError('Saiz screenshot terlalu besar. Maksimum 5MB.');
      return;
    }
    setChatError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({ name: file.name, dataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  async function sendMessage(overrideText?: string) {
    const textToSend = (overrideText ?? inputText).trim();
    if ((!textToSend && !attachment) || isSending) return;

    setChatError(null);
    setIsSending(true);
    const pendingImage = attachment;
    if (!overrideText) {
      setInputText('');
      setAttachment(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    const optimisticId = `temp_${Date.now()}`;
    const optimisticUserMsg: SupportMessage = {
      id: optimisticId,
      role: 'user',
      content: textToSend || '[Screenshot dimuat naik]',
      imageDataUrl: pendingImage?.dataUrl,
      createdAt: new Date().toISOString(),
    };

    const currentConvId = activeConversation?.id;
    if (currentConvId) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === currentConvId
            ? { ...c, messages: [...c.messages, optimisticUserMsg] }
            : c
        )
      );
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-visitor-id': visitorId,
        },
        body: JSON.stringify({
          conversationId: currentConvId,
          message: textToSend,
          imageDataUrl: pendingImage?.dataUrl,
        }),
      });

      const data = (await res.json()) as {
        conversation?: SupportConversation;
        error?: string;
      };

      if (!res.ok || !data.conversation) {
        throw new Error(data.error || 'Maaf, sambungan AI mengalami gangguan sebentar.');
      }

      const saved = data.conversation;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === saved.id);
        const updatedList = exists
          ? prev.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev];
        return updatedList.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      setActiveId(saved.id);

      if (firebaseUser) {
        syncConversationToFirestore(firebaseUser, saved).catch(() => {});
      }
    } catch (err) {
      if (currentConvId) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === currentConvId
              ? { ...c, messages: c.messages.filter((m) => m.id !== optimisticId) }
              : c
          )
        );
      }
      if (!overrideText && textToSend) setInputText(textToSend);
      if (pendingImage) setAttachment(pendingImage);
      setChatError(err instanceof Error ? err.message : 'Gagal menghantar mesej.');
    } finally {
      setIsSending(false);
    }
  }

  async function handleCopyMessage(msgId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleMessageFeedback(
    convId: string,
    msgId: string,
    feedback: 'helpful' | 'not_helpful'
  ) {
    try {
      const res = await fetch(
        `/api/conversations/${encodeURIComponent(convId)}/messages/${encodeURIComponent(msgId)}/feedback`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-visitor-id': visitorId,
          },
          body: JSON.stringify({ feedback }),
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { status?: SupportConversation['status'] };

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            status: data.status || c.status,
            messages: c.messages.map((m) => (m.id === msgId ? { ...m, feedback } : m)),
          };
        })
      );

      // If user clicked not_helpful, offer immediate next-step troubleshooting automatically
      if (feedback === 'not_helpful') {
        await sendMessage(
          'Langkah tadi masih belum berjaya selesaikan masalah saya. Boleh beri cara alternatif lain untuk troubleshoot?'
        );
      }
    } catch {
      // ignore
    }
  }

  async function handleSubmitRating(stars: number) {
    if (!activeConversation || submittingRating) return;
    setSubmittingRating(true);
    try {
      const res = await fetch(
        `/api/conversations/${encodeURIComponent(activeConversation.id)}/rate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-visitor-id': visitorId,
          },
          body: JSON.stringify({ rating: stars, comment: ratingComment }),
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { conversation: SupportConversation };
      setConversations((prev) =>
        prev.map((c) => (c.id === data.conversation.id ? data.conversation : c))
      );
      if (firebaseUser) {
        syncConversationToFirestore(firebaseUser, data.conversation).catch(() => {});
      }
    } finally {
      setSubmittingRating(false);
    }
  }

  const messages = activeConversation?.messages || [];
  const lastAssistantIndex = [...messages]
    .reverse()
    .findIndex((m) => m.role === 'assistant');
  const latestAssistantMsgId =
    lastAssistantIndex >= 0 ? messages[messages.length - 1 - lastAssistantIndex].id : null;

  // Show CSAT feedback only when the issue is resolved/escalated or already rated
  const shouldShowCsat =
    Boolean(activeConversation) &&
    messages.some((m) => m.role === 'assistant') &&
    !isSending &&
    (activeConversation?.status === 'resolved' ||
      activeConversation?.status === 'escalated' ||
      Boolean(activeConversation?.satisfactionRating));

  return (
    <div className="flex h-[calc(100vh-65px)] overflow-hidden bg-white dark:bg-zinc-950">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar — Chat History & Preferences */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-72 shrink-0 flex flex-col border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleNewConversation}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Perbualan Baharu
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <p className="px-2 py-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Sejarah Perbualan
          </p>

          {loadingList ? (
            <div className="space-y-2 p-2">
              <div className="h-11 rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
              <div className="h-11 rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-6 text-xs text-zinc-500 dark:text-zinc-400 text-center leading-relaxed">
              Belum ada sejarah chat. Mulakan perbualan baharu untuk bantuan segera.
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white border border-zinc-200 dark:border-zinc-700'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
                  }`}
                  onClick={() => {
                    setActiveId(conv.id);
                    setSidebarOpen(false);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <p className="text-sm font-medium truncate">{conv.title}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 pl-5 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      <span className="truncate">{conv.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">
                        {formatRelativeTime(conv.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Delete conversation ${conv.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteConversation(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer Controls */}
        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  Dark Mode
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Privasi
            </button>
          </div>

          {firebaseUser ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 text-xs">
              <span className="truncate text-zinc-700 dark:text-zinc-300">
                {firebaseUser.email}
              </span>
              <button
                type="button"
                onClick={() => signOutFirebase()}
                className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white font-medium shrink-0"
              >
                Keluar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => signInWithGooglePopup().catch(() => {})}
              className="w-full px-3 py-1.5 rounded-lg text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-colors text-center"
            >
              Sync sejarah dengan Google (Pilihan)
            </button>
          )}
        </div>
      </aside>

      {/* Main Conversation Area */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Clean Workspace Toolbar — Zero public human support shortcuts */}
        <div className="flex items-center justify-between gap-4 px-4 sm:px-8 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open chat history"
              className="lg:hidden p-2 -ml-1 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                {activeConversation ? activeConversation.title : 'AiDigita Support Specialist'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {publicConfig.productName} · 24/7 Intelligent Technical & Ads Support
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeConversation && (
              <button
                type="button"
                onClick={() => handleDeleteConversation(activeConversation.id)}
                title="Padam perbualan ini"
                aria-label="Padam perbualan ini"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Padam Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Wider, Highly Readable Scrollable Message Viewport */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          <div className="max-w-4xl mx-auto">
            {messages.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="py-6 sm:py-12"
              >
                <div className="flex flex-col items-center text-center mb-8">
                  {!brandImgError ? (
                    <img
                      src="/src/assets/images/aidigita_brand_mark_1796800771898.jpg"
                      alt="AiDigita Brand Mark"
                      referrerPolicy="no-referrer"
                      onError={() => setBrandImgError(true)}
                      className="w-16 h-16 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-800 mb-5"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-zinc-950 dark:bg-blue-600 text-white flex items-center justify-center font-bold text-xl mb-5">
                      AD
                    </div>
                  )}

                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white max-w-2xl text-balance">
                    {publicConfig.welcomeMessage}
                  </h1>
                  <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    {publicConfig.positioning} · {publicConfig.supportTagline}
                  </p>
                </div>

                {/* 8 AI-First Quick-Access Support Topics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl mx-auto">
                  {publicConfig.quickTopics.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => sendMessage(topic)}
                      className="text-left px-4 py-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 hover:bg-white dark:hover:bg-zinc-900 hover:border-blue-500 dark:hover:border-blue-500 transition-colors flex items-center justify-between gap-3 group"
                    >
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {topic}
                      </span>
                      <ArrowUp className="w-4 h-4 text-zinc-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 rotate-45 transition-colors shrink-0" />
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <div className="space-y-6 pb-4">
                <AnimatePresence initial={false}>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const isLatestAssistant = !isUser && msg.id === latestAssistantMsgId;

                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`${
                            isUser
                              ? 'max-w-[85%] sm:max-w-[70%] rounded-2xl rounded-br-sm bg-zinc-950 dark:bg-blue-600 text-white px-4.5 py-3'
                              : 'w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/80 px-5 sm:px-6 py-4.5'
                          }`}
                        >
                          {!isUser && (
                            <div className="flex items-center justify-between gap-3 mb-2.5">
                              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                AiDigita Support
                              </span>
                              <span className="text-[11px] text-zinc-400 tabular-nums">
                                {new Date(msg.createdAt).toLocaleTimeString('ms-MY', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          )}

                          {msg.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => setZoomedImageUrl(msg.imageDataUrl!)}
                              className="block mb-3 rounded-lg overflow-hidden border border-white/20 dark:border-zinc-700 max-w-sm"
                            >
                              <img
                                src={msg.imageDataUrl}
                                alt="Screenshot yang dimuat naik"
                                className="max-h-60 w-auto object-contain"
                              />
                            </button>
                          )}

                          {isUser ? (
                            <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>
                          ) : (
                            <MarkdownRenderer content={msg.content} />
                          )}

                          {/* Verified Grounding Sources (Google Search / Official Docs) */}
                          {!isUser && msg.sources && msg.sources.length > 0 && (
                            <div className="mt-4 pt-3 border-t border-zinc-200/70 dark:border-zinc-800">
                              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                                Rujukan Dokumentasi Rasmi:
                              </p>
                              <div className="flex flex-wrap gap-x-4 gap-y-1">
                                {msg.sources.map((src) => (
                                  <a
                                    key={src.url}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline truncate max-w-xs"
                                  >
                                    <span className="truncate">{src.title}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Level 4 Server-Authorized Escalation Card ONLY */}
                          {!isUser && msg.escalation && (
                            <EscalationCard escalation={msg.escalation} />
                          )}

                          {!isUser && (
                            <div className="mt-3.5 pt-2.5 border-t border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.content)}
                                className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors py-1"
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                    <span>Disalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Salin jawapan</span>
                                  </>
                                )}
                              </button>

                              {activeConversation && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    aria-label="Jawapan membantu"
                                    title="Masalah selesai / membantu"
                                    onClick={() =>
                                      handleMessageFeedback(
                                        activeConversation.id,
                                        msg.id,
                                        'helpful'
                                      )
                                    }
                                    className={`p-1.5 rounded-md transition-colors ${
                                      msg.feedback === 'helpful'
                                        ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                                        : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                                    }`}
                                  >
                                    <ThumbsUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Perlukan cara alternatif"
                                    title="Belum selesai / perlukan alternatif"
                                    onClick={() =>
                                      handleMessageFeedback(
                                        activeConversation.id,
                                        msg.id,
                                        'not_helpful'
                                      )
                                    }
                                    className={`p-1.5 rounded-md transition-colors ${
                                      msg.feedback === 'not_helpful'
                                        ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50'
                                        : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                                    }`}
                                  >
                                    <ThumbsDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Contextual Follow-Up Suggestions */}
                        {isLatestAssistant &&
                          !isSending &&
                          !msg.escalation &&
                          msg.followUpSuggestions &&
                          msg.followUpSuggestions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {msg.followUpSuggestions.map((suggestion) => (
                                <button
                                  key={suggestion}
                                  type="button"
                                  onClick={() => sendMessage(suggestion)}
                                  className="px-3.5 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left"
                                >
                                  {suggestion}
                                </button>
                              ))}
                            </div>
                          )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Real-time Typing Indicator */}
                {isSending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-5 py-3.5 flex items-center gap-3">
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        AiDigita Support sedang menyemak & menaip
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:-0.3s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:-0.15s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" />
                      </span>
                    </div>
                  </div>
                )}

                {/* Gated Customer Satisfaction (CSAT) — Only shown when resolved or ending */}
                {shouldShowCsat && activeConversation && (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4">
                    {activeConversation.satisfactionRating ? (
                      <div className="flex items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400">
                        <span>
                          Terima kasih! Penilaian anda ({activeConversation.satisfactionRating}/5) telah direkodkan.
                        </span>
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= (activeConversation.satisfactionRating || 0)
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-zinc-300 dark:text-zinc-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            Masalah selesai? Bagaimana pengalaman bantuan hari ini?
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Penilaian anda membantu kami menambah baik sokongan AiDigita.
                          </p>
                        </div>

                        <div className="flex flex-col sm:items-end gap-2">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                disabled={submittingRating}
                                onMouseEnter={() => setHoverStar(star)}
                                onMouseLeave={() => setHoverStar(0)}
                                onClick={() => handleSubmitRating(star)}
                                aria-label={`Beri ${star} bintang`}
                                className="p-1 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              >
                                <Star
                                  className={`w-5 h-5 transition-colors ${
                                    star <= hoverStar
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-zinc-300 dark:text-zinc-600'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={ratingComment}
                            onChange={(e) => setRatingComment(e.target.value)}
                            placeholder="Komen ringkas (pilihan) sebelum pilih bintang"
                            className="w-full sm:w-64 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Composer Dock */}
        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 sm:px-8 py-3">
          <div className="max-w-4xl mx-auto">
            {chatError && (
              <div className="mb-2.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                <span>{chatError}</span>
                <button
                  type="button"
                  onClick={() => setChatError(null)}
                  className="text-red-500 hover:text-red-800 dark:hover:text-red-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {attachment && (
              <div className="mb-2.5 inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                <img
                  src={attachment.dataUrl}
                  alt={attachment.name}
                  className="w-8 h-8 rounded object-cover"
                />
                <span className="text-xs text-zinc-700 dark:text-zinc-300 max-w-44 truncate">
                  {attachment.name}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove screenshot"
                  className="p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div
              className="flex items-end gap-2 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-2 focus-within:border-blue-600 dark:focus-within:border-blue-500 transition-colors"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) processImageFile(file);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processImageFile(file);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Muat naik screenshot atau gambar"
                aria-label="Muat naik screenshot"
                className="p-2.5 rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors shrink-0"
              >
                <ImagePlus className="w-5 h-5" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
                }}
                onPaste={(e) => {
                  const item = Array.from(e.clipboardData.items).find((i) =>
                    i.type.startsWith('image/')
                  );
                  if (item) {
                    const file = item.getAsFile();
                    if (file) processImageFile(file);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Terangkan masalah anda atau muat naik screenshot error di sini..."
                className="flex-1 bg-transparent resize-none border-0 py-2 px-1 text-[15px] text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none max-h-36"
              />

              <button
                type="button"
                disabled={isSending || (!inputText.trim() && !attachment)}
                onClick={() => sendMessage()}
                aria-label="Hantar mesej"
                className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-300 dark:disabled:bg-zinc-800 text-white disabled:text-zinc-500 transition-colors shrink-0"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            </div>

            <p className="mt-2 text-[11px] text-center text-zinc-400 dark:text-zinc-500">
              Jangan kongsi kata laluan, kod OTP, API secret atau maklumat bank.{' '}
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="underline hover:text-zinc-700 dark:hover:text-zinc-300"
              >
                Notis Privasi
              </button>
            </p>
          </div>
        </div>
      </main>

      {zoomedImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setZoomedImageUrl(null)}
        >
          <button
            type="button"
            aria-label="Close image preview"
            onClick={() => setZoomedImageUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomedImageUrl}
            alt="Screenshot penuh"
            className="max-w-full max-h-[90vh] rounded-xl object-contain"
          />
        </div>
      )}

      <PrivacyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        onClearAllHistory={handleClearAllHistory}
        conversationCount={conversations.length}
      />
    </div>
  );
}
