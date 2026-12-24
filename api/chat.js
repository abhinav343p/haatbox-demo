// Vercel function: lets Sahay use Claude on your own site.
// The API key stays here on the server, in the ANTHROPIC_API_KEY environment variable.
// The browser sends only the shopper's message and a little chat state; the
// instructions are built here, so the endpoint can't be used as a general Claude proxy.
const fs = require('fs'), path = require('path'), vm = require('vm');

const root = path.join(__dirname, '..'), ctx = {};
vm.createContext(ctx);
vm.runInContext(['catalog.js', 'prompt.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + ';globalThis.X = { CATS, PRODUCTS, buildPrompt }', ctx);
const { CATS, PRODUCTS, buildPrompt } = ctx.X;
const IDS = new Set(PRODUCTS.map(p => p.id));
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6';
const PER_MINUTE = +process.env.SAHAY_RATE_LIMIT || 15;

// Best-effort limit per visitor. Each server copy keeps its own count, so also set a
// monthly spend limit in the Claude Console.
const hits = new Map();
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > PER_MINUTE;
}

function clean(body) {
  const b = typeof body === 'string' ? JSON.parse(body || '{}') : body || {};
  const text = String(b.text || '').trim();
  if (!text || text.length > 500) return null;
  const cats = (Array.isArray(b.cats) ? b.cats : []).filter(c => typeof c === 'string' && CATS[c]).slice(0, 3);
  const s = b.state && typeof b.state === 'object' ? b.state : {};
  const state = {
    category: CATS[s.category] ? s.category : null,
    slots: s.slots && typeof s.slots === 'object' ? s.slots : {},
    app_just_asked: typeof s.app_just_asked === 'string' ? s.app_just_asked.slice(0, 20) : null,
    products_shown: (Array.isArray(s.products_shown) ? s.products_shown : []).filter(i => IDS.has(i)).slice(0, 5),
    kit: s.kit && typeof s.kit === 'object' ? s.kit : null
  };
  if (JSON.stringify(state).length > 3000) return null;
  const recent = (Array.isArray(b.recent) ? b.recent : []).slice(-8)
    .filter(m => Array.isArray(m) && ['shopper', 'assistant'].includes(m[0]))
    .map(m => [m[0], String(m[1] || '').slice(0, 400)]);
  return { text, cats, state, recent };
}

module.exports = async (req, res) => {
  const key = process.env.ANTHROPIC_API_KEY;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ live: Boolean(key) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!key) return res.status(503).json({ error: 'live_ai_off' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ error: 'too_many_messages' });

  let input;
  try { input = clean(req.body); } catch { input = null; }
  if (!input) return res.status(400).json({ error: 'bad_request' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, messages: [{ role: 'user', content: buildPrompt(input) }] }),
      signal: AbortSignal.timeout(25000)
    });
    if (!r.ok) { console.error('Claude API error', r.status, (await r.text()).slice(0, 300)); return res.status(502).json({ error: 'ai_failed' }); }
    const data = await r.json(), out = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const json = out.match(/\{[\s\S]*\}/);
    if (!json) return res.status(502).json({ error: 'ai_failed' });
    return res.status(200).json(JSON.parse(json[0]));
  } catch (e) {
    console.error('Sahay live AI failed', e && e.message);
    return res.status(502).json({ error: 'ai_failed' });
  }
};
