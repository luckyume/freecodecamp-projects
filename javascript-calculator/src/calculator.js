// Calculator logic as a pure reducer.
//
// It uses "formula" logic: the whole expression is evaluated when "=" is
// pressed, and × / ÷ are applied before + / − (so 3 + 5 × 6 − 2 ÷ 4 = 32.5).
//
// State:
//   tokens    committed numbers and operators; when not empty it always ends
//             with an operator, e.g. ['3', '+', '5', '*']
//   entry     the number being typed: '0' at start, '' right after an
//             operator, '-' when a negative sign was typed after an operator
//   evaluated set right after "=": { expression, error }; entry then holds
//             the result (or 'Error')

export const initialState = { tokens: [], entry: '0', evaluated: null };

export const OPERATOR_SYMBOLS = { '+': '+', '-': '−', '*': '×', '/': '÷' };

const MAX_DIGITS = 16;

function digitCount(text) {
  return text.replace(/\D/g, '').length;
}

// "5." -> "5" (a trailing decimal point adds nothing once the number is done).
function finishNumber(entry) {
  return entry.endsWith('.') ? entry.slice(0, -1) : entry;
}

// Evaluates ['3', '+', '5', '*', '6'] with the usual operator precedence.
export function evaluateTokens(tokens) {
  const terms = [Number(tokens[0])];
  for (let i = 1; i < tokens.length; i += 2) {
    const operator = tokens[i];
    const value = Number(tokens[i + 1]);
    const last = terms.length - 1;
    if (operator === '*') terms[last] *= value;
    else if (operator === '/') terms[last] /= value;
    else terms.push(operator === '-' ? -value : value);
  }
  return terms.reduce((sum, term) => sum + term, 0);
}

// Rounds away floating point noise (0.1 + 0.2 -> "0.3") and keeps 12
// significant digits (2 ÷ 7 -> "0.285714285714").
export function formatNumber(value) {
  const rounded = Number(value.toPrecision(12));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function inputDigit(state, digit) {
  if (state.evaluated) return { ...initialState, entry: digit };
  const { entry } = state;
  if (entry === '0') return { ...state, entry: digit }; // no leading zeros
  if (entry === '-0') return { ...state, entry: `-${digit}` };
  if (digitCount(entry) >= MAX_DIGITS) return state;
  return { ...state, entry: entry + digit };
}

function inputDecimal(state) {
  if (state.evaluated) return { ...initialState, entry: '0.' };
  const { entry } = state;
  if (entry.includes('.')) return state; // only one decimal point per number
  if (entry === '' || entry === '-') return { ...state, entry: `${entry}0.` };
  return { ...state, entry: `${entry}.` };
}

function inputOperator(state, operator) {
  if (state.evaluated) {
    if (state.evaluated.error) return state;
    // Continue from the previous result.
    return { tokens: [state.entry, operator], entry: '', evaluated: null };
  }
  const { tokens, entry } = state;
  if (entry === '') {
    // An operator was just entered: "-" starts a negative number,
    // any other operator replaces the previous one.
    if (operator === '-') return { ...state, entry: '-' };
    return { ...state, tokens: [...tokens.slice(0, -1), operator] };
  }
  if (entry === '-') {
    // e.g. "5 × − +": drop the negative sign and use the last operator.
    if (operator === '-') return state;
    return { ...state, entry: '', tokens: [...tokens.slice(0, -1), operator] };
  }
  return { ...state, tokens: [...tokens, finishNumber(entry), operator], entry: '' };
}

function evaluate(state) {
  if (state.evaluated) return state;
  const { entry } = state;
  // A trailing operator (or lone negative sign) is ignored.
  const expression =
    entry === '' || entry === '-'
      ? state.tokens.slice(0, -1)
      : [...state.tokens, finishNumber(entry)];
  if (expression.length === 0) return state;

  const value = evaluateTokens(expression);
  if (!Number.isFinite(value)) {
    return { tokens: [], entry: 'Error', evaluated: { expression, error: true } };
  }
  return { tokens: [], entry: formatNumber(value), evaluated: { expression, error: false } };
}

function backspace(state) {
  if (state.evaluated) return state.evaluated.error ? initialState : state;
  const { tokens, entry } = state;
  if (entry === '') {
    // Remove the operator and go back to editing the number before it.
    return { ...state, tokens: tokens.slice(0, -2), entry: tokens[tokens.length - 2] };
  }
  const shorter = entry.slice(0, -1);
  if (tokens.length === 0 && (shorter === '' || shorter === '-')) {
    return { ...state, entry: '0' };
  }
  return { ...state, entry: shorter };
}

export function calculatorReducer(state, action) {
  switch (action.type) {
    case 'digit':
      return inputDigit(state, action.digit);
    case 'decimal':
      return inputDecimal(state);
    case 'operator':
      return inputOperator(state, action.operator);
    case 'equals':
      return evaluate(state);
    case 'backspace':
      return backspace(state);
    case 'clear':
      return initialState;
    default:
      return state;
  }
}

// Text for the main display: the current number, or the operator just typed.
export function displayValue(state) {
  if (state.entry !== '') return state.entry;
  const lastOperator = state.tokens[state.tokens.length - 1];
  return OPERATOR_SYMBOLS[lastOperator] || '0';
}

// Text for the small expression line above the display.
export function formulaText(state) {
  const pretty = (tokens) =>
    tokens.map((token) => OPERATOR_SYMBOLS[token] || token).join(' ');
  if (state.evaluated) return `${pretty(state.evaluated.expression)} =`;
  return `${pretty(state.tokens)} ${state.entry}`.trim();
}
