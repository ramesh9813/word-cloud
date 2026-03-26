import React, { useEffect, useRef, useState } from 'react';
import { useWordcloud } from './WordcloudContext.jsx';

const CLOUD_COLORS = ['tone-a', 'tone-b', 'tone-c', 'tone-d'];

const Wordcloud = ({ onWordClick }) => {
  const { wordcloudData, filters } = useWordcloud();
  const canvasRef = useRef(null);
  const [canvasSize, setCanvasSize] = useState({ width: 720, height: 420 });

  const ARTICLES = new Set(['a', 'an', 'the']);
  const PREPOSITIONS = new Set([
    'in','on','at','by','for','with','about','against','between','into','through','during','before','after','above','below','to','from','up','down','over','under','of','off','near','without','within','across','behind','beyond','plus','around','among','upon','past','via'
  ]);
  const PRONOUNS = new Set([
    'i','me','my','mine','myself','we','us','our','ours','ourselves','you','your','yours','yourself','yourselves','he','him','his','himself','she','her','hers','herself','it','its','itself','they','them','their','theirs','themselves','this','that','these','those','who','whom','whose','which','what','someone','anyone','everyone','noone','none'
  ]);
  const NOUN_SUFFIXES = [
    'tion','sion','ment','ness','ity','ship','ance','ence','ism','ist','age','ery','ory','hood','dom','logy','graphy','meter','ics','ure'
  ];

  const isTechnicalWord = (w) => {
    // Heuristics: digits, symbols, long tokens, hyphenated forms
    return /[0-9]/.test(w) || /[_/()]/.test(w) || w.length >= 12 || w.includes('-');
  };

  const isLikelyNoun = (w) => {
    const lw = w.toLowerCase();
    if (ARTICLES.has(lw) || PREPOSITIONS.has(lw) || PRONOUNS.has(lw)) return false;
    if (lw.length < 4) return false;
    return NOUN_SUFFIXES.some((suf) => lw.endsWith(suf));
  };

  const shouldInclude = (w) => {
    const lw = w.toLowerCase();
    if (!filters.showArticles && ARTICLES.has(lw)) return false;
    if (!filters.showPrepositions && PREPOSITIONS.has(lw)) return false;
    if (!filters.showPronouns && PRONOUNS.has(lw)) return false;
    if (!filters.showTechnical && isTechnicalWord(w)) return false;
    if (!filters.showNouns && isLikelyNoun(w)) return false;
    return true;
  };

  const words = (wordcloudData || [])
    .filter(({ text }) => shouldInclude(text))
    .sort((a, b) => b.value - a.value)
    .slice(0, 250);

  const maxValue = words[0]?.value ?? 1;
  const minValue = words[words.length - 1]?.value ?? 1;
  const valueRange = Math.max(maxValue - minValue, 1);

  const getFontSize = (value) => {
    const normalized = (value - minValue) / valueRange;
    return 14 + normalized * 42;
  };

  const getToneClass = (index) => {
    return CLOUD_COLORS[index % CLOUD_COLORS.length];
  };

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return undefined;

    const updateSize = () => {
      const nextWidth = Math.max(Math.floor(element.clientWidth), 320);
      const nextHeight = Math.max(Math.floor(element.clientHeight), 320);
      setCanvasSize((prev) => {
        if (prev.width === nextWidth && prev.height === nextHeight) return prev;
        return { width: nextWidth, height: nextHeight };
      });
    };

    updateSize();

    const observer = new ResizeObserver(() => updateSize());
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const intersects = (a, b) => {
    return !(
      a.right + 8 < b.left ||
      a.left - 8 > b.right ||
      a.bottom + 6 < b.top ||
      a.top - 6 > b.bottom
    );
  };

  const placedBoxes = [];
  const { width: canvasWidth, height: canvasHeight } = canvasSize;
  const centerX = canvasWidth / 2;
  const centerY = canvasHeight / 2;

  const positionedWords = words.map((word, index) => {
    const fontSize = getFontSize(word.value);
    const rotation = index % 6 === 0 ? -90 : 0;
    const rawWidth = word.text.length * fontSize * 0.58 + 12;
    const rawHeight = fontSize * 1.15 + 8;
    const isVertical = Math.abs(rotation) === 90;
    const boxWidth = isVertical ? rawHeight : rawWidth;
    const boxHeight = isVertical ? rawWidth : rawHeight;

    let chosen = null;

    for (let step = 0; step < 1400; step += 1) {
      const angle = step * 0.43;
      const radius = step * 2.9;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius * 0.72;

      const candidate = {
        left: x - boxWidth / 2,
        right: x + boxWidth / 2,
        top: y - boxHeight / 2,
        bottom: y + boxHeight / 2,
      };

      const inBounds =
        candidate.left >= 0 &&
        candidate.right <= canvasWidth &&
        candidate.top >= 0 &&
        candidate.bottom <= canvasHeight;

      if (!inBounds) continue;

      const blocked = placedBoxes.some((placed) => intersects(candidate, placed));
      if (!blocked) {
        chosen = { x, y };
        placedBoxes.push(candidate);
        break;
      }
    }

    if (!chosen) {
      const fallbackX = 16 + (index % 6) * ((canvasWidth - 32) / 6) + boxWidth / 2;
      const fallbackY = 24 + Math.floor(index / 6) * (boxHeight + 10) + boxHeight / 2;
      chosen = {
        x: Math.min(Math.max(fallbackX, boxWidth / 2), canvasWidth - boxWidth / 2),
        y: Math.min(Math.max(fallbackY, boxHeight / 2), canvasHeight - boxHeight / 2),
      };
    }

    return {
      ...word,
      fontSize,
      toneClass: getToneClass(index),
      left: `${chosen.x}px`,
      top: `${chosen.y}px`,
      rotation,
      zIndex: words.length - index,
    };
  });

  return (
    <div className="wordcloud-wrap">
      {positionedWords.length > 0 ? (
        <div ref={canvasRef} className="wordcloud-canvas">
          {positionedWords.map((word) => (
            <button
              key={word.text}
              type="button"
              className={`wordcloud-chip ${word.toneClass}`}
              style={{
                fontSize: `${word.fontSize}px`,
                left: word.left,
                top: word.top,
                transform: `translate(-50%, -50%) rotate(${word.rotation}deg)`,
                zIndex: word.zIndex,
              }}
              onClick={() => onWordClick?.(word.text)}
              title={`${word.text}: ${word.value}`}
            >
              {word.text}
            </button>
          ))}
        </div>
      ) : (
        <p>No data to display.</p>
      )}
    </div>
  );
};

export default Wordcloud;
