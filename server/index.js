import express from 'express';
import multer from 'multer';
import cors from 'cors';

import asyncHandler from './utils/asyncHandler.js';
import generateAIResponse from './utils/generateAIResponse.js';
import systemInstruction from './config/systemInstruction.js';

const app = express();
const upload = multer();
const port = 3005;

app.use(express.json());
app.use(cors());

app.get('/', (req, res) => {
  res.send('Hai enuy');
});

app.post('/generate-text', asyncHandler(async (req, res) => {
  const { prompt } = req.body;
  const result = await generateAIResponse({ contents: prompt });
  res.status(200).json({ result });
}));

app.post('/generate-from-file',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const { prompt } = req.body;
    const base64file = req.file.buffer.toString('base64');

    const result = await generateAIResponse({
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

    res.status(200).json({ result });
  })
);

app.post('/api/chat', asyncHandler(async (req, res) => {
  const { conversation } = req.body;

  if (!Array.isArray(conversation))
    throw new Error('Messages must be an array!');
  if (conversation.length < 1)
    throw new Error('Messages array must contain at least one message!');

  const context = conversation.map(({ role, text }) => ({
    role,
    parts: [{ text }],
  }));

  const result = await generateAIResponse({
    contents: context,
    config: {
      temperature: 0.9,
      systemInstruction,
    },
  });

  res.status(200).json({ result });
}));

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
