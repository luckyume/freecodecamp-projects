// Tiny hand-drawn SVG sprites on a 16×16 grid (no image files or emoji fonts needed).

const SPRITES = {
  player: (
    <>
      <circle cx="12.6" cy="8.6" r="2.8" fill="#ffd166" opacity="0.35" />
      <path d="M4 15c0-3.6 1.8-6 4-6s4 2.4 4 6z" fill="#5b8cff" />
      <circle cx="8" cy="5.3" r="2.7" fill="#f3d2b3" />
      <path d="M5.1 4.7a2.9 2.9 0 0 1 5.8 0c-.9-.6-1.9-.9-2.9-.9s-2 .3-2.9.9z" fill="#3b2a20" />
      <path d="M11.4 8.6H9.8" stroke="#c9a227" strokeWidth="0.8" />
      <circle cx="12.6" cy="8.6" r="1.3" fill="#ffd166" />
    </>
  ),
  rat: (
    <>
      <path d="M2.4 11.6c-1-1.6.1-3 1.5-2.4" stroke="#d29c9c" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <ellipse cx="7.4" cy="10.6" rx="4.6" ry="3.2" fill="#9d978c" />
      <circle cx="11.8" cy="8.9" r="2.4" fill="#aca59a" />
      <circle cx="11.1" cy="6.8" r="1.1" fill="#d6a3a3" />
      <circle cx="12.6" cy="8.5" r="0.55" fill="#ff4d4d" />
      <circle cx="14.2" cy="9.5" r="0.5" fill="#4a3c3c" />
    </>
  ),
  goblin: (
    <>
      <path d="M1.4 6.4 5 8l.3 2.4zM14.6 6.4 11 8l-.3 2.4z" fill="#3f9142" />
      <ellipse cx="8" cy="9.4" rx="4.3" ry="4.6" fill="#59b85d" />
      <circle cx="6.3" cy="8.6" r="0.95" fill="#ffe14d" />
      <circle cx="9.7" cy="8.6" r="0.95" fill="#ffe14d" />
      <path d="M6.2 11.5h3.6l-.6.9H6.8z" fill="#22401f" />
    </>
  ),
  skeleton: (
    <>
      <path
        d="M8 1.8a5.6 5.6 0 0 0-5.6 5.6c0 2 .9 3.4 2.4 4.2v2.6h6.4v-2.6c1.5-.8 2.4-2.2 2.4-4.2A5.6 5.6 0 0 0 8 1.8z"
        fill="#ebe5d6"
      />
      <ellipse cx="5.9" cy="7.6" rx="1.4" ry="1.6" fill="#231f1a" />
      <ellipse cx="10.1" cy="7.6" rx="1.4" ry="1.6" fill="#231f1a" />
      <path d="M7.3 10.3 8 9.3l.7 1z" fill="#231f1a" />
      <path d="M6.4 12.3v1.9M8 12.3v1.9M9.6 12.3v1.9" stroke="#9e978a" strokeWidth="0.7" />
    </>
  ),
  wraith: (
    <>
      <path d="M3 15V8a5 5 0 0 1 10 0v7l-1.7-1.4-1.6 1.4L8 13.6l-1.7 1.4-1.6-1.4z" fill="#8f73ff" />
      <ellipse cx="6.3" cy="8" rx="1" ry="1.3" fill="#140b30" />
      <ellipse cx="9.7" cy="8" rx="1" ry="1.3" fill="#140b30" />
      <ellipse cx="8" cy="11" rx="1" ry="0.7" fill="#140b30" opacity="0.7" />
    </>
  ),
  boss: (
    <>
      <path d="M3 7.2 2.6 2.8l2.7 2L8 1.6l2.7 3.2 2.7-2-.4 4.4z" fill="#ffc53d" />
      <path d="M3 7.2h10v2.6a5 5 0 0 1-10 0z" fill="#c81e3a" />
      <path d="M4.8 9l2.2 1M11.2 9 9 10" stroke="#ffe08a" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M6 12.4h4" stroke="#4a0812" strokeWidth="0.9" strokeLinecap="round" />
    </>
  ),
  potion: (
    <>
      <path
        d="M6.4 2.6h3.2v3l3.1 4.6A3.6 3.6 0 0 1 9.6 15H6.4a3.6 3.6 0 0 1-3.1-4.8l3.1-4.6z"
        fill="#ff5468"
      />
      <rect x="6" y="1" width="4" height="1.9" rx="0.5" fill="#b08a5a" />
      <path d="M8 9.5v3.1M6.45 11.05h3.1" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
    </>
  ),
  weapon: (
    <>
      <path d="M13.5 2.5 6.8 9.2" stroke="#e8eef7" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M4.6 7.6 8.4 11.4" stroke="#d8a03a" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 10 3 13" stroke="#8a5a2b" strokeWidth="2" strokeLinecap="round" />
      <circle cx="2.6" cy="13.4" r="1.1" fill="#d8a03a" />
    </>
  ),
  stairs: (
    <>
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#120e0a" />
      <path d="M2 3h3v3h3v3h3v3h3v2H2z" fill="#d9c08f" />
    </>
  ),
};

export default function Sprite({ kind }) {
  return (
    <svg className={`sprite sprite--${kind}`} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {SPRITES[kind]}
    </svg>
  );
}
