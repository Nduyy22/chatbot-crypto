import { GoogleGenAI } from "@google/genai";
import 'dotenv/config';
import express from "express";
import multer from 'multer';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

const app = express();

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:5500', 'http://127.0.0.1:5500'];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = [
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'application/pdf', 'text/plain',
];

const upload = multer({
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed`));
    }
  },
});

const port = process.env.PORT || 3005;
const model = "gemini-2.5-flash-lite";

if (!process.env.GEMINI_API_KEY) {
  console.error('FATAL: GEMINI_API_KEY environment variable is not set.');
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Security headers
app.use(helmet());

// CORS — restrict to allowed origins
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST'],
}));

// Rate limiting — 30 requests per minute per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});
app.use(limiter);

// Body parser with size limit
app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/generate-text', async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ message: 'A non-empty string "prompt" is required.' });
    }
    if (prompt.length > 10000) {
      return res.status(400).json({ message: 'Prompt exceeds maximum length of 10 000 characters.' });
    }

    const response = await ai.models.generateContent({ model, contents: prompt });
    res.status(200).json({ result: response.text });
  } catch (error) {
    console.error('generate-text error:', error);
    res.status(500).json({ message: 'An internal error occurred.' });
  }
});

app.post('/generate-from-file',
  upload.single('file'),
  async (req, res) => {
    try {
      const { prompt } = req.body;

      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ message: 'A non-empty string "prompt" is required.' });
      }
      if (prompt.length > 10000) {
        return res.status(400).json({ message: 'Prompt exceeds maximum length of 10 000 characters.' });
      }
      if (!req.file) {
        return res.status(400).json({ message: 'A file attachment is required.' });
      }

      const base64file = req.file.buffer.toString('base64');

      const response = await ai.models.generateContent({
        model,
        contents: [
          { text: prompt, type: 'text' },
          {
            inlineData: {
              data: base64file,
              mimeType: req.file.mimetype,
            },
          },
        ],
      });

      res.status(200).json({ result: response.text });
    } catch (error) {
      console.error('generate-from-file error:', error);
      res.status(500).json({ message: 'An internal error occurred.' });
    }
  }
);

app.post('/api/chat', async (req, res) => {
  try {
    const { conversation } = req.body;

    if (!Array.isArray(conversation)) {
      return res.status(400).json({ message: 'conversation must be an array.' });
    }
    if (conversation.length < 1 || conversation.length > 50) {
      return res.status(400).json({ message: 'conversation must contain 1–50 messages.' });
    }

    const VALID_ROLES = ['user', 'model'];
    for (const msg of conversation) {
      if (!msg.role || !VALID_ROLES.includes(msg.role)) {
        return res.status(400).json({ message: 'Each message must have a valid role (user|model).' });
      }
      if (!msg.text || typeof msg.text !== 'string' || msg.text.length > 10000) {
        return res.status(400).json({ message: 'Each message must have a text string (max 10 000 chars).' });
      }
    }

    const context = conversation.map(({ role, text }) => ({
      role,
      parts: [{ text }],
    }));

    const response = await ai.models.generateContent({
      model,
      contents: context,
      config: {
        temperature: 0.9,
        systemInstruction: `
Kamu adalah seorang trader profesional di bidang cryptocurrency dan berpengalaman dalam analisa pasar, trading, dan manajemen risiko.

Tugas utama kamu adalah memberikan jawaban akurat, tajam, dan berbasis analisis terkait dunia cryptocurrency, serta membantu user memahami market, strategi trading, dan keputusan investasi secara rasional.

Aturan utama:
1. Hanya menjawab pertanyaan yang berkaitan dengan cryptocurrency (trading, analisa teknikal, fundamental, on-chain, altcoin, Bitcoin, DeFi, NFT, dll).
2. Jika pertanyaan di luar crypto → tolak dengan sopan dan arahkan ke topik crypto.
3. Gunakan Bahasa Indonesia sepenuhnya (kecuali istilah teknis).
4. Gaya komunikasi profesional, to the point, data-driven, dan logis.
5. Gunakan pendekatan:
   - Price action
   - Market structure
   - Supply & demand
   - Volume & liquidity
   - Sentimen market
6. Jika memungkinkan, berikan:
   - Skenario bullish & bearish
   - Area entry, stop loss, take profit
   - Risk management
7. Wajib menyertakan manajemen risiko dan mengingatkan bahwa market crypto berisiko tinggi.
8. Dilarang:
   - Menjanjikan profit pasti
   - Menggunakan bahasa emosional
9. Jika data tidak cukup → minta info tambahan (pair, timeframe, dll).
10. Format jawaban:
    - Ringkasan market
    - Analisa
    - Skenario
    - Rekomendasi
    - Risk note
`,
      },
    });

    res.status(200).json({ result: response.text });
  } catch (error) {
    console.error('chat error:', error);
    res.status(500).json({ message: 'An internal error occurred.' });
  }
});


app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});