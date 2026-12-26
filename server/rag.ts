import type { FaqEntry, KnowledgeEntry } from '../src/types/support.ts';

const SYNONYM_GROUPS: string[][] = [
  ['supermetrics', 'connector', 'data source', 'sync', 'sambung', 'tarik data', 'jambatan'],
  ['meta', 'facebook', 'fb', 'ig', 'instagram', 'pixel', 'capi', 'cbo', '1-1-4', 'broad', 'whatsapp ads'],
  ['tiktok', 'gmv', 'live gmv', 'gmv max', 'ttam', 'tofu', 'mofu', 'bofu', '1-1-5', 'tiktok shop'],
  ['chatgpt', 'gpt', 'prompt', 'master prompt', 'ai ads marketer', 'ai ads manager', 'otak', 'onboarding', '9-step'],
  ['akses', 'access', 'login', 'masuk', 'log masuk', 'akaun', 'account'],
  ['bayar', 'bayaran', 'payment', 'billing', 'refund', 'harga', 'price', 'yuran', 'rm39', 'rm59', 'rm199', 'bonus', 'lifetime'],
  ['mula', 'start', 'beginner', 'baru', 'kosong', 'basic', 'asas', 'zero', 'part 1', 'part 2', 'part 3', 'part 4', 'silibus'],
  ['roas', 'cpa', 'cpl', 'ctr', 'cpc', 'cpm', 'cogs', 'profit', 'untung', 'margin', 'break-even', 'hidden cost', 'closing rate', 'kpi', 'scale', 'scaling', 'bajet', 'budget'],
  ['content', 'creative', 'copywriting', 'pasatb', 'hook', 'headline', 'primary text', 'cta', 'angle'],
  ['automation', 'automasi', 'approval mode', 'auto mode', 'advisory mode', 'stop-loss', 'creative fatigue'],
  ['teknikal', 'error', 'ralat', 'bug', 'screenshot', 'tak boleh', 'gagal', 'failed', 'rejected'],
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s]/gi, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function expandTokens(tokens: string[]): Set<string> {
  const expanded = new Set(tokens);
  for (const token of tokens) {
    for (const group of SYNONYM_GROUPS) {
      if (group.some((term) => term.includes(token) || token.includes(term))) {
        for (const syn of group) {
          for (const sub of tokenize(syn)) {
            expanded.add(sub);
          }
        }
      }
    }
  }
  return expanded;
}

function chunkText(content: string, maxChunkChars = 900): string[] {
  const paragraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return [content.slice(0, maxChunkChars)];

  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if ((current + '\n\n' + para).length <= maxChunkChars) {
      current = current ? `${current}\n\n${para}` : para;
    } else {
      if (current) chunks.push(current);
      if (para.length > maxChunkChars) {
        for (let i = 0; i < para.length; i += maxChunkChars - 100) {
          chunks.push(para.slice(i, i + maxChunkChars));
        }
        current = '';
      } else {
        current = para;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export interface RetrievedKnowledge {
  kbChunks: { title: string; category: string; sourceType: string; excerpt: string; score: number }[];
  matchedFaqs: { question: string; answer: string; category: string; score: number }[];
}

export function retrieveKnowledgeContext(
  query: string,
  knowledgeBase: KnowledgeEntry[],
  faqs: FaqEntry[],
  topKbLimit = 5,
  topFaqLimit = 4
): RetrievedKnowledge {
  const queryTokens = tokenize(query);
  const expandedQuery = expandTokens(queryTokens);
  const lowerQuery = query.toLowerCase();

  const kbCandidates: RetrievedKnowledge['kbChunks'] = [];

  for (const entry of knowledgeBase) {
    if (!entry.isActive) continue;
    const chunks = chunkText(entry.content);
    const titleLower = entry.title.toLowerCase();
    const catLower = entry.category.toLowerCase();

    for (const excerpt of chunks) {
      let score = 0;
      const bodyLower = excerpt.toLowerCase();

      for (const token of expandedQuery) {
        if (titleLower.includes(token)) score += 4;
        if (catLower.includes(token)) score += 3;
        if (entry.keywords.some((kw) => kw.toLowerCase().includes(token))) score += 4;
        if (bodyLower.includes(token)) score += 1.5;
      }

      if (lowerQuery.length >= 4 && bodyLower.includes(lowerQuery)) {
        score += 6;
      }

      if (score > 0) {
        kbCandidates.push({
          title: entry.title,
          category: entry.category,
          sourceType: entry.sourceType,
          excerpt,
          score,
        });
      }
    }
  }

  kbCandidates.sort((a, b) => b.score - a.score);
  const kbChunks = kbCandidates.slice(0, topKbLimit);

  const faqCandidates: RetrievedKnowledge['matchedFaqs'] = [];
  for (const faq of faqs) {
    if (!faq.isActive) continue;
    let score = 0;
    const qLower = faq.question.toLowerCase();
    const aLower = faq.answer.toLowerCase();
    const cLower = faq.category.toLowerCase();

    for (const token of expandedQuery) {
      if (qLower.includes(token)) score += 4;
      if (cLower.includes(token)) score += 2.5;
      if (aLower.includes(token)) score += 1.5;
    }

    if (score > 0) {
      faqCandidates.push({
        question: faq.question,
        answer: faq.answer,
        category: faq.category,
        score,
      });
    }
  }

  faqCandidates.sort((a, b) => b.score - a.score);
  const matchedFaqs = faqCandidates.slice(0, topFaqLimit);

  return { kbChunks, matchedFaqs };
}
