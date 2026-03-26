export async function translateMeaning(word, targetLang = 'en') {
  if (!word) return '';

  const direct = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
    targetLang
  )}&dt=t&q=${encodeURIComponent(word)}`;
  const proxied = `https://cors.isomorphic-git.org/${direct}`;

  const attempt = async (url) => {
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  };

  // Try direct first, then proxied
  let data = await attempt(direct);
  if (!data) data = await attempt(proxied);
  if (!data) return '';

  // Format: [[ [ translatedText, originalText, ... ], ... ], ...]
  try {
    const parts = Array.isArray(data) ? data[0] : [];
    const translated = parts.map((p) => (Array.isArray(p) ? p[0] : '')).join(' ').trim();
    return translated || '';
  } catch (_) {
    return '';
  }
}

