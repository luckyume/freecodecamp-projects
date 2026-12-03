import { useEffect, useRef, useState } from 'react';
import QUOTES from './quotes.js';

// Each quote gets one of these accent colours (all readable on white).
const ACCENTS = [
  '#2f6f5e',
  '#9a4a2a',
  '#34558b',
  '#7a3e6b',
  '#56662a',
  '#a03a3a',
  '#2c6276',
  '#5d4a99'
];

// Returns a random quote index that is different from `current`.
function pickIndex(current) {
  if (QUOTES.length < 2) return 0;
  let next = current;
  while (next === current) {
    next = Math.floor(Math.random() * QUOTES.length);
  }
  return next;
}

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function App() {
  const [index, setIndex] = useState(() => pickIndex(-1));
  const [copied, setCopied] = useState(false);
  const quoteRef = useRef(null);
  const isFirstQuote = useRef(true);

  const quote = QUOTES[index];
  const accent = ACCENTS[index % ACCENTS.length];
  const shareText = `"${quote.text}" — ${quote.author}`;
  const tweetHref =
    'https://twitter.com/intent/tweet?hashtags=quotes&text=' +
    encodeURIComponent(shareText);

  // Fade the new quote in (skipped on first load and for reduced motion).
  useEffect(() => {
    if (isFirstQuote.current) {
      isFirstQuote.current = false;
      return;
    }
    const node = quoteRef.current;
    if (!node || typeof node.animate !== 'function' || prefersReducedMotion()) {
      return;
    }
    node.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: 450, easing: 'ease-out' }
    );
  }, [index]);

  // Hide the "Copied" confirmation after a moment.
  useEffect(() => {
    if (!copied) return undefined;
    const timerId = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timerId);
  }, [copied]);

  function showNewQuote() {
    setIndex((current) => pickIndex(current));
    setCopied(false);
  }

  async function copyQuote() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
    } catch {
      // Clipboard access can be blocked (e.g. insecure context); ignore.
    }
  }

  return (
    <main className="page" style={{ '--accent': accent }}>
      <article id="quote-box" className="quote-box">
        <figure ref={quoteRef} className="quote">
          <blockquote className="quote__body">
            <p id="text" className="quote__text">
              {quote.text}
            </p>
          </blockquote>
          <figcaption id="author" className="quote__author">
            {quote.author}
          </figcaption>
        </figure>

        <div className="actions">
          <div className="actions__share">
            <a
              id="tweet-quote"
              className="button button--ghost"
              href={tweetHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Share this quote on Twitter / X"
            >
              Tweet
            </a>
            <button
              type="button"
              className="button button--ghost"
              onClick={copyQuote}
              aria-live="polite"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <button
            id="new-quote"
            type="button"
            className="button"
            onClick={showNewQuote}
          >
            New quote
          </button>
        </div>
      </article>

      <footer className="credit">
        Random Quote Machine by{' '}
        <a href="https://github.com/luckyume" target="_blank" rel="noopener noreferrer">
          Jonathan Lucky Yap
        </a>
      </footer>
    </main>
  );
}
