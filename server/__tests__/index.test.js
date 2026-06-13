import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// Mock the @google/genai module before importing the app
const mockGenerateContent = vi.fn();
vi.mock('@google/genai', () => {
  class MockGoogleGenAI {
    constructor() {
      this.models = { generateContent: mockGenerateContent };
    }
  }
  return {
    GoogleGenAI: MockGoogleGenAI,
    DynamicRetrievalConfigMode: {},
  };
});

// Set NODE_ENV before importing the app
process.env.NODE_ENV = 'test';

const { app, ai } = await import('../index.js');

describe('GET /', () => {
  it('should return 200 with greeting', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toBe('Hai enuy');
  });
});

describe('POST /generate-text', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return generated text on success', async () => {
    mockGenerateContent.mockResolvedValue({ text: 'Generated response' });

    const res = await request(app)
      .post('/generate-text')
      .send({ prompt: 'What is Bitcoin?' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ result: 'Generated response' });
    expect(mockGenerateContent).toHaveBeenCalledWith({
      model: 'gemini-2.5-flash-lite',
      contents: 'What is Bitcoin?',
    });
  });

  it('should return 500 when AI generation fails', async () => {
    mockGenerateContent.mockRejectedValue(new Error('API quota exceeded'));

    const res = await request(app)
      .post('/generate-text')
      .send({ prompt: 'test' });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'API quota exceeded' });
  });
});

describe('POST /generate-from-file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return generated text from file upload', async () => {
    mockGenerateContent.mockResolvedValue({ text: 'File analysis result' });

    const res = await request(app)
      .post('/generate-from-file')
      .field('prompt', 'Analyze this image')
      .attach('file', Buffer.from('fake-image-data'), {
        filename: 'test.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ result: 'File analysis result' });
    expect(mockGenerateContent).toHaveBeenCalledWith({
      model: 'gemini-2.5-flash-lite',
      contents: [
        { text: 'Analyze this image', type: 'text' },
        {
          inlineData: {
            data: Buffer.from('fake-image-data').toString('base64'),
            mimeType: 'image/png',
          },
        },
      ],
    });
  });

  it('should return 500 when file processing fails', async () => {
    mockGenerateContent.mockRejectedValue(new Error('Invalid file format'));

    const res = await request(app)
      .post('/generate-from-file')
      .field('prompt', 'Analyze this')
      .attach('file', Buffer.from('bad-data'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Invalid file format' });
  });

  it('should return 500 when no file is attached', async () => {
    const res = await request(app)
      .post('/generate-from-file')
      .field('prompt', 'Analyze this');

    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('message');
  });
});

describe('POST /api/chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return chat response on valid conversation', async () => {
    mockGenerateContent.mockResolvedValue({ text: 'BTC looks bullish' });

    const conversation = [
      { role: 'user', text: 'Apa analisa BTC hari ini?' },
    ];

    const res = await request(app)
      .post('/api/chat')
      .send({ conversation });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ result: 'BTC looks bullish' });
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-2.5-flash-lite',
        contents: [{ role: 'user', parts: [{ text: 'Apa analisa BTC hari ini?' }] }],
        config: expect.objectContaining({
          temperature: 0.9,
          systemInstruction: expect.stringContaining('cryptocurrency'),
        }),
      })
    );
  });

  it('should handle multi-turn conversation', async () => {
    mockGenerateContent.mockResolvedValue({ text: 'Entry di 60k, SL 58k' });

    const conversation = [
      { role: 'user', text: 'Analisa BTC' },
      { role: 'model', text: 'BTC sedang bullish' },
      { role: 'user', text: 'Kasih entry point' },
    ];

    const res = await request(app)
      .post('/api/chat')
      .send({ conversation });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ result: 'Entry di 60k, SL 58k' });
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        contents: [
          { role: 'user', parts: [{ text: 'Analisa BTC' }] },
          { role: 'model', parts: [{ text: 'BTC sedang bullish' }] },
          { role: 'user', parts: [{ text: 'Kasih entry point' }] },
        ],
      })
    );
  });

  it('should return 500 when conversation is not an array', async () => {
    const res = await request(app)
      .post('/api/chat')
      .send({ conversation: 'not an array' });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Messages must  be an array!' });
  });

  it('should return 500 when conversation array is empty', async () => {
    const res = await request(app)
      .post('/api/chat')
      .send({ conversation: [] });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Messages array must contain at least one message!' });
  });

  it('should return 500 when AI generation fails', async () => {
    mockGenerateContent.mockRejectedValue(new Error('Service unavailable'));

    const res = await request(app)
      .post('/api/chat')
      .send({ conversation: [{ role: 'user', text: 'test' }] });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: 'Service unavailable' });
  });
});
