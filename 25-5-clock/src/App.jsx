import { useEffect, useReducer, useRef } from 'react';
import {
  MAX_LENGTH,
  MIN_LENGTH,
  clockReducer,
  createInitialState,
  formatTime,
  lengthOf
} from './clock.js';

const RING_RADIUS = 46;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function LengthControl({ type, label, value, locked, onAdjust }) {
  return (
    <div className="length">
      <h2 id={`${type}-label`} className="length__label">
        {label}
      </h2>
      <div className="length__row">
        <button
          id={`${type}-decrement`}
          type="button"
          className="round-button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={locked || value <= MIN_LENGTH}
          onClick={() => onAdjust(-1)}
        >
          −
        </button>
        <span id={`${type}-length`} className="length__value">
          {value}
        </span>
        <button
          id={`${type}-increment`}
          type="button"
          className="round-button"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={locked || value >= MAX_LENGTH}
          onClick={() => onAdjust(1)}
        >
          +
        </button>
      </div>
      <span className="length__unit">minutes</span>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [state, dispatch] = useReducer(clockReducer, undefined, createInitialState);
  const beepRef = useRef(null);
  const { breakLength, sessionLength, mode, timeLeft, running, alarms } = state;
  const modeLabel = mode === 'session' ? 'Session' : 'Break';

  // One tick per second while running.
  useEffect(() => {
    if (!running) return undefined;
    const intervalId = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(intervalId);
  }, [running]);

  // Ring the alarm each time a countdown reaches 00:00.
  useEffect(() => {
    const beep = beepRef.current;
    if (alarms === 0 || !beep) return;
    beep.currentTime = 0;
    const playing = beep.play();
    if (playing && typeof playing.catch === 'function') {
      playing.catch(() => {
        // Playback can be refused (e.g. autoplay rules); nothing to do.
      });
    }
  }, [alarms]);

  // Show the countdown in the browser tab while the clock runs.
  useEffect(() => {
    document.title = running
      ? `${formatTime(timeLeft)} · ${modeLabel} | 25 + 5 Clock`
      : '25 + 5 Clock';
  }, [running, timeLeft, modeLabel]);

  function handleReset() {
    const beep = beepRef.current;
    if (beep) {
      beep.pause();
      beep.currentTime = 0;
    }
    dispatch({ type: 'reset' });
  }

  const progress = timeLeft / (lengthOf(state, mode) * 60);

  return (
    <main className={`page page--${mode}`}>
      <section className="clock">
        <header className="clock__header">
          <h1 className="clock__title">25 + 5 Clock</h1>
          <p className="clock__subtitle">Focus for a session, then take a short break.</p>
        </header>

        <div className="lengths">
          <LengthControl
            type="break"
            label="Break Length"
            value={breakLength}
            locked={running}
            onAdjust={(delta) => dispatch({ type: 'adjust', target: 'break', delta })}
          />
          <LengthControl
            type="session"
            label="Session Length"
            value={sessionLength}
            locked={running}
            onAdjust={(delta) => dispatch({ type: 'adjust', target: 'session', delta })}
          />
        </div>

        <div className="timer">
          <svg className="timer__ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="timer__track" cx="50" cy="50" r={RING_RADIUS} />
            <circle
              className="timer__progress"
              cx="50"
              cy="50"
              r={RING_RADIUS}
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH * (1 - progress)}
            />
          </svg>
          <div className="timer__face">
            <h2 id="timer-label" className="timer__label" aria-live="polite">
              {modeLabel}
            </h2>
            <div id="time-left" className="timer__time">
              {formatTime(timeLeft)}
            </div>
            <p className="timer__state">{running ? 'running' : 'paused'}</p>
          </div>
        </div>

        <div className="controls">
          <button
            id="start_stop"
            type="button"
            className="pill-button pill-button--primary"
            onClick={() => dispatch({ type: 'toggle' })}
          >
            {running ? <PauseIcon /> : <PlayIcon />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button id="reset" type="button" className="pill-button" onClick={handleReset}>
            <ResetIcon />
            Reset
          </button>
        </div>

        <audio id="beep" ref={beepRef} src="beep.mp3" preload="auto" />
      </section>

      <footer className="credit">
        25 + 5 Clock by{' '}
        <a href="https://github.com/luckyume" target="_blank" rel="noopener noreferrer">
          Jonathan Lucky Yap
        </a>
      </footer>
    </main>
  );
}
