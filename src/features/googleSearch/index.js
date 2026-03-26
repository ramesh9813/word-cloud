export async function searchDefinition(word) {
  if (!word) return '';
  // Use DuckDuckGo Instant Answer API to avoid Google CAPTCHA/429
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent('define ' + word)}&format=json&no_html=1&skip_disambig=1`;
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) return '';
    const data = await res.json();
    const direct = data.Definition || data.AbstractText || '';
    if (direct) return direct;
    // Fallback: try RelatedTopics snippets
    const rt = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
    for (const item of rt) {
      if (item && item.Text) return item.Text;
      if (Array.isArray(item.Topics)) {
        const t = item.Topics.find((x) => x && x.Text);
        if (t) return t.Text;
      }
    }
    return '';
  } catch (_) {
    return '';
  }
}
