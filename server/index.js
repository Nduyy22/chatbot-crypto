import { GoogleGenAI } from "@google/genai";
import'dotenv/config'
import express from "express";
import multer from 'multer';
import cors from 'cors';

const app = express();
const upload = multer();
const port = 3005;
const model = "gemini-2.5-flash-lite";

if (!process.env.GEMINI_API_KEY) {
  console.error("FATAL: GEMINI_API_KEY environment variable is not set. Exiting.");
  process.exit(1);
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

app.use(express.json());
app.use(cors());

app.get('/', (req, res) => {
  res.send('Hai enuy')
})

app.post('/generate-text', async (req, res) => {
  try {
    const {prompt} = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ message: 'A non-empty "prompt" string is required.' });
    }

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
    });

    res.status(200).json({ result: response.text });
  } catch (error) {
    console.error("Error in /generate-text:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
});

app.post('/generate-from-file',
  upload.single('file'),
  async (req, res) => {
  try {
    const {prompt} = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ message: 'A non-empty "prompt" string is required.' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'A file upload is required.' });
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
          }
        }
      ],
    });

    res.status(200).json({ result: response.text });
  } catch (error) {
    console.error("Error in /generate-from-file:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
})

app.post ('/api/chat', async (req, res) => {
  try {
    const {conversation} = req.body;

    if (!Array.isArray(conversation)) {
      return res.status(400).json({ message: 'The "conversation" field must be an array.' });
    }
    if (conversation.length < 1) {
      return res.status(400).json({ message: 'The "conversation" array must contain at least one message.' });
    }

    for (let i = 0; i < conversation.length; i++) {
      const msg = conversation[i];
      if (!msg.role || typeof msg.role !== 'string') {
        return res.status(400).json({
          message: `Message at index ${i} is missing a valid "role" string.`
        });
      }
      if (!msg.text || typeof msg.text !== 'string') {
        return res.status(400).json({
          message: `Message at index ${i} is missing a valid "text" string.`
        });
      }
    }

    const context = conversation.map(({role, text}) => ({
      role,
      parts: [{text}],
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
`
      }
    });

    res.status(200).json({ result: response.text });
  } catch (error) {
    console.error("Error in /api/chat:", error);
    res.status(500).json({ message: "An internal server error occurred." });
  }
});


const server = app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`FATAL: Port ${port} is already in use.`);
  } else {
    console.error("FATAL: Server failed to start:", err);
  }
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});
