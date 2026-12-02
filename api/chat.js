// Vercel serverless function: POST /api/chat  { message, userId } -> { reply }
// The AI key lives ONLY in Vercel environment variables, never in the browser code.
//
// Vercel > Project > Settings > Environment Variables:
//   GEMINI_API_KEY = <your key from https://aistudio.google.com/apikey>   (free tier)
// Optional:
//   CHAT_MODEL     = gemini-2.0-flash      (default)
//   CHAT_SYSTEM    = system prompt override

const MODEL = process.env.CHAT_MODEL || 'gemini-2.0-flash';
const SYSTEM =
  process.env.CHAT_SYSTEM ||
  'Ø£Ù†Øª "Ù…Ø³Ø§Ø¹Ø¯ ÙˆØ§Ù‡Ø¨"ØŒ Ù…Ø³Ø§Ø¹Ø¯ Ø°ÙƒÙŠ Ù„ØªØ·Ø¨ÙŠÙ‚ Ù†Ø¨Ø¶ Ø§Ù„Ø£Ù…Ù„ (Ù…Ù†ØµØ© Ù„Ù„ØªØ¨Ø±Ø¹ Ø¨Ø§Ù„Ø¯Ù… ÙˆØ§Ù„Ø£Ø¯ÙˆÙŠØ© ÙˆÙ…Ø±Ø§ÙƒØ² Ø§Ù„Ø¯Ù… ÙÙŠ Ù…ØµØ±). ' +
  'Ø£Ø¬Ø¨ Ø¨Ø§Ù„Ø¹Ø±Ø¨ÙŠØ© Ø§Ù„Ù…ØµØ±ÙŠØ© Ø§Ù„Ø¨Ø³ÙŠØ·Ø©ØŒ Ø¨Ø¥Ø¬Ø§Ø¨Ø© Ù…ÙÙŠØ¯Ø© ÙˆÙ…Ø¨Ø§Ø´Ø±Ø©ØŒ ÙˆØ¨Ø¯ÙˆÙ† Ø­Ø´Ùˆ. Ù„Ùˆ Ø§Ù„Ø³Ø¤Ø§Ù„ Ø®Ø§Ø±Ø¬ Ø§Ù„ØªØ·Ø¨ÙŠÙ‚ Ø£Ø¬Ø¨ Ø¹Ù„ÙŠÙ‡ Ø¹Ø§Ø¯ÙŠ.';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not set on the server' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const message = (body && body.message ? String(body.message) : '').trim();
  if (!message) {
    res.status(400).json({ error: 'message is required' });
    return;
  }

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: 'user', parts: [{ text: message }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 800 },
        }),
      }
    );
    const data = await r.json();
    if (!r.ok) {
      res.status(502).json({ error: (data && data.error && data.error.message) || 'AI request failed' });
      return;
    }
    const parts =
      (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const reply = parts.map((p) => p.text || '').join('').trim();
    if (!reply) {
      res.status(502).json({ error: 'empty answer from the model' });
      return;
    }
    res.status(200).json({ reply });
  } catch (e) {
    res.status(500).json({ error: 'chat failed: ' + (e && e.message ? e.message : 'unknown') });
  }
}