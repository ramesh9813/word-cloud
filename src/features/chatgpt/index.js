export async function chatDefine(word, opts = {}) {
  if (!word) return '';
  const apiKey = opts.apiKey || process.env.REACT_APP_OPENROUTER_API_KEY || safeLocal('OPENROUTER_API_KEY');
  if (!apiKey) {
    return 'Missing OpenRouter API key. Set REACT_APP_OPENROUTER_API_KEY or localStorage.OPENROUTER_API_KEY.';
  }

  const buildBody = (model) => ({
    model: model,
    messages: [
      {
        role: 'system',
        content:
          'You are a precise lexicographer. Return a detailed, accurate description of a single English word. Use plain text, no markdown headings. Include: part of speech, concise definition, 3 short usage examples, 5 synonyms, 5 antonyms, and a one‑line etymology. Keep it under 180 words.',
      },
      {
        role: 'user',
        content: `Describe the word: "${word}"`,
      },
    ],
    temperature: 0.2,
    max_tokens: 600,
  });

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': window.location.origin,
    'X-Title': 'WordCloud App',
  };

  // Try preferred model then a fallback
  const models = [opts.model || 'openai/gpt-4o-mini', 'openrouter/auto'];
  for (const m of models) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers,
        body: JSON.stringify(buildBody(m)),
      });
      if (!res.ok) {
        // On auth error, stop early
        if (res.status === 401 || res.status === 403) {
          const txt = await safeText(res);
          return `OpenRouter auth error: ${txt}`.slice(0, 800);
        }
        // Try next model on other errors
        continue;
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content || '';
      if (content) return content.trim();
    } catch (_) {
      // try next
    }
  }
  return 'Unable to fetch definition from ChatGPT right now.';
}

function safeLocal(key) {
  try {
    return window.localStorage.getItem(key) || '';
  } catch (_) {
    return '';
  }
}

async function safeText(res) {
  try {
    return await res.text();
  } catch (_) {
    return '';
  }
}
