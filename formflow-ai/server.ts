import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const LANGUAGE_NAMES: Record<string, string> = {
  'en-IN': 'Simple Indian English (clear everyday words)',
  'hi-IN': 'Hindi (everyday conversational Hindi in Devanagari script)',
  'mr-IN': 'Marathi (everyday conversational Marathi in Devanagari script)',
  'ta-IN': 'Tamil (everyday conversational Tamil in Tamil script)',
};

function getAiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getLanguageDescription(code?: string): string {
  return LANGUAGE_NAMES[code || 'en-IN'] || LANGUAGE_NAMES['en-IN'];
}

function stripDataUrlPrefix(base64OrDataUrl: string): {
  data: string;
  detectedMime?: string;
} {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(base64OrDataUrl);
  if (match) {
    return { detectedMime: match[1], data: match[2] };
  }
  return { data: base64OrDataUrl };
}

function extractCleanErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Request failed.');
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message.split('\n')[0];
    }
  } catch {
    // not JSON
  }
  return raw.split('\n')[0];
}

async function generateJsonWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    schema: Record<string, unknown>;
  }
): Promise<Record<string, unknown>> {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-3.1-flash-lite'];
  let lastError: unknown;

  for (let attempt = 0; attempt < models.length; attempt++) {
    const model = models[attempt];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          thinkingConfig: {
            thinkingLevel:
              model === 'gemini-3.1-flash-lite'
                ? ThinkingLevel.MINIMAL
                : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: params.schema,
        },
      });
      return JSON.parse(response.text || '{}') as Record<string, unknown>;
    } catch (err) {
      lastError = err;
      const rawLower = (
        err instanceof Error ? err.message : String(err || '')
      ).toLowerCase();
      const isRetryable =
        rawLower.includes('503') ||
        rawLower.includes('unavailable') ||
        rawLower.includes('high demand') ||
        rawLower.includes('429') ||
        rawLower.includes('quota') ||
        rawLower.includes('exceeded') ||
        rawLower.includes('resource_exhausted');
      if (!isRetryable || attempt === models.length - 1) {
        throw new Error(extractCleanErrorMessage(err));
      }
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }

  throw new Error(extractCleanErrorMessage(lastError));
}

async function startServer() {
  const app = express();
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/analyze-form', async (req, res) => {
    try {
      const { imageBase64, mimeType, language } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        language?: string;
      };

      if (!imageBase64) {
        res.status(400).json({ error: 'Missing form image or PDF data.' });
        return;
      }

      const ai = getAiClient();
      const { data, detectedMime } = stripDataUrlPrefix(imageBase64);
      const effectiveMime = mimeType || detectedMime || 'image/jpeg';
      const langDesc = getLanguageDescription(language);

      const parsed = await generateJsonWithFallback(ai, {
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: effectiveMime,
                data,
              },
            },
            {
              text: `Analyze this uploaded form document. Respond in ${langDesc}.
Return JSON with:
1. formTitle: short title of the form (e.g., "Bank KYC Form").
2. summarySpoken: STRICTLY 7 to 12 words telling the user what this form is and to tap any spot for voice help.
3. englishFallbackSpoken: STRICTLY 7 to 12 words in simple English with the same meaning.
4. problemPromptSpoken: STRICTLY 7 to 12 words inviting the user to mark any confusing spot on the form.
5. summaryDetailed: 2 to 3 helpful sentences explaining the form's sections and required documents for the written chat drawer.
6. suggestedCopyValue: one helpful formatted example value if clearly applicable (otherwise empty string).`,
            },
          ],
        },
        schema: {
          type: Type.OBJECT,
          properties: {
            formTitle: { type: Type.STRING },
            summarySpoken: { type: Type.STRING },
            englishFallbackSpoken: { type: Type.STRING },
            problemPromptSpoken: { type: Type.STRING },
            summaryDetailed: { type: Type.STRING },
            suggestedCopyValue: { type: Type.STRING },
          },
          required: [
            'formTitle',
            'summarySpoken',
            'englishFallbackSpoken',
            'problemPromptSpoken',
            'summaryDetailed',
          ],
        },
      });

      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err);
      console.error('Analyze form error:', message);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/analyze-pin', async (req, res) => {
    try {
      const { imageBase64, mimeType, xPercent, yPercent, pinMode, language } =
        req.body as {
          imageBase64?: string;
          mimeType?: string;
          xPercent?: number;
          yPercent?: number;
          pinMode?: 'inspect' | 'problem';
          language?: string;
        };

      if (!imageBase64 || typeof xPercent !== 'number' || typeof yPercent !== 'number') {
        res.status(400).json({ error: 'Missing image data or tap coordinates.' });
        return;
      }

      const ai = getAiClient();
      const { data, detectedMime } = stripDataUrlPrefix(imageBase64);
      const effectiveMime = mimeType || detectedMime || 'image/jpeg';
      const langDesc = getLanguageDescription(language);
      const isProblem = pinMode === 'problem';

      const parsed = await generateJsonWithFallback(ai, {
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: effectiveMime,
                data,
              },
            },
            {
              text: `The user tapped on this form image at normalized coordinates X=${xPercent.toFixed(1)}% from left, Y=${yPercent.toFixed(1)}% from top.
Mode: ${isProblem ? 'PROBLEM MARKING (the user is stuck or confused at this spot and wants a quick solution)' : 'INSPECT FIELD (explain what to write at this spot)'}.
Language: ${langDesc}.

Look carefully at what field, label, box, or instruction is around (${xPercent.toFixed(1)}%, ${yPercent.toFixed(1)}%) on this image.
Return JSON with:
1. fieldLabel: concise name of the field or section near that tap point.
2. spokenText: STRICTLY 5 to 12 words in ${langDesc} — direct, actionable ${isProblem ? 'solution' : 'instruction'} to speak aloud immediately.
3. englishFallbackSpoken: STRICTLY 5 to 12 words in Simple English with the exact same instruction/solution.
4. detailedText: 2 to 3 clear sentences in ${langDesc} explaining how to fill this spot or solve the issue, for the written drawer.
5. copyValue: a realistic ready-to-paste formatted example value for this field (e.g. "05/08/1992" or "INDB0000104"), or empty string if none applies.`,
            },
          ],
        },
        schema: {
          type: Type.OBJECT,
          properties: {
            fieldLabel: { type: Type.STRING },
            spokenText: { type: Type.STRING },
            englishFallbackSpoken: { type: Type.STRING },
            detailedText: { type: Type.STRING },
            copyValue: { type: Type.STRING },
          },
          required: [
            'fieldLabel',
            'spokenText',
            'englishFallbackSpoken',
            'detailedText',
          ],
        },
      });

      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err);
      console.error('Analyze pin error:', message);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const { message, language, formContext, history } = req.body as {
        message?: string;
        language?: string;
        formContext?: string;
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      };

      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const ai = getAiClient();
      const langDesc = getLanguageDescription(language);
      const recentHistory = (history || [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
        .join('\n');

      const parsed = await generateJsonWithFallback(ai, {
        contents: `Form Context: ${formContext || 'General paper or digital form assistance.'}
Recent conversation:
${recentHistory || '(none)'}

User question: ${message}

Respond in ${langDesc}. Return JSON with:
1. spokenText: short 6 to 14 word spoken answer in ${langDesc}.
2. englishFallbackSpoken: short 6 to 14 word Simple English answer.
3. detailedText: clear, helpful written answer in ${langDesc} (2 to 4 sentences).
4. copyValue: optional ready-to-paste value/format if helpful (otherwise empty string).`,
        schema: {
          type: Type.OBJECT,
          properties: {
            spokenText: { type: Type.STRING },
            englishFallbackSpoken: { type: Type.STRING },
            detailedText: { type: Type.STRING },
            copyValue: { type: Type.STRING },
          },
          required: ['spokenText', 'englishFallbackSpoken', 'detailedText'],
        },
      });

      res.json(parsed);
    } catch (err) {
      const message = extractCleanErrorMessage(err);
      console.error('Chat error:', message);
      res.status(500).json({ error: message });
    }
  });

  const server = http.createServer(app);

  // Real-time Gemini Live voice bridge for Outside-the-App Mode & Live Voice Ask
  const wss = new WebSocketServer({ server, path: '/api/live' });
  wss.on('error', (err) => {
    console.error('WebSocketServer error:', err.message);
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const url = new URL(req.url || '/api/live', `http://${req.headers.host || 'localhost'}`);
    const langCode = url.searchParams.get('lang') || 'en-IN';
    const langDesc = getLanguageDescription(langCode);

    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosed = false;

    clientWs.on('error', () => {
      isClosed = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
    });

    const connectLive = async (apiVersion: string) => {
      const ai = getAiClient(apiVersion);
      return ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
          systemInstruction: `You are FormFlow AI, a calm, friendly voice-only form-filling assistant helping someone fill out another app or physical paper form on their phone.
Speak ONLY in ${langDesc}.
Keep every spoken answer very short, practical, and easy to follow (under 20 words when possible).
Never mention markdown, formatting, or visual UI—only clear spoken steps.`,
        },
        callbacks: {
          onopen: () => {
            // Wait for connectLive() promise to assign `session` before notifying client
          },
          onmessage: (message: LiveServerMessage) => {
            if (isClosed || clientWs.readyState !== clientWs.OPEN) return;

            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({ type: 'audio', audio: part.inlineData.data })
                );
              }
            }
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }
            if (message.serverContent?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turnComplete' }));
            }
          },
          onerror: (err: unknown) => {
            const evt = err as { message?: string; error?: { message?: string } };
            const msg = evt?.error?.message || evt?.message || 'Live session error.';
            console.error('Gemini Live onerror:', msg);
            if (!isClosed && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ type: 'error', error: msg }));
            }
          },
          onclose: (ev: unknown) => {
            const closeEvt = ev as { code?: number; reason?: string };
            if (closeEvt?.code && closeEvt.code !== 1000 && closeEvt.code !== 1005) {
              console.warn('Gemini Live closed:', closeEvt.code, closeEvt.reason || '');
            }
            if (!isClosed && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ type: 'closed' }));
            }
          },
        },
      });
    };

    try {
      try {
        session = await connectLive('v1beta');
      } catch {
        session = await connectLive('v1alpha');
      }
      if (!isClosed && clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ type: 'ready', lang: langCode }));
      }
    } catch (err) {
      const msg = extractCleanErrorMessage(err);
      console.error('Gemini Live connect failed:', msg);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', error: msg }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session || isClosed) return;
      try {
        const payload = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
        };
        if (payload.audio) {
          session.sendRealtimeInput({
            audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (payload.text) {
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: payload.text }] }],
            turnComplete: true,
          });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const msg = extractCleanErrorMessage(err);
        const status =
          typeof (err as { status?: number })?.status === 'number'
            ? (err as { status: number }).status
            : 500;
        res.status(status).json({ error: msg });
        return;
      }
      next(err);
    }
  );

  const distPath = path.resolve(__dirname, 'dist');
  const useViteDev = process.env.NODE_ENV !== 'production';

  if (useViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FormFlow AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
