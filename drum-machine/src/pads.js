// The nine pads, in keyboard order (top row Q W E, middle A S D, bottom Z X C).
// Samples: freeCodeCamp's drum sounds, stored locally in ../audio.
const PADS = [
  { key: 'Q', id: 'heater-1', name: 'Heater 1', src: 'audio/Heater-1.mp3' },
  { key: 'W', id: 'heater-2', name: 'Heater 2', src: 'audio/Heater-2.mp3' },
  { key: 'E', id: 'heater-3', name: 'Heater 3', src: 'audio/Heater-3.mp3' },
  { key: 'A', id: 'heater-4', name: 'Heater 4', src: 'audio/Heater-4_1.mp3' },
  { key: 'S', id: 'clap', name: 'Clap', src: 'audio/Heater-6.mp3' },
  { key: 'D', id: 'open-hi-hat', name: 'Open Hi-Hat', src: 'audio/Dsc_Oh.mp3' },
  { key: 'Z', id: 'kick-n-hat', name: "Kick 'n' Hat", src: 'audio/Kick_n_Hat.mp3' },
  { key: 'X', id: 'kick', name: 'Kick', src: 'audio/RP4_KICK_1.mp3' },
  { key: 'C', id: 'closed-hi-hat', name: 'Closed Hi-Hat', src: 'audio/Cev_H2.mp3' }
];

export default PADS;
