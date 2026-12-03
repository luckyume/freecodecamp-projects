import { useMemo, useState } from 'react';
import { Marked } from 'marked';
import DEFAULT_MARKDOWN from './defaultMarkdown.js';

// GitHub Flavored Markdown, with single line breaks rendered as <br>.
const markdown = new Marked({ gfm: true, breaks: true });

function countWords(text) {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

function ExpandButton({ pane, expanded, onToggle }) {
  const isExpanded = expanded === pane;
  return (
    <button
      type="button"
      className="tool-button"
      aria-pressed={isExpanded}
      onClick={() => onToggle(pane)}
    >
      {isExpanded ? 'Split view' : 'Expand'}
    </button>
  );
}

export default function App() {
  const [text, setText] = useState(DEFAULT_MARKDOWN);
  // Which pane fills the screen: 'editor', 'preview' or null (side by side).
  const [expanded, setExpanded] = useState(null);

  const html = useMemo(() => markdown.parse(text), [text]);
  const words = countWords(text);

  function togglePane(pane) {
    setExpanded((current) => (current === pane ? null : pane));
  }

  return (
    <div className={expanded ? `app app--${expanded}` : 'app'}>
      <header className="topbar">
        <h1 className="topbar__title">
          <span className="topbar__logo" aria-hidden="true">
            M&darr;
          </span>
          Markdown Previewer
        </h1>
        <p className="topbar__credit">
          by{' '}
          <a href="https://github.com/luckyume" rel="noopener noreferrer">
            Jonathan Lucky Yap
          </a>
        </p>
      </header>

      <main className="workspace">
        <section className="pane pane--editor" aria-labelledby="editor-title">
          <div className="pane__bar">
            <h2 className="pane__title" id="editor-title">
              <label htmlFor="editor">Editor</label>
            </h2>
            <div className="pane__tools">
              <button
                type="button"
                className="tool-button"
                onClick={() => setText(DEFAULT_MARKDOWN)}
              >
                Reset
              </button>
              <button type="button" className="tool-button" onClick={() => setText('')}>
                Clear
              </button>
              <ExpandButton pane="editor" expanded={expanded} onToggle={togglePane} />
            </div>
          </div>
          <textarea
            id="editor"
            value={text}
            onChange={(event) => setText(event.target.value)}
            spellCheck={false}
            placeholder="Type some Markdown here..."
          />
          <p className="pane__status">
            {words} {words === 1 ? 'word' : 'words'} &middot; {text.length}{' '}
            {text.length === 1 ? 'character' : 'characters'}
          </p>
        </section>

        <section className="pane pane--preview" aria-labelledby="preview-title">
          <div className="pane__bar">
            <h2 className="pane__title" id="preview-title">
              Preview
            </h2>
            <div className="pane__tools">
              <ExpandButton pane="preview" expanded={expanded} onToggle={togglePane} />
            </div>
          </div>
          <div className="pane__scroll">
            <div
              id="preview"
              className="markdown-body"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
