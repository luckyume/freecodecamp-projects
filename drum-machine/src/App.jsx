import { useCallback, useEffect, useRef, useState } from 'react';
import PADS from './pads.js';

const PAD_BY_KEY = Object.fromEntries(PADS.map((pad) => [pad.key, pad]));

// Finds the pad for a keyboard event. The printed character wins, then the
// physical key (useful on non-Latin layouts), then the legacy keyCode.
function padForKeyEvent(event) {
  const candidates = [];
  if (typeof event.key === 'string' && event.key.length === 1) {
    candidates.push(event.key.toUpperCase());
  }
  if (typeof event.code === 'string' && event.code.startsWith('Key')) {
    candidates.push(event.code.slice(3));
  }
  if (event.keyCode) {
    candidates.push(String.fromCharCode(event.keyCode));
  }
  for (const candidate of candidates) {
    if (PAD_BY_KEY[candidate]) return PAD_BY_KEY[candidate];
  }
  return null;
}

export default function App() {
  const [display, setDisplay] = useState('Ready to play');
  const [activeKey, setActiveKey] = useState(null);
  const [volume, setVolume] = useState(80);
  const clipsRef = useRef({});
  const flashTimerRef = useRef(null);

  // Plays a pad's clip from the start. `play()` is called synchronously so
  // the clip starts within the same click or key press that triggered it.
  const trigger = useCallback((pad) => {
    const clip = clipsRef.current[pad.key];
    if (!clip) return;
    clip.currentTime = 0;
    const playing = clip.play();
    if (playing && typeof playing.catch === 'function') {
      playing.catch(() => {
        // Playback can be refused (e.g. autoplay rules); nothing to do.
      });
    }
    setDisplay(pad.name);
    setActiveKey(pad.key);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setActiveKey(null), 160);
  }, []);

  // Keyboard support for the whole page.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const pad = padForKeyEvent(event);
      if (pad) trigger(pad);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(flashTimerRef.current);
    };
  }, [trigger]);

  // Keep every clip at the selected volume.
  useEffect(() => {
    Object.values(clipsRef.current).forEach((clip) => {
      if (clip) clip.volume = volume / 100;
    });
  }, [volume]);

  function handleVolumeChange(event) {
    const value = Number(event.target.value);
    setVolume(value);
    setDisplay(`Volume ${value}%`);
  }

  return (
    <main className="stage">
      <div id="drum-machine" className="machine">
        <header className="machine__header">
          <p className="machine__brand">
            Beat<span>Pad</span>
          </p>
          <p className="machine__model">9-pad drum machine</p>
        </header>

        <div className="machine__body">
          <div className="pads" role="group" aria-label="Drum pads">
            {PADS.map((pad) => (
              <button
                key={pad.key}
                type="button"
                id={pad.id}
                className={pad.key === activeKey ? 'drum-pad is-active' : 'drum-pad'}
                data-sound={pad.name}
                aria-label={`${pad.name} (key ${pad.key})`}
                onClick={() => trigger(pad)}
              >
                {pad.key}
                <audio
                  ref={(node) => {
                    clipsRef.current[pad.key] = node;
                  }}
                  className="clip"
                  id={pad.key}
                  src={pad.src}
                  preload="auto"
                />
              </button>
            ))}
          </div>

          <div className="controls">
            <div className="screen">
              <span className="screen__label">Now playing</span>
              <p id="display" className="screen__text" aria-live="polite">
                {display}
              </p>
            </div>

            <label className="volume">
              <span className="volume__label">
                Volume <output>{volume}%</output>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={volume}
                onChange={handleVolumeChange}
              />
            </label>

            <p className="hint">
              Tap a pad or use your keyboard:
              <br />
              <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> &middot; <kbd>A</kbd> <kbd>S</kbd>{' '}
              <kbd>D</kbd> &middot; <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd>
            </p>
          </div>
        </div>
      </div>

      <footer className="credit">
        Drum Machine by{' '}
        <a href="https://github.com/luckyume" target="_blank" rel="noopener noreferrer">
          Jonathan Lucky Yap
        </a>
      </footer>
    </main>
  );
}
