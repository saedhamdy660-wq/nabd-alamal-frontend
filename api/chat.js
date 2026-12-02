// Vercel serverless function: POST /api/chat  { message, userId, history? } -> { reply, model }
// The AI key lives ONLY in Vercel environment variables, never in the browser code.
//
// Vercel > Project > Settings > Environment Variables:
//   GEMINI_API_KEY = key from https://aistudio.google.com/apikey   (free tier)
// Optional:
//   CHAT_MODEL  = comma separated model list, the first one that answers is used
//   CHAT_SYSTEM = system prompt override

// All four are on Google's free tier. A busy or retired model falls through to the next.
const DEFAULT_MODELS =
  'gemini-3.8-flash,gemini-4-hydrogen,gemini-3.5-flash-lite,gemini-flash-latest';

const MODELS = String(process.env.CHAT_MODEL || DEFAULT_MODELS)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

const SYSTEM =
  process.env.CHAT_SYSTEM ||
  'أنت "مساعد واهب"، المساعد الذكي لتطبيق نبض الأمل، منصة مصرية للتبرع بالدم والأدوية ومراكز الدم. ' +
  'أجب بالعربية المصرية البسيطة، بإجابة مفيدة ومباشرة وقصيرة بدون حشو. ' +
  'لو السؤال عن التبرع بالدم أو فصائل الدم اشرح ببساطة، ولو السؤال طبي خطير انصحه يستشير دكتور. ' +
  'لو السؤال خارج التطبيق أجب عليه عادي.';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function contentsFor(message, history) {
  const out = [];
  if (Array.isArray(history)) {
    for (const turn of history.slice(-8)) {
      const text = turn && turn.text ? String(turn.text).slice(0, 2000) : '';
      if (!text) continue;
      const role = turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user';
      out.push({ role, parts: [{ text }] });
    }
  }
  out.push({ role: 'user', parts: [{ text: message }] });
  return out;
}

async function ask(model, key, contents) {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent?key=' +
    key;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
    }),
  });
  const data = await r.json().catch(() => ({}));
  const cand = (data && data.candidates && data.candidates[0]) || null;
  const parts = (cand && cand.content && cand.content.parts) || [];
  const reply = parts.map((p) => (p && p.text) || '').join('').trim();
  const error =
    (data && data.error && data.error.message) ||
    (cand && cand.finishReason) ||
    'HTTP ' + r.status;
  return { ok: r.ok && !!reply, reply, error, status: r.status };
}

// True when trying the same model again, or a different model, can plausibly work.
function worthAnotherTry(status, message) {
  const text = String(message || '');
  if (status === 404) return true;
  if (status === 408 || status === 409 || status === 429) return true;
  if (status >= 500) return true;
  return /no longer available|not found|not supported|deprecated|invalid model|high demand|overloaded|try again later|quota|rate limit/i.test(
    text
  );
}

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
  const message = body && body.message ? String(body.message).trim() : '';
  if (!message) {
    res.status(400).json({ error: 'message is required' });
    return;
  }

  const contents = contentsFor(message.slice(0, 4000), body && body.history);
  let lastError = 'AI request failed';
  let lastStatus = 502;

  // One attempt per model, in order: four models is already four chances,
  // and staying quick matters more than retrying the same busy model.
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 1; attempt++) {
      let out;
      try {
        out = await ask(model, key, contents);
      } catch (e) {
        lastError = 'chat failed: ' + (e && e.message ? e.message : 'unknown');
        lastStatus = 502;
        await sleep(500);
        continue;
      }
      if (out.ok) {
        res.status(200).json({ reply: out.reply, model });
        return;
      }
      lastError = out.error;
      lastStatus = out.status === 429 ? 429 : 502;
      if (!worthAnotherTry(out.status, out.error)) {
        res.status(502).json({ error: lastError });
        return;
      }
      await sleep(350);
    }
  }

  res.status(lastStatus).json({ error: lastError });
}
