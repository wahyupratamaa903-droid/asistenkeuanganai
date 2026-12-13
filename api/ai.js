module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { messages, isVision = false, max_tokens = 700 } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Invalid messages payload' });
  }

  const groqKey = process.env.GROQ_API_KEY || '';
  const cerebrasKey = process.env.CEREBRAS_API_KEY || '';
  const orKey1 = process.env.OPENROUTER_API_KEY || '';
  const orKey2 = process.env.OPENROUTER_API_KEY_2 || '';

  if (!groqKey && !cerebrasKey && !orKey1 && !orKey2) {
    return res.status(503).json({ error: 'ENV_NOT_CONFIGURED' });
  }

  const orHeaders = {
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://asistenkeuanganai.vercel.app',
    'X-Title': 'FinAI'
  };

  const routes = isVision
    ? [
        { url: 'https://openrouter.ai/api/v1/chat/completions', key: orKey1, model: 'google/gemini-2.5-flash', headers: orHeaders },
        { url: 'https://openrouter.ai/api/v1/chat/completions', key: orKey2, model: 'google/gemini-2.5-flash', headers: orHeaders },
        { url: 'https://api.groq.com/openai/v1/chat/completions', key: groqKey, model: 'meta-llama/llama-4-scout-17b-16e-instruct', headers: { 'Content-Type': 'application/json' } },
        { url: 'https://openrouter.ai/api/v1/chat/completions', key: orKey1, model: 'openrouter/auto', headers: orHeaders }
      ]
    : [
        { url: 'https://api.groq.com/openai/v1/chat/completions', key: groqKey, model: 'llama-3.3-70b-versatile', headers: { 'Content-Type': 'application/json' } },
        { url: 'https://api.cerebras.ai/v1/chat/completions', key: cerebrasKey, model: 'llama-3.3-70b', headers: { 'Content-Type': 'application/json' } },
        { url: 'https://openrouter.ai/api/v1/chat/completions', key: orKey1, model: 'google/gemini-2.5-flash', headers: orHeaders },
        { url: 'https://openrouter.ai/api/v1/chat/completions', key: orKey2, model: 'openrouter/auto', headers: orHeaders }
      ];

  let lastError = 'All server routes failed';
  for (const route of routes) {
    if (!route.key) continue;
    try {
      const response = await fetch(route.url, {
        method: 'POST',
        headers: Object.assign({ Authorization: `Bearer ${route.key.trim()}` }, route.headers),
        body: JSON.stringify({
          model: route.model,
          messages,
          max_tokens: Number(max_tokens) || 700,
          temperature: isVision ? 0.1 : 0.5
        })
      });
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (content) {
        return res.status(200).json({ content, provider: route.model });
      }
      if (data?.error) {
        lastError = data.error.message || JSON.stringify(data.error);
      }
    } catch (err) {
      lastError = err.message;
    }
  }

  return res.status(502).json({ error: lastError });
};
