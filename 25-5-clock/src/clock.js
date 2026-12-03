// Timer logic for the 25 + 5 clock as a pure reducer.
//
// The countdown is driven by 'tick' actions (one per second). Each tick
// removes exactly one second, so the display always steps 25:00, 24:59, ...
// When a countdown reaches 00:00 it stays there for one tick, then the other
// countdown (session <-> break) starts from its full length.

export const MIN_LENGTH = 1;
export const MAX_LENGTH = 60;

export function createInitialState() {
  return {
    breakLength: 5,
    sessionLength: 25,
    mode: 'session', // 'session' | 'break'
    timeLeft: 25 * 60, // seconds
    running: false,
    alarms: 0 // increases every time a countdown reaches 00:00
  };
}

export function lengthOf(state, mode) {
  return mode === 'session' ? state.sessionLength : state.breakLength;
}

export function clockReducer(state, action) {
  switch (action.type) {
    case 'adjust': {
      // Lengths can only be changed while the clock is stopped.
      if (state.running) return state;
      const key = action.target === 'break' ? 'breakLength' : 'sessionLength';
      const length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, state[key] + action.delta));
      if (length === state[key]) return state;
      const next = { ...state, [key]: length };
      // The stopped countdown of the same kind starts over with the new length.
      if (state.mode === action.target) next.timeLeft = length * 60;
      return next;
    }
    case 'toggle':
      return { ...state, running: !state.running };
    case 'tick': {
      if (!state.running) return state;
      if (state.timeLeft > 0) {
        const timeLeft = state.timeLeft - 1;
        return {
          ...state,
          timeLeft,
          alarms: timeLeft === 0 ? state.alarms + 1 : state.alarms
        };
      }
      const mode = state.mode === 'session' ? 'break' : 'session';
      return { ...state, mode, timeLeft: lengthOf(state, mode) * 60 };
    }
    case 'reset':
      return createInitialState();
    default:
      return state;
  }
}

// 1500 -> "25:00", 59 -> "00:59", 3600 -> "60:00"
export function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
