'use strict';

/*
 * Simon memory game
 *
 * The game plays a random series of coloured pads; the player repeats it.
 * Every correct repeat adds one step, and 20 correct steps win the game.
 * Sounds are made with the Web Audio API, so nothing has to be downloaded.
 */

const WIN_LENGTH = 20;
const PAD_TONES = [415.3, 310, 252, 209.1]; // green, red, yellow, blue (the original game's pitches, in Hz)
const ERROR_TONE = 92;
const PRESS_LENGTH = 300;  // how long a pad stays lit when the player presses it (ms)
const PAUSE_AFTER_ERROR = 1800;

const ui = {
  simon: document.getElementById('simon'),
  pads: [...document.querySelectorAll('.pad')],
  count: document.getElementById('count'),
  start: document.getElementById('start'),
  startLabel: document.getElementById('start-label'),
  strict: document.getElementById('strict'),
  strictLed: document.getElementById('strict-led'),
  message: document.getElementById('message')
};

const game = {
  sequence: [],   // pad indexes, in the order they are played
  position: 0,    // how many steps the player has repeated so far this round
  strict: false,
  phase: 'idle',  // idle | playback | input | wait | error | won
  run: 0          // changes with every new game, so stale timers know to stop
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomPad = () => Math.floor(Math.random() * ui.pads.length);
const stepsText = (count) => `${count} step${count === 1 ? '' : 's'}`;

/* ---------- Sound ---------- */

let audio = null;

// Browsers only allow sound after the player interacts with the page,
// so the audio context is created (or resumed) on the first click.
function audioContext() {
  if (!audio) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audio = new AudioContextClass();
  }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

function playTone(frequency, durationMs, wave = 'triangle', volume = 0.3) {
  const context = audioContext();
  if (!context) return;

  const start = context.currentTime;
  const end = start + durationMs / 1000;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = wave;
  oscillator.frequency.value = frequency;
  // Short fades at both ends avoid clicking noises.
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.setValueAtTime(volume, Math.max(start + 0.02, end - 0.06));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}

/* ---------- Lights and display ---------- */

const lightTimers = new Map();

function lightPad(index, durationMs) {
  const pad = ui.pads[index];
  clearTimeout(lightTimers.get(index));
  pad.classList.add('is-lit');
  lightTimers.set(index, setTimeout(() => pad.classList.remove('is-lit'), durationMs));
}

function clearLights() {
  ui.pads.forEach((pad, index) => {
    clearTimeout(lightTimers.get(index));
    pad.classList.remove('is-lit');
  });
}

function showCount(text) {
  ui.count.textContent = text;
  ui.count.classList.toggle('is-dim', text === '--');
}

function showStepCount() {
  showCount(String(game.sequence.length).padStart(2, '0'));
}

function setPhase(phase) {
  game.phase = phase;
  ui.simon.dataset.phase = phase;
}

function setMessage(text, tone = '') {
  ui.message.textContent = text;
  ui.message.dataset.tone = tone;
}

function shakeBoard() {
  ui.simon.classList.remove('is-error');
  void ui.simon.offsetWidth; // restart the CSS animation
  ui.simon.classList.add('is-error');
}

/* ---------- Game flow ---------- */

// Faster playback as the series grows, like the original toy.
function playbackTiming(length) {
  if (length >= 13) return { on: 240, gap: 90 };
  if (length >= 9) return { on: 320, gap: 110 };
  if (length >= 5) return { on: 400, gap: 130 };
  return { on: 480, gap: 150 };
}

async function playSequence(run) {
  setPhase('playback');
  setMessage(`Watch closely: ${stepsText(game.sequence.length)}.`);
  await wait(800);

  const { on, gap } = playbackTiming(game.sequence.length);
  for (const padIndex of game.sequence) {
    if (run !== game.run) return;
    lightPad(padIndex, on);
    playTone(PAD_TONES[padIndex], on);
    await wait(on + gap);
  }

  if (run !== game.run) return;
  game.position = 0;
  setPhase('input');
  setMessage(`Your turn: repeat ${stepsText(game.sequence.length)}.`);
}

function newGame() {
  game.run += 1;
  clearLights();
  game.sequence = [randomPad()];
  game.position = 0;
  showStepCount();
  ui.startLabel.textContent = 'Restart';
  ui.start.setAttribute('aria-label', 'Restart game from one step');
  playSequence(game.run);
}

async function nextRound(run) {
  setPhase('wait');
  setMessage('Correct! Adding one more step…');
  await wait(900);
  if (run !== game.run) return;
  game.sequence.push(randomPad());
  showStepCount();
  playSequence(run);
}

async function mistake(index) {
  const run = game.run;
  setPhase('error');
  lightPad(index, 500);
  playTone(ERROR_TONE, 650, 'sawtooth', 0.22);
  showCount('!!');
  shakeBoard();
  setMessage(
    game.strict
      ? 'Wrong pad! Strict mode is on, so a new series starts from step 1.'
      : 'Wrong pad! Watch the same series again and try once more.',
    'error'
  );

  await wait(PAUSE_AFTER_ERROR);
  if (run !== game.run) return;
  if (game.strict) {
    newGame();
  } else {
    showStepCount();
    playSequence(run);
  }
}

async function victory() {
  const run = game.run;
  setPhase('won');
  showCount('**');
  setMessage(`You won! You repeated all ${WIN_LENGTH} steps. A new game starts in a moment…`, 'win');

  // A little light show: two laps around the board with rising notes.
  const lap = [0, 1, 3, 2]; // green, red, blue, yellow (clockwise)
  for (let i = 0; i < lap.length * 2; i += 1) {
    if (run !== game.run) return;
    const padIndex = lap[i % lap.length];
    lightPad(padIndex, 140);
    playTone(PAD_TONES[padIndex] * (i < lap.length ? 1 : 2), 140, 'triangle', 0.22);
    await wait(170);
  }

  await wait(2600);
  if (run !== game.run) return;
  newGame();
}

function pressPad(index) {
  if (game.phase !== 'input') return;

  if (index !== game.sequence[game.position]) {
    mistake(index);
    return;
  }

  lightPad(index, PRESS_LENGTH);
  playTone(PAD_TONES[index], PRESS_LENGTH);
  game.position += 1;
  if (game.position < game.sequence.length) return;

  // The whole series was repeated correctly.
  if (game.sequence.length === WIN_LENGTH) {
    victory();
  } else {
    nextRound(game.run);
  }
}

/* ---------- Events ---------- */

ui.pads.forEach((pad, index) => {
  // React as soon as the pad is touched or clicked, not when it is released.
  pad.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    audioContext();
    pressPad(index);
  });
  // Enter or Space on a focused pad fires a click with detail 0.
  pad.addEventListener('click', (event) => {
    if (event.detail === 0) pressPad(index);
  });
});

ui.start.addEventListener('click', () => {
  audioContext();
  newGame();
});

ui.strict.addEventListener('click', () => {
  game.strict = !game.strict;
  ui.strict.setAttribute('aria-pressed', String(game.strict));
  ui.strictLed.classList.toggle('is-on', game.strict);
  if (game.phase === 'idle') {
    setMessage(game.strict
      ? 'Strict mode on: one mistake and the game starts over with a new series.'
      : 'Strict mode off: after a mistake you can try the same series again.');
  }
});
