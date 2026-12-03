import { useCallback, useEffect, useReducer, useState } from 'react';
import DungeonMap from './DungeonMap.jsx';
import { createGame, gameReducer } from './game.js';
import { DPad, EndScreen, FoeCard, Hud, Legend, MessageLog } from './Panels.jsx';

const KEY_DIRECTIONS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};

const WIDE_VIEW = { cols: 25, rows: 17 };
const NARROW_VIEW = { cols: 15, rows: 15 };
const NARROW_QUERY = '(max-width: 560px)';

function randomSeed() {
  if (window.crypto?.getRandomValues) return window.crypto.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 2 ** 32);
}

/** `?seed=123` replays one particular dungeon; otherwise every game is new. */
function initialSeed() {
  const value = Number.parseInt(new URLSearchParams(window.location.search).get('seed') ?? '', 10);
  return Number.isFinite(value) ? value >>> 0 : randomSeed();
}

/** Fewer, bigger tiles on phones. */
function useViewSize() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(NARROW_QUERY);
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return narrow ? NARROW_VIEW : WIDE_VIEW;
}

export default function App() {
  const [game, dispatch] = useReducer(gameReducer, null, () => createGame(initialSeed()));
  const view = useViewSize();
  const move = useCallback((dx, dy) => dispatch({ type: 'move', dx, dy }), []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const direction = KEY_DIRECTIONS[key];
      if (!direction) return;
      event.preventDefault(); // keep the arrow keys from scrolling the page
      move(direction[0], direction[1]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move]);

  const newGame = () => dispatch({ type: 'new-game', seed: randomSeed() });

  return (
    <div className="app">
      <header className="masthead">
        <div>
          <h1>
            Lantern <span>Deep</span>
          </h1>
          <p>A roguelike dungeon crawler. Grow stronger, descend four floors and defeat the Hollow King.</p>
        </div>
        <div className="masthead__actions">
          <button type="button" className="button" onClick={() => dispatch({ type: 'toggle-darkness' })}>
            {game.darkness ? 'Light up the map' : 'Bring back the dark'}
          </button>
          <button type="button" className="button button--primary" onClick={newGame}>
            New game
          </button>
        </div>
      </header>

      <div className="layout">
        <section className="stage" aria-label="Dungeon">
          <Hud game={game} />
          <div className="viewport">
            <DungeonMap game={game} view={view} />
            {game.status !== 'playing' && <EndScreen game={game} onRestart={newGame} />}
          </div>
          <p className="help">
            Move with the <kbd>arrow keys</kbd> or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>. Walk into an enemy to
            fight it and onto items to pick them up.
          </p>
          <DPad onMove={move} />
        </section>

        <aside className="sidebar">
          <FoeCard foe={game.foe} />
          <MessageLog messages={game.messages} />
          <Legend />
        </aside>
      </div>

      <footer className="footer">
        Built by <a href="https://github.com/luckyume">Jonathan Lucky Yap</a> for the freeCodeCamp take-home projects.
      </footer>
    </div>
  );
}
