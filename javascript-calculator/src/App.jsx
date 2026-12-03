import { useEffect, useReducer, useRef, useState } from 'react';
import {
  calculatorReducer,
  displayValue,
  formulaText,
  initialState
} from './calculator.js';

const digit = (value) => ({ type: 'digit', digit: value });
const operator = (value) => ({ type: 'operator', operator: value });

// Buttons in grid order (4 columns). `wide` buttons span two columns.
const KEYS = [
  { id: 'clear', label: 'AC', name: 'All clear', action: { type: 'clear' }, kind: 'danger', wide: true },
  { id: 'backspace', label: '⌫', name: 'Delete last digit', action: { type: 'backspace' }, kind: 'function' },
  { id: 'divide', label: '÷', name: 'Divide', action: operator('/'), kind: 'operator' },
  { id: 'seven', label: '7', action: digit('7') },
  { id: 'eight', label: '8', action: digit('8') },
  { id: 'nine', label: '9', action: digit('9') },
  { id: 'multiply', label: '×', name: 'Multiply', action: operator('*'), kind: 'operator' },
  { id: 'four', label: '4', action: digit('4') },
  { id: 'five', label: '5', action: digit('5') },
  { id: 'six', label: '6', action: digit('6') },
  { id: 'subtract', label: '−', name: 'Subtract', action: operator('-'), kind: 'operator' },
  { id: 'one', label: '1', action: digit('1') },
  { id: 'two', label: '2', action: digit('2') },
  { id: 'three', label: '3', action: digit('3') },
  { id: 'add', label: '+', name: 'Add', action: operator('+'), kind: 'operator' },
  { id: 'zero', label: '0', action: digit('0'), wide: true },
  { id: 'decimal', label: '.', name: 'Decimal point', action: { type: 'decimal' } },
  { id: 'equals', label: '=', name: 'Equals', action: { type: 'equals' }, kind: 'equals' }
];

const DIGIT_IDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

// Maps a keyboard key to the id of the matching on-screen button.
function buttonIdForKey(key) {
  if (/^[0-9]$/.test(key)) return DIGIT_IDS[Number(key)];
  switch (key) {
    case '+':
      return 'add';
    case '-':
      return 'subtract';
    case '*':
    case 'x':
    case 'X':
      return 'multiply';
    case '/':
      return 'divide';
    case '.':
    case ',':
      return 'decimal';
    case '=':
    case 'Enter':
      return 'equals';
    case 'Backspace':
      return 'backspace';
    case 'Escape':
    case 'Delete':
      return 'clear';
    default:
      return null;
  }
}

const KEY_BY_ID = Object.fromEntries(KEYS.map((key) => [key.id, key]));

function sizeClass(text) {
  if (text.length > 14) return 'screen__value is-tiny';
  if (text.length > 9) return 'screen__value is-small';
  return 'screen__value';
}

export default function App() {
  const [state, dispatch] = useReducer(calculatorReducer, initialState);
  const [pressedId, setPressedId] = useState(null);
  const pressTimerRef = useRef(null);

  // Keyboard support, with a short highlight on the matching button.
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const id = buttonIdForKey(event.key);
      if (!id) return;
      event.preventDefault();
      dispatch(KEY_BY_ID[id].action);
      setPressedId(id);
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = setTimeout(() => setPressedId(null), 120);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(pressTimerRef.current);
    };
  }, []);

  const display = displayValue(state);
  const formula = formulaText(state);

  return (
    <main className="page">
      <section className="calculator" aria-label="Calculator">
        <div className="screen">
          <div className="screen__formula" aria-hidden="true">
            {formula || ' '}
          </div>
          <div id="display" className={sizeClass(display)} aria-live="polite">
            {display}
          </div>
        </div>

        <div className="keypad">
          {KEYS.map((key) => {
            const classes = ['key', `key--${key.kind || 'digit'}`];
            if (key.wide) classes.push('key--wide');
            if (pressedId === key.id) classes.push('is-pressed');
            return (
              <button
                key={key.id}
                id={key.id}
                type="button"
                className={classes.join(' ')}
                aria-label={key.name}
                onClick={() => dispatch(key.action)}
              >
                {key.label}
              </button>
            );
          })}
        </div>
      </section>

      <p className="hint">Keyboard works too: digits, + − * /, Enter, Backspace, Esc.</p>
      <footer className="credit">
        JavaScript Calculator by{' '}
        <a href="https://github.com/luckyume" target="_blank" rel="noopener noreferrer">
          Jonathan Lucky Yap
        </a>
      </footer>
    </main>
  );
}
