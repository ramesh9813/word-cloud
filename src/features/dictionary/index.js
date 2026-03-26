export async function getMeaning(word) {
  if (!word) return '';

  // Free Dictionary API (no key)
  const dictUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  try {
    const res = await fetch(dictUrl, { mode: 'cors', credentials: 'omit' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const entry = data[0];
        const meanings = entry.meanings || [];
        const parts = [];
        for (const m of meanings) {
          const defs = (m.definitions || []).slice(0, 2).map((d) => `- ${d.definition}`);
          if (defs.length > 0) {
            parts.push(`${m.partOfSpeech || 'definition'}\n${defs.join('\n')}`);
          }
        }
        if (parts.length > 0) {
          return parts.join('\n\n');
        }
      }
    }
  } catch (_) {}

  // Fallback: Wiktionary REST definitions
  try {
    const wikiUrl = `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`;
    const res = await fetch(wikiUrl, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) return '';
    const data = await res.json();
    const en = data.en || data.EN || [];
    const items = Array.isArray(en) ? en : [];
    const defs = [];
    for (const item of items.slice(0, 3)) {
      const sense = (item.definitions || []).map((d) => `- ${stripHtml(d.definition)}`).join('\n');
      if (sense) defs.push(`${item.partOfSpeech || 'definition'}\n${sense}`);
    }
    return defs.join('\n\n');
  } catch (_) {
    return '';
  }
}

function stripHtml(html) {
  if (!html) return '';
  return String(html).replace(/<[^>]*>/g, '').trim();
}

