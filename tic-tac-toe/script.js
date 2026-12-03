'use strict';

/* Page code for Tic Tac Toe. The rules and the computer player live in ai.js. */

const COMPUTER_DELAY = 450;  // a short "thinking" pause feels more natural
const RESET_DELAY = 1800;    // how long the result stays up before the board clears
const CASUAL_MISTAKE_RATE = 0.35;

const MARK_SVG = {
  X: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="mark mark--x" pathLength="1" d="M26 26L74 74M74 26L26 74"/></svg>',
  O: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle class="mark mark--o" pathLength="1" cx="50" cy="50" r="26"/></svg>'
};

const ui = {
  setup: document.getElementById('setup'),
  sideButtons: [...document.querySelectorAll('[data-side]')],
  levelInputs: [...document.querySelectorAll('input[name="level"]')],
  game: document.getElementById('game'),
  status: document.getElementById('status'),
  board: document.getElementById('board'),
  cells: [...document.querySelectorAll('.cell')],
  labelPlayer: document.getElementById('label-player'),
  labelComputer: document.getElementById('label-computer'),
  scorePlayer: document.getElementById('score-player'),
  scoreDraw: document.getElementById('score-draw'),
  scoreComputer: document.getElementById('score-computer'),
  restart: document.getElementById('restart'),
  changeSide: document.getElementById('change-side')
};

const state = {
  player: 'X',
  computer: 'O',
  level: 'unbeatable',
  board: Array(9).fill(null),
  turn: 'X',            // X always moves first
  over: false,
  winningLine: null,
  scores: { player: 0, draw: 0, computer: 0 }
};

let pendingTimer = null;

function schedule(callback, delay) {
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(callback, delay);
}

function cancelPending() {
  clearTimeout(pendingTimer);
  pendingTimer = null;
}

/* ---------- Game flow ---------- */

function startMatch(side) {
  state.player = side;
  state.computer = TicTacToe.opponentOf(side);
  state.level = ui.levelInputs.find((input) => input.checked).value;
  state.scores = { player: 0, draw: 0, computer: 0 };

  ui.labelPlayer.textContent = `You (${state.player})`;
  ui.labelComputer.textContent = `Computer (${state.computer})`;
  ui.game.dataset.player = state.player;
  ui.setup.hidden = true;
  ui.game.hidden = false;

  newRound();
  ui.cells[4].focus();
}

function newRound() {
  cancelPending();
  state.board = Array(9).fill(null);
  state.turn = 'X';
  state.over = false;
  state.winningLine = null;

  if (state.turn === state.computer) {
    computerTurn();
  } else {
    setStatus(`Your turn. You are ${state.player}.`);
    render();
  }
}

function computerTurn() {
  setStatus('The computer is thinking…');
  render();
  schedule(() => {
    const careless = state.level === 'casual' && Math.random() < CASUAL_MISTAKE_RATE;
    const move = careless
      ? TicTacToe.randomMove(state.board)
      : TicTacToe.bestMove(state.board, state.computer);
    play(move, state.computer);
  }, COMPUTER_DELAY);
}

function play(index, mark) {
  state.board[index] = mark;

  const winner = TicTacToe.findWinner(state.board);
  if (winner || TicTacToe.emptyCells(state.board).length === 0) {
    finishRound(winner);
    return;
  }

  state.turn = TicTacToe.opponentOf(mark);
  if (state.turn === state.computer) {
    computerTurn();
  } else {
    setStatus(`Your turn. You are ${state.player}.`);
    render();
  }
}

function finishRound(winner) {
  state.over = true;
  state.winningLine = winner ? winner.line : null;

  let result;
  if (!winner) {
    state.scores.draw += 1;
    result = 'It’s a draw!';
  } else if (winner.mark === state.player) {
    state.scores.player += 1;
    result = 'You win!';
  } else {
    state.scores.computer += 1;
    result = 'The computer wins this round.';
  }

  setStatus(`${result} A new round starts in a moment…`);
  render();
  schedule(newRound, RESET_DELAY); // the game resets on its own once it is over
}

function handleCellClick(index) {
  if (state.over || state.turn !== state.player || state.board[index]) return;
  play(index, state.player);
}

function showSetup() {
  cancelPending();
  ui.game.hidden = true;
  ui.setup.hidden = false;
  ui.sideButtons[0].focus();
}

/* ---------- Rendering ---------- */

function setStatus(message) {
  ui.status.textContent = message;
}

function cellName(index) {
  return `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}`;
}

function render() {
  const locked = state.over || state.turn !== state.player;
  ui.board.classList.toggle('is-locked', locked);

  ui.cells.forEach((cell, index) => {
    const mark = state.board[index] || '';
    if (cell.dataset.mark !== mark) {
      cell.dataset.mark = mark;
      cell.innerHTML = mark ? MARK_SVG[mark] : '';
    }
    cell.classList.toggle('is-winning', Boolean(state.winningLine && state.winningLine.includes(index)));
    cell.setAttribute('aria-disabled', String(locked || Boolean(mark)));
    cell.setAttribute('aria-label', `${cellName(index)}, ${mark || 'empty'}`);
  });

  ui.scorePlayer.textContent = state.scores.player;
  ui.scoreDraw.textContent = state.scores.draw;
  ui.scoreComputer.textContent = state.scores.computer;
}

/* ---------- Events ---------- */

ui.sideButtons.forEach((button) => {
  button.addEventListener('click', () => startMatch(button.dataset.side));
});

ui.cells.forEach((cell, index) => {
  cell.addEventListener('click', () => handleCellClick(index));
});

ui.restart.addEventListener('click', newRound);
ui.changeSide.addEventListener('click', showSetup);
