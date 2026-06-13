import { GoogleGenAI } from '@google/genai';
import 'dotenv/config';

export const model = 'gemini-2.5-flash-lite';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});
