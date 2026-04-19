import { DynamicRetrievalConfigMode, GoogleGenAI } from "@google/genai";
import'dotenv/config'
import express from "express";
import fs from 'fs';
import multer from 'multer';
import cors from 'cors';

const app = express();
const upload = multer();
const port = 3005;
const model = "gemini-2.5-flash-lite";

// The client gets the API key from the environment variable `GEMINI_API_KEY`.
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
    const {prompt} = req.body
      const response = await ai.models.generateContent({
    model,
    contents: prompt,
  });

  res.status(200).json({ result: response.text });
   } catch (error) {
      res.status(500).json({ message : error.message });
    }
});

app.post('/generate-from-file', 
  upload.single('file'),
  async (req, res) => {
  try {
    const {prompt} = req.body;
    const base64file = req.file.buffer.toString('base64')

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
      res.status(500).json({ message : error.message });

  }
})

app.post ('/api/chat', async (req, res) => {
  try {
    const {conversation} = req.body

    if (!Array.isArray(conversation)) 
      throw new Error('Messages must  be an array!')
    if (conversation.length < 1)
      throw new Error('Messages array must contain at least one message!')

    const context = conversation.map(({role, text}) => ({
      role,
      parts: [{text}],
    }))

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
    res.status(500).json({ message : error.message });
  }
});


app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})

// async function main() {
//   const response = await ai.models.generateContent({
//     model: "gemini-2.5-flash-lite",
//     contents: "jadi sekarang indoensia negara terbesar ke berapa?",
//   });
//   console.log(response.text);
// }

// main