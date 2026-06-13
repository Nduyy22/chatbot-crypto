import { ai, model } from '../config/ai.js';

/**
 * Generates content via the Gemini AI model and returns the text response.
 *
 * @param {object} options - Options passed to ai.models.generateContent
 * @param {Array|string} options.contents - The prompt contents
 * @param {object} [options.config] - Optional generation config (temperature, systemInstruction, etc.)
 * @returns {Promise<string>} The generated text
 */
async function generateAIResponse({ contents, config }) {
  const response = await ai.models.generateContent({
    model,
    contents,
    ...(config && { config }),
  });
  return response.text;
}

export default generateAIResponse;
