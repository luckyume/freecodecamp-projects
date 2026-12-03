import { useEffect, useState } from 'react';
import { fetchLatestTopics, FORUM_URL } from './forum.js';
import { formatClock, formatCount, formatFullDate, longAgo, shortAgo } from './format.js';

export default function App() {
  const [topics, setTopics] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [error, setError] = useState('');
  const [fetchedAt, setFetchedAt] = useState(null);
  const [requestId, setRequestId] = useState(0);
  const tick = useNow(30 * 1000);
  const now = Math.max(tick, fetchedAt ?? 0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError('');

    fetchLatestTopics(controller.signal)
      .then((latest) => {
        setTopics(latest);
        setFetchedAt(Date.now());
        setStatus('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err.message || 'Something went wrong.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [requestId]);

  const reload = () => setRequestId((id) => id + 1);
  const isLoading = status === 'loading';
  const hasTopics = topics.length > 0;

  return (
    <>
      <header className="topbar">
        <div className="topbar__inner">
          <a className="brand" href={`${FORUM_URL}/latest`} target="_blank" rel="noopener noreferrer">
            <BrandMark />
            <span>
              <strong>freeCodeCamp</strong> Forum
            </span>
          </a>
          <button type="button" className="button button--light" onClick={reload} disabled={isLoading}>
            <RefreshIcon spinning={isLoading} />
            {isLoading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </header>

      <main className="page" aria-busy={isLoading}>
        <div className="intro">
          <div>
            <h1>Latest topics</h1>
            <p className="intro__lead">
              The most recently active conversations on the freeCodeCamp forum, newest first.
            </p>
          </div>
          {fetchedAt && (
            <p className="intro__status" aria-live="polite">
              {hasTopics ? `${topics.length} topics` : 'No topics'} · updated {formatClock(fetchedAt)}
            </p>
          )}
        </div>

        {status === 'error' && hasTopics && (
          <div className="notice" role="alert">
            <span>Couldn’t refresh the list: {error}</span>
            <button type="button" className="button button--small" onClick={reload}>
              Try again
            </button>
          </div>
        )}

        {!hasTopics && isLoading && <TopicsSkeleton />}

        {!hasTopics && status === 'error' && (
          <section className="panel panel--message" role="alert">
            <h2>We couldn’t load the forum</h2>
            <p>{error}</p>
            <button type="button" className="button" onClick={reload}>
              Try again
            </button>
          </section>
        )}

        {!hasTopics && status === 'ready' && (
          <section className="panel panel--message">
            <h2>No topics yet</h2>
            <p>The forum didn’t return any topics. Try refreshing in a moment.</p>
          </section>
        )}

        {hasTopics && <TopicTable topics={topics} now={now} />}
      </main>

      <footer className="footer">
        <p>
          Data from the <a href={FORUM_URL}>freeCodeCamp forum</a> via forum-proxy.freecodecamp.rocks.
          Built by <a href="https://github.com/luckyume">Jonathan Lucky Yap</a>.
        </p>
      </footer>
    </>
  );
}

function TopicTable({ topics, now }) {
  return (
    <div className="panel">
      <table className="topics" role="table">
        <caption className="sr-only">Latest forum topics</caption>
        <thead>
          <tr role="row">
            <th scope="col" role="columnheader">Topic</th>
            <th scope="col" role="columnheader">Posters</th>
            <th scope="col" role="columnheader" className="num">Replies</th>
            <th scope="col" role="columnheader" className="num">Views</th>
            <th scope="col" role="columnheader" className="num">Activity</th>
          </tr>
        </thead>
        <tbody>
          {topics.map((topic) => (
            <TopicRow key={topic.id} topic={topic} now={now} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopicRow({ topic, now }) {
  const activityTitle = `Created: ${formatFullDate(topic.createdAt)}\nLatest activity: ${formatFullDate(topic.activityAt)}`;

  return (
    <tr className="topic" role="row">
      <td className="topic__main" role="cell">
        <a className="topic__title" href={topic.url} target="_blank" rel="noopener noreferrer">
          {topic.pinned && <PinIcon />}
          {topic.closed && <LockIcon />}
          {topic.title}
        </a>
        {(topic.solved || topic.tags.length > 0) && (
          <div className="topic__meta">
            {topic.solved && (
              <span className="badge badge--solved">
                <CheckIcon /> Solved
              </span>
            )}
            {topic.tags.map((tag) => (
              <span className="badge" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </td>
      <td className="topic__posters" role="cell" data-label="Posters">
        <ul className="posters" aria-label={`People who posted in “${topic.title}”`}>
          {topic.posters.map((poster, index) => (
            <li key={`${poster.id}-${index}`}>
              <PosterLink poster={poster} />
            </li>
          ))}
        </ul>
      </td>
      <td className="num" role="cell" data-label="Replies">
        <span className="count" title={`${topic.replies.toLocaleString('en')} replies`}>
          {formatCount(topic.replies)}
        </span>
      </td>
      <td className="num" role="cell" data-label="Views">
        <span className="count" title={`${topic.views.toLocaleString('en')} views`}>
          {formatCount(topic.views)}
        </span>
      </td>
      <td className="num" role="cell" data-label="Activity">
        <a
          className="activity"
          href={topic.lastPostUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={activityTitle}
          aria-label={`Last activity ${longAgo(topic.activityAt, now)}, jump to the latest post`}
        >
          <time dateTime={topic.activityAt}>{shortAgo(topic.activityAt, now)}</time>
        </a>
      </td>
    </tr>
  );
}

function PosterLink({ poster }) {
  const [broken, setBroken] = useState(false);
  const label = `${poster.username} (${poster.role})`;

  return (
    <a
      className={`poster${poster.isLatest ? ' poster--latest' : ''}`}
      href={poster.profileUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
    >
      {poster.avatar && !broken ? (
        <img
          src={poster.avatar}
          alt=""
          width="32"
          height="32"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="poster__initial" style={{ background: colorFor(poster.username) }} aria-hidden="true">
          {poster.username.charAt(0).toUpperCase()}
        </span>
      )}
    </a>
  );
}

function TopicsSkeleton() {
  return (
    <div className="panel skeleton" aria-label="Loading topics">
      {Array.from({ length: 8 }, (_, i) => (
        <div className="skeleton__row" key={i}>
          <span className="skeleton__bar" style={{ width: `${45 + ((i * 17) % 40)}%` }} />
          <span className="skeleton__dots" />
          <span className="skeleton__bar skeleton__bar--short" />
        </div>
      ))}
    </div>
  );
}

/** Re-renders every `intervalMs` so relative times stay fresh. */
function useNow(intervalMs) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Stable pastel-ish color per username for avatar fallbacks. */
function colorFor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `hsl(${Math.abs(hash) % 360} 55% 45%)`;
}

/* ---------- Icons (inline SVG, no icon font needed) ---------- */

function BrandMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#ffd166" />
      <path
        d="M8 10.5A2.5 2.5 0 0 1 10.5 8h11a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5H15l-4.5 4v-4h0A2.5 2.5 0 0 1 8 17.5Z"
        fill="#0e1733"
      />
      <circle cx="12.5" cy="14" r="1.4" fill="#ffd166" />
      <circle cx="16" cy="14" r="1.4" fill="#ffd166" />
      <circle cx="19.5" cy="14" r="1.4" fill="#ffd166" />
    </svg>
  );
}

function RefreshIcon({ spinning }) {
  return (
    <svg className={`icon${spinning ? ' icon--spin' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg className="icon icon--inline" viewBox="0 0 24 24" role="img" aria-label="Pinned">
      <path d="M15 3l6 6-3 1-4 4 1 5-2 2-4-4-5 5-1-1 5-5-4-4 2-2 5 1 4-4z" fill="currentColor" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg className="icon icon--inline" viewBox="0 0 24 24" role="img" aria-label="Closed">
      <path
        d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z"
        fill="currentColor"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="icon icon--tiny" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
