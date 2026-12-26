import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { ViteDevServer } from 'vite';
import { createRateLimiter } from './server/auth.ts';
import { retrieveKnowledgeContext } from './server/rag.ts';
import { readStore, updateStore } from './server/store.ts';
import type { SupportConversation, SupportMessage } from './src/types/support.ts';

function resolveBindAddress(): { port: number; host: string } {
  const args = process.argv.slice(2);
  const envPort =
    process.env.NODE_ENV === 'production'
      ? Number(process.env.PORT)
      : process.env.PORT && process.env.PORT !== process.env.NGINX_PORT
        ? Number(process.env.PORT)
        : Number(process.env.DEFAULT_APP_PORT);
  let port = envPort || 3000;
  let host = process.env.HOST || '0.0.0.0';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if ((arg === '--port' || arg === '-p') && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
      i++;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
        port = parsed;
      }
    } else if (arg === '--host' && args[i + 1]) {
      host = args[i + 1];
      i++;
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    }
  }

  return { port, host };
}

const VISITOR_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;
const DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function getVisitorId(req: express.Request): string | null {
  const raw = req.headers['x-visitor-id'];
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || !VISITOR_ID_REGEX.test(val)) return null;
  return val;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  const chatLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 25,
    keyPrefix: 'chat',
  });
  const generalLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 90,
    keyPrefix: 'api',
  });

  app.use('/api', generalLimiter);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public configuration (strictly excludes founder WhatsApp, system prompts, and internal rules)
  app.get('/api/public-config', (_req, res) => {
    res.json({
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
    });
  });

  // Visitor Conversations CRUD
  app.get('/api/conversations', (req, res) => {
    const visitorId = getVisitorId(req);
    if (!visitorId) {
      res.status(400).json({ error: 'Valid visitor session header required.' });
      return;
    }
    const store = readStore();
    const list = store.conversations
      .filter((c) => c.visitorId === visitorId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ conversations: list });
  });

  app.post('/api/conversations', (req, res) => {
    const visitorId = getVisitorId(req);
    if (!visitorId) {
      res.status(400).json({ error: 'Valid visitor session header required.' });
      return;
    }
    const now = new Date().toISOString();
    const conv: SupportConversation = {
      id: `conv_${crypto.randomBytes(6).toString('hex')}`,
      visitorId,
      title: 'Perbualan Baharu',
      topic: 'Cara mula belajar',
      status: 'active',
      failedAttempts: 0,
      attemptedSolutions: [],
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    updateStore((draft) => {
      draft.conversations.unshift(conv);
    });
    res.status(201).json({ conversation: conv });
  });

  app.delete('/api/conversations/:id', (req, res) => {
    const visitorId = getVisitorId(req);
    const id = req.params.id;
    if (!visitorId || !DOC_ID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid request parameters.' });
      return;
    }
    let deleted = false;
    updateStore((draft) => {
      const idx = draft.conversations.findIndex((c) => c.id === id && c.visitorId === visitorId);
      if (idx !== -1) {
        draft.conversations.splice(idx, 1);
        deleted = true;
      }
    });
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/conversations', (req, res) => {
    const visitorId = getVisitorId(req);
    if (!visitorId) {
      res.status(400).json({ error: 'Valid visitor session header required.' });
      return;
    }
    updateStore((draft) => {
      draft.conversations = draft.conversations.filter((c) => c.visitorId !== visitorId);
    });
    res.json({ ok: true });
  });

  app.post('/api/conversations/:id/rate', (req, res) => {
    const visitorId = getVisitorId(req);
    const id = req.params.id;
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    if (
      !visitorId ||
      !DOC_ID_REGEX.test(id) ||
      typeof rating !== 'number' ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }

    let updatedConv: SupportConversation | null = null;
    updateStore((draft) => {
      const conv = draft.conversations.find((c) => c.id === id && c.visitorId === visitorId);
      if (conv) {
        conv.satisfactionRating = rating;
        conv.feedbackComment = typeof comment === 'string' ? comment.trim().slice(0, 1000) : '';
        if (conv.status === 'active' && rating >= 4) {
          conv.status = 'resolved';
        }
        conv.updatedAt = new Date().toISOString();
        updatedConv = conv;
      }
    });

    if (!updatedConv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ conversation: updatedConv });
  });

  app.post('/api/conversations/:id/messages/:msgId/feedback', (req, res) => {
    const visitorId = getVisitorId(req);
    const { id, msgId } = req.params;
    const { feedback } = req.body as { feedback?: 'helpful' | 'not_helpful' };
    if (
      !visitorId ||
      !DOC_ID_REGEX.test(id) ||
      !DOC_ID_REGEX.test(msgId) ||
      (feedback !== 'helpful' && feedback !== 'not_helpful')
    ) {
      res.status(400).json({ error: 'Invalid feedback payload.' });
      return;
    }

    let found = false;
    let updatedStatus: SupportConversation['status'] = 'active';

    updateStore((draft) => {
      const conv = draft.conversations.find((c) => c.id === id && c.visitorId === visitorId);
      if (!conv) return;
      const msg = conv.messages.find((m) => m.id === msgId && m.role === 'assistant');
      if (!msg) return;
      msg.feedback = feedback;
      if (feedback === 'not_helpful') {
        conv.failedAttempts += 1;
      } else if (conv.status === 'active') {
        conv.status = 'resolved';
      }
      updatedStatus = conv.status;
      conv.updatedAt = new Date().toISOString();
      found = true;
    });

    if (!found) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json({ ok: true, status: updatedStatus });
  });

  // Main Multimodal AI Support Chat Endpoint (AI-First + Google Search Grounding + Level 1-4 Server Escalation)
  app.post('/api/chat', chatLimiter, async (req, res) => {
    const visitorId = getVisitorId(req);
    if (!visitorId) {
      res.status(400).json({ error: 'Valid visitor session header required.' });
      return;
    }

    const { conversationId, message, imageDataUrl } = req.body as {
      conversationId?: string;
      message?: string;
      imageDataUrl?: string;
    };

    const cleanMessage = typeof message === 'string' ? message.trim() : '';
    if (!cleanMessage && !imageDataUrl) {
      res.status(400).json({ error: 'Please enter a message or upload a screenshot.' });
      return;
    }
    if (cleanMessage.length > 5000) {
      res.status(400).json({ error: 'Message exceeds maximum allowed length (5,000 characters).' });
      return;
    }

    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;

    if (imageDataUrl) {
      const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        imageDataUrl
      );
      if (!match) {
        res.status(400).json({
          error: 'Unsupported image format. Please upload PNG, JPEG, or WEBP screenshots only.',
        });
        return;
      }
      imageMimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      imageBase64 = match[2];
      if (imageBase64.length > 7_000_000) {
        res.status(400).json({ error: 'Screenshot file size is too large (max ~5MB).' });
        return;
      }
    }

    const store = readStore();
    let conversation = conversationId
      ? store.conversations.find((c) => c.id === conversationId && c.visitorId === visitorId)
      : undefined;

    if (!conversation) {
      const now = new Date().toISOString();
      conversation = {
        id: `conv_${crypto.randomBytes(6).toString('hex')}`,
        visitorId,
        title: cleanMessage ? cleanMessage.slice(0, 64) : 'Analisis Screenshot',
        topic: 'Cara mula belajar',
        status: 'active',
        failedAttempts: 0,
        attemptedSolutions: [],
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
    }

    const retrieved = retrieveKnowledgeContext(
      cleanMessage || 'screenshot error technical support',
      store.knowledgeBase,
      store.faqs
    );

    try {
      const { generateSupportResponse } = await import('./server/gemini.ts');
      const aiResult = await generateSupportResponse({
        userMessage: cleanMessage,
        history: conversation.messages,
        imageBase64,
        imageMimeType,
        failedAttempts: conversation.failedAttempts,
        attemptedSolutions: conversation.attemptedSolutions || [],
        settings: store.settings,
        retrieved,
      });

      const userNow = new Date().toISOString();
      const userMsg: SupportMessage = {
        id: `msg_${crypto.randomBytes(6).toString('hex')}`,
        role: 'user',
        content: cleanMessage || '[Screenshot dimuat naik]',
        imageDataUrl: imageDataUrl || undefined,
        imageMimeType: imageMimeType || undefined,
        createdAt: userNow,
      };

      const assistantNow = new Date().toISOString();
      const assistantMsg: SupportMessage = {
        id: `msg_${crypto.randomBytes(6).toString('hex')}`,
        role: 'assistant',
        content: aiResult.reply,
        sources: aiResult.sources,
        followUpSuggestions: aiResult.followUpSuggestions,
        escalation: aiResult.escalation,
        feedback: null,
        createdAt: assistantNow,
      };

      let savedConversation: SupportConversation | undefined;

      updateStore((draft) => {
        let target = draft.conversations.find(
          (c) => c.id === conversation!.id && c.visitorId === visitorId
        );
        if (!target) {
          target = {
            ...conversation!,
            attemptedSolutions: [],
            messages: [],
          };
          draft.conversations.unshift(target);
        }

        if (target.messages.length === 0 && cleanMessage) {
          target.title = cleanMessage.length > 58 ? `${cleanMessage.slice(0, 58)}...` : cleanMessage;
        }

        target.messages.push(userMsg, assistantMsg);
        target.topic = aiResult.topic;
        target.updatedAt = assistantNow;
        if (aiResult.attemptedSolutionLabel) {
          target.attemptedSolutions = [
            ...(target.attemptedSolutions || []),
            aiResult.attemptedSolutionLabel,
          ].slice(-12);
        }

        if (aiResult.escalation) {
          target.status = 'escalated';
        } else if (aiResult.isResolvedOrEnding && target.status === 'active') {
          target.status = 'resolved';
        }

        savedConversation = target;
      });

      res.json({
        conversation: savedConversation,
        assistantMessage: assistantMsg,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate AI response.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 502;
      res.status(status).json({ error: msg });
    }
  });

  // Explicitly deny all removed administrative endpoints
  app.all('/api/admin*', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  // Vite Dev Middleware or Static Production Build
  let viteInstance: ViteDevServer | null = null;
  let vitePromise: Promise<ViteDevServer> | null = null;

  const getVite = (): Promise<ViteDevServer> => {
    if (!vitePromise) {
      vitePromise = (async () => {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            hmr: false,
            ws: false,
            watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
          },
          appType: 'spa',
        });
        viteInstance = vite;
        return vite;
      })().catch((err) => {
        vitePromise = null;
        throw err;
      });
    }
    return vitePromise;
  };

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.use(async (req, res, next) => {
      try {
        const vite = await getVite();
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });

    app.get('*', async (req, res, next) => {
      try {
        const vite = await getVite();
        const htmlPath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(htmlPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        if (viteInstance && e instanceof Error) {
          viteInstance.ssrFixStacktrace(e);
        }
        next(e);
      }
    });
  }

  const { port, host } = resolveBindAddress();
  const server = app.listen(port, host, () => {
    console.log(`AiDigita Support server running on http://localhost:${port} (bound ${host}:${port})`);
    if (process.env.NODE_ENV !== 'production') {
      // Begin warming up Vite middleware immediately after port 3000 is open
      getVite().catch((err) => {
        console.error('Vite middleware warmup failed (will retry on request):', err);
      });
    }
  });

  server.on('error', (err) => {
    console.error('HTTP server failed to bind:', err);
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceExit = setTimeout(() => process.exit(0), 1500);
    forceExit.unref();
    try {
      server.close();
      server.closeAllConnections?.();
      if (viteInstance) {
        await viteInstance.close().catch(() => {});
      }
    } finally {
      process.exit(0);
    }
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
