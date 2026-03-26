import React from 'react';

function Header() {
  return (
    <header className="app-header-bar">
      <p className="app-kicker">Text Analysis Workspace</p>
      <h1 className="app-title">Interactive Word Cloud Explorer</h1>
      <p className="app-subtitle">
        Search a topic, generate a frequency-based word cloud, and inspect each word with built-in tools.
      </p>
    </header>
  );
}

export default Header;
