import './App.css';
import React, { useEffect, useState } from 'react';
import Header from './Header';
import { useWordcloud } from './WordcloudContext.jsx';
import Wordcloud from './Wordcloud';
import { searchDefinition } from './features/googleSearch';
import { getMeaning } from './features/dictionary';
import { chatDefine } from './features/chatgpt';

function App() {
  const [topic, setTopic] = useState('');
  const [source, setSource] = useState('wikipedia');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const { updateWordcloudData, filters, updateFilters } = useWordcloud();
  const [tool, setTool] = useState('google-translate');
  const [toolLoading, setToolLoading] = useState(false);
  const [toolResult, setToolResult] = useState('');
  const [clickedWord, setClickedWord] = useState('');
  const [openRouterKey, setOpenRouterKey] = useState('');

  useEffect(() => {
    try {
      const local = window.localStorage.getItem('OPENROUTER_API_KEY') || '';
      if (local) setOpenRouterKey(local);
      else if (process.env.REACT_APP_OPENROUTER_API_KEY) setOpenRouterKey(process.env.REACT_APP_OPENROUTER_API_KEY);
    } catch (_) {
      // ignore
    }
  }, []);

  // Function to fetch data from Wikipedia
  const fetchWikipediaData = async (topic) => {
    if (!topic) return;

    try {
      const restUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`;
      const actionUrl = `https://en.wikipedia.org/w/api.php?format=json&origin=*&action=query&prop=extracts&explaintext=1&exintro=1&titles=${encodeURIComponent(topic)}`;
      const proxyPrefix = 'https://cors.isomorphic-git.org/';
      const jinaUrl = `https://r.jina.ai/http://en.wikipedia.org/wiki/${encodeURIComponent(topic)}`; // text content

      const attemptJson = async (url) => {
        try {
          const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
          if (!res.ok) return null;
          return await res.json();
        } catch (_) {
          return null;
        }
      };

      const attemptText = async (url) => {
        try {
          const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
          if (!res.ok) return '';
          return await res.text();
        } catch (_) {
          return '';
        }
      };

      // Try direct REST summary
      let data = await attemptJson(restUrl);
      // Fallback direct action API
      if (!data) data = await attemptJson(actionUrl);
      // Fallback proxied REST
      if (!data) data = await attemptJson(`${proxyPrefix}${restUrl}`);
      // Fallback proxied action
      if (!data) data = await attemptJson(`${proxyPrefix}${actionUrl}`);

      // Normalize content from JSON if available
      let content = '';
      if (data && data.extract) content = data.extract;
      else if (data && data.description) content = data.description;
      else if (data && data.query && data.query.pages) {
        const page = Object.values(data.query.pages)[0] || {};
        content = page.extract || '';
      }

      // Last resort: jina.ai mirror returns plain text
      if (!content) {
        const text = await attemptText(jinaUrl);
        if (text && text.length > 0) content = text;
      }

      if (content) {
        updateWordcloudData(countWordFrequencies(content));
        setError(null);
        return;
      }

      // If we reach here, we couldn't get content but don't throw
      setError('Unable to retrieve Wikipedia content.');
      updateWordcloudData([]);
    } catch (err) {
      console.error('Fetch error:', err);
      setError(err && err.message ? err.message : 'Failed to fetch data');
      updateWordcloudData([]);
    }
  };

  const otherSourcesMap = {
    britannica: (t) => `https://r.jina.ai/https://www.britannica.com/search?query=${encodeURIComponent(t)}`,
    encyclopedia_com: (t) => `https://r.jina.ai/https://www.encyclopedia.com/search?keys=${encodeURIComponent(t)}`,
    infoplease: (t) => `https://r.jina.ai/https://www.infoplease.com/search?query=${encodeURIComponent(t)}`,
    world_history: (t) => `https://r.jina.ai/https://www.worldhistory.org/search/?q=${encodeURIComponent(t)}`,
    scholarpedia: (t) => `https://r.jina.ai/http://www.scholarpedia.org/article/${encodeURIComponent(t)}`,
    citizendium: (t) => `https://r.jina.ai/https://en.citizendium.org/wiki/${encodeURIComponent(t)}`,
    stanford: (t) => `https://r.jina.ai/https://plato.stanford.edu/search/searcher.py?query=${encodeURIComponent(t)}`,
    fandom: (t) => `https://r.jina.ai/https://www.fandom.com/?s=${encodeURIComponent(t)}`,
    conservapedia: (t) => `https://r.jina.ai/https://www.conservapedia.com/${encodeURIComponent(t)}`,
  };

  const fetchFromOtherSource = async (topic, srcKey) => {
    if (!topic) return;
    try {
      const build = otherSourcesMap[srcKey];
      if (!build) {
        setError('Selected source not supported yet');
        updateWordcloudData([]);
        return;
      }
      const url = build(topic);
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const text = await res.text();
      if (text && text.length > 0) {
        updateWordcloudData(countWordFrequencies(text));
        setError(null);
      } else {
        setError('No content found for the selected source.');
        updateWordcloudData([]);
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setError(err && err.message ? err.message : 'Failed to fetch data');
      updateWordcloudData([]);
    }
  };

  // Function to process text and count word frequencies
  const countWordFrequencies = (text) => {
    if (!text) return [];
    const cleaned = text
      .replace(/<[^>]*>/g, ' ')
      .toLowerCase()
      .replace(/[^a-z0-9\-']+/gi, ' ');
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    const wordCount = {};
    for (const w of tokens) {
      if (w.length === 1 && w !== 'a' && w !== 'i') continue;
      wordCount[w] = (wordCount[w] || 0) + 1;
    }
    return Object.entries(wordCount).map(([text, value]) => ({ text, value }));
  };

  // Handle input change
  const handleTopicChange = (event) => {
    setTopic(event.target.value);
  };

  const onFetch = async () => {
    if (!topic) return;
    setError(null);
    setLoading(true);
    try {
      if (source === 'wikipedia') {
        await fetchWikipediaData(topic);
      } else {
        await fetchFromOtherSource(topic, source);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onFetch();
  };

  const handleWordClick = async (clickedWord) => {
    if (!clickedWord) return;
    setClickedWord(clickedWord);
    setToolLoading(true);
    setToolResult('');
    try {
      let result = '';
      if (tool === 'google-translate') {
        // Provide a reliable meaning via dictionary/Wiktionary
        result = await getMeaning(clickedWord);
      } else if (tool === 'google-search') {
        result = await searchDefinition(clickedWord);
      } else if (tool === 'chatgpt') {
        result = await chatDefine(clickedWord, { apiKey: openRouterKey });
      }
      setToolResult(result || 'No result.');
    } catch (err) {
      setToolResult(`Error: ${String(err)}`);
    } finally {
      setToolLoading(false);
    }
  };

  return (
    <>
      <Header />
      <div className="layout">
      <div className="panel left-panel">
        <h3>Filters</h3>
        <label>
          <input
            type="checkbox"
            checked={filters.showArticles}
            onChange={(e) => updateFilters({ showArticles: e.target.checked })}
          />{' '}
          Show articles
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.showPrepositions}
            onChange={(e) => updateFilters({ showPrepositions: e.target.checked })}
          />{' '}
          Show prepositions
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.showPronouns}
            onChange={(e) => updateFilters({ showPronouns: e.target.checked })}
          />{' '}
          Show pronouns
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.showNouns}
            onChange={(e) => updateFilters({ showNouns: e.target.checked })}
          />{' '}
          Show nouns
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.showTechnical}
            onChange={(e) => updateFilters({ showTechnical: e.target.checked })}
          />{' '}
          Show technical words
        </label>
        <h3 style={{ marginTop: 16 }}>Source & Topic</h3>
        <label>
          Source
          <select
            className="select-source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="wikipedia">Wikipedia</option>
            <option value="britannica">Encyclopedia Britannica</option>
            <option value="encyclopedia_com">Encyclopedia.com</option>
            <option value="infoplease">Infoplease</option>
            <option value="world_history">World History Encyclopedia</option>
            <option value="scholarpedia">Scholarpedia</option>
            <option value="citizendium">Citizendium</option>
            <option value="stanford">Stanford Encyclopedia of Philosophy</option>
            <option value="fandom">Fandom</option>
            <option value="conservapedia">Conservapedia</option>
          </select>
        </label>
      </div>

      <div className="panel center-panel">
        <h3>Wordcloud</h3>
        {loading && <div>Loading…</div>}
        {!loading && <Wordcloud onWordClick={handleWordClick} />}
        {error ? (
          <div style={{ color: 'crimson', marginTop: 10 }}>{error}</div>
        ) : null}
      </div>

      <div className="panel right-panel">
        <h3>Tools</h3>
        <label>
          Action
          <select
            className="select-source"
            value={tool}
            onChange={(e) => setTool(e.target.value)}
          >
            <option value="google-translate">Google Meaning</option>
            <option value="google-search">Google Search (define)</option>
            <option value="chatgpt">ChatGPT (OpenRouter)</option>
          </select>
        </label>
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, color: '#666' }}>Click a word to fetch meaning.</div>
          {clickedWord && (
            <div style={{ marginTop: 6, fontSize: 13 }}>
              Selected: <strong>{clickedWord}</strong>
            </div>
          )}
        </div>
        {tool === 'chatgpt' && (
          <div style={{ marginTop: 12 }}>
            <label style={{ display: 'block', fontSize: 12, color: '#666', marginBottom: 4 }}>OpenRouter API Key</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="password"
                value={openRouterKey}
                onChange={(e) => setOpenRouterKey(e.target.value)}
                placeholder="sk-..."
                className="topic-input"
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="fetch-button"
                onClick={() => {
                  try {
                    window.localStorage.setItem('OPENROUTER_API_KEY', openRouterKey || '');
                    setToolResult('Saved API key. Click a word to fetch details.');
                  } catch (_) {
                    setToolResult('Could not save key to localStorage.');
                  }
                }}
              >
                Save
              </button>
            </div>
          </div>
        )}
        <div className="tool-result" style={{ marginTop: 10, padding: 10, background: '#fff', border: '1px solid #eee', borderRadius: 6, maxHeight: '40vh', overflow: 'auto', whiteSpace: 'pre-wrap' }}>
          {toolLoading ? 'Loading…' : (toolResult || 'No result yet.')}
        </div>
      </div>
      </div>
      <form className="full-width-controls" onSubmit={handleSubmit}>
        <input
          type="text"
          value={topic}
          onChange={handleTopicChange}
          placeholder="Enter a topic"
          className="full-input"
        />
        <button type="submit" className="fetch-button full-button">
          Fetch
        </button>
      </form>
    </>
  );
}

export default App;
