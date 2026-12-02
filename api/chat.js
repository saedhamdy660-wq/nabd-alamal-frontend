// Vercel serverless function: POST /api/chat  { message, userId, history? } -> { reply, model }
// The AI key lives ONLY in Vercel environment variables, never in the browser code.
//
// Vercel > Project > Settings > Environment Variables:
//   GEMINI_API_KEY = key from https://aistudio.google.com/apikey   (free tier)
// Optional:
//   CHAT_MODEL  = comma separated model list, the first one that answers is used
//   CHAT_SYSTEM = system prompt override

// All four are on Google's free tier. A busy, stalled or retired model falls through to the next.
const DEFAULT_MODELS =
  'gemini-3.8-flash,gemini-4-hydrogen,gemini-3.5-flash-lite,gemini-flash-latest';

const MODELS = String(process.env.CHAT_MODEL || DEFAULT_MODELS)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

// Whole request budget and per-model slice.
const TOTAL_BUDGET_MS = 25000;
const PER_MODEL_MS = 11000;
const MIN_SLICE_MS = 4000;

const SYSTEM =
  process.env.CHAT_SYSTEM ||
  'أنت "مساعد واهب"، المساعد الذكي لتطبيق واهب، منصة مصرية للتبرع بالدم والأدوية ومراكز الدم. ' +
  'أجب بالعربية المصرية البسيطة، بإجابة مفيدة ومباشرة وقصيرة بدون حشو. ' +
  'لو السؤال عن التبرع بالدم أو فصائل الدم اشرح ببساطة، ولو السؤال طبي خطير انصحه يستشير دكتور. ' +
  'لو السؤال خارج التطبيق أجب عليه عادي.';

// Browser calls (the web build or "flutter run -d chrome") need CORS.
// Only this app's own origins are allowed, so the key cannot be used from other sites.
const ALLOWED_ORIGINS = ['https://nabd-alamal-frontend.vercel.app'];

function applyCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  const ok =
    ALLOWED_ORIGINS.indexOf(origin) !== -1 ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (origin && ok) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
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

async function ask(model, key, contents, budgetMs) {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent?key=' +
    key;

  // A model that stalls must never stall the whole request: abort it and move on.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), budgetMs);
  let r;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
    });
  } finally {
    clearTimeout(timer);
  }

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

// True when another model (or the same one later) can plausibly answer.
function worthAnotherTry(status, message) {
  const text = String(message || '');
  if (status === 404 || status === 408 || status === 409 || status === 429) return true;
  if (status >= 500) return true;
  return /no longer available|not found|not supported|deprecated|invalid model|high demand|overloaded|try again later|quota|rate limit/i.test(
    text
  );
}

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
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
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError = 'AI request failed';
  let lastStatus = 502;

  for (const model of MODELS) {
    const remaining = deadline - Date.now();
    if (remaining < MIN_SLICE_MS) break;
    const budget = Math.min(PER_MODEL_MS, remaining);

    let out;
    try {
      out = await ask(model, key, contents, budget);
    } catch (e) {
      const aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message)));
      lastError = aborted ? 'timeout waiting for ' + model : 'chat failed: ' + (e && e.message ? e.message : 'unknown');
      lastStatus = 502;
      continue;
    }
    if (out.ok) {
      res.status(200).json({ reply: out.reply, model });
      return;
    }
    lastError = out.error;
    lastStatus = out.status === 429 ? 429 : 502;
    if (!worthAnotherTry(out.status, out.error)) break;
  }

  res.status(lastStatus).json({ error: lastError });
}
