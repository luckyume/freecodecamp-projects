import { useEffect, useState } from 'react';
import LifeBoard from './LifeBoard.jsx';
import { createWorld, nextGeneration, paintCells } from './life.js';

const SIZES = [
  { id: 'small', label: 'Small', cols: 50, rows: 30 },
  { id: 'medium', label: 'Medium', cols: 70, rows: 50 },
  { id: 'large', label: 'Large', cols: 100, rows: 80 },
];

const SPEEDS = [
  { id: 'slow', label: 'Slow', delay: 400 },
  { id: 'normal', label: 'Normal', delay: 140 },
  { id: 'fast', label: 'Fast', delay: 50 },
];

const RANDOM_DENSITY = 0.3;
const numberFormat = new Intl.NumberFormat('en');

export default function App() {
  const [sizeId, setSizeId] = useState('medium');
  const [speedId, setSpeedId] = useState('normal');
  const [running, setRunning] = useState(true);
  const [world, setWorld] = useState(() => {
    const size = SIZES.find((option) => option.id === 'medium');
    return createWorld(size.cols, size.rows, RANDOM_DENSITY);
  });
  const speed = SPEEDS.find((option) => option.id === speedId);

  // While running, advance one generation every `speed.delay` ms.
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setWorld(nextGeneration), speed.delay);
    return () => clearInterval(timer);
  }, [running, speed.delay]);

  const changeSize = (id) => {
    const size = SIZES.find((option) => option.id === id);
    setSizeId(id);
    setWorld(createWorld(size.cols, size.rows, RANDOM_DENSITY));
  };

  const clearBoard = () => {
    setRunning(false);
    setWorld(createWorld(world.cols, world.rows));
  };

  const randomize = () => setWorld(createWorld(world.cols, world.rows, RANDOM_DENSITY));
  const step = () => setWorld(nextGeneration);
  const paint = (points, alive) => setWorld((current) => paintCells(current, points, alive));

  return (
    <>
      <header className="hero">
        <h1>
          Conway’s <span>Game of Life</span>
        </h1>
        <p>Draw on the board with your mouse or finger, then press Start and watch the colony evolve.</p>
      </header>

      <main className="layout">
        <section className="stage" aria-label="Simulation">
          <div className="stats">
            <div className="stat">
              <span className="stat__label">Generation</span>
              <span className="stat__value" id="generation">
                {numberFormat.format(world.generation)}
              </span>
            </div>
            <div className="stat">
              <span className="stat__label">Population</span>
              <span className="stat__value" id="population">
                {numberFormat.format(world.population)}
              </span>
            </div>
            <span className={`status ${running ? 'status--running' : ''}`}>{running ? 'Running' : 'Paused'}</span>
          </div>
          <LifeBoard world={world} onPaint={paint} />
        </section>

        <aside className="controls" aria-label="Controls">
          <div className="buttons">
            <button
              type="button"
              className={`button ${running ? 'button--pause' : 'button--start'}`}
              onClick={() => setRunning((value) => !value)}
            >
              {running ? 'Pause' : 'Start'}
            </button>
            <button type="button" className="button" onClick={step} disabled={running}>
              Step
            </button>
            <button type="button" className="button" onClick={randomize}>
              Randomize
            </button>
            <button type="button" className="button" onClick={clearBoard}>
              Clear
            </button>
          </div>

          <Segmented
            legend="Board size"
            name="size"
            options={SIZES.map((size) => ({ ...size, hint: `${size.cols}×${size.rows}` }))}
            value={sizeId}
            onChange={changeSize}
          />
          <Segmented legend="Speed" name="speed" options={SPEEDS} value={speedId} onChange={setSpeedId} />

          <div className="legend" aria-label="Cell colors">
            <span>
              <i className="swatch swatch--newborn" /> Newborn
            </span>
            <span>
              <i className="swatch swatch--young" /> Young
            </span>
            <span>
              <i className="swatch swatch--old" /> Old
            </span>
          </div>

          <details className="rules">
            <summary>How it works</summary>
            <ul>
              <li>A live cell with fewer than two live neighbours dies.</li>
              <li>A live cell with two or three live neighbours lives on.</li>
              <li>A live cell with more than three live neighbours dies.</li>
              <li>A dead cell with exactly three live neighbours comes alive.</li>
            </ul>
            <p>The edges wrap around, so the board behaves like the surface of a donut.</p>
          </details>
        </aside>
      </main>

      <footer className="footer">
        Built by <a href="https://github.com/luckyume">Jonathan Lucky Yap</a> · Rules by John Horton Conway
      </footer>
    </>
  );
}

function Segmented({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="segmented">
      <legend>{legend}</legend>
      <div className="segmented__options">
        {options.map((option) => (
          <label key={option.id} className="segmented__option">
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            <span>
              {option.label}
              {option.hint && <small>{option.hint}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
