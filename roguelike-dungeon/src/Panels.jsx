import { enemiesLeft, FINAL_FLOOR, playerDamageRange, xpToNextLevel } from './game.js';
import Sprite from './Sprite.jsx';

function Meter({ value, max, tone, label }) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <span
      className={`meter meter--${tone}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <span className="meter__fill" style={{ width: `${percent}%` }} />
    </span>
  );
}

const healthTone = ({ hp, maxHp }) => (hp / maxHp > 0.6 ? 'good' : hp / maxHp > 0.3 ? 'warn' : 'bad');

/** Player stats: health, level/XP, weapon, damage, floor and enemies left. */
export function Hud({ game }) {
  const { player, floor } = game;
  const [minDamage, maxDamage] = playerDamageRange(player);
  const nextLevelXp = xpToNextLevel(player.level);
  const left = enemiesLeft(floor);

  return (
    <dl className="hud">
      <div className="hud__item hud__item--wide" data-stat="health">
        <dt>Health</dt>
        <dd>
          <Meter value={player.hp} max={player.maxHp} tone={healthTone(player)} label="Health" />
          <span className="hud__number">
            {player.hp} / {player.maxHp}
          </span>
        </dd>
      </div>
      <div className="hud__item hud__item--wide" data-stat="level">
        <dt>Level {player.level}</dt>
        <dd>
          <Meter value={player.xp} max={nextLevelXp} tone="xp" label="Experience" />
          <span className="hud__number">
            {player.xp} / {nextLevelXp} XP
          </span>
        </dd>
      </div>
      <div className="hud__item" data-stat="weapon">
        <dt>Weapon</dt>
        <dd>
          {player.weapon.name} <small>+{player.weapon.attack}</small>
        </dd>
      </div>
      <div className="hud__item" data-stat="damage">
        <dt>Damage</dt>
        <dd>
          {minDamage}–{maxDamage}
        </dd>
      </div>
      <div className="hud__item" data-stat="floor">
        <dt>Floor</dt>
        <dd>
          {floor.depth} / {FINAL_FLOOR}
        </dd>
      </div>
      <div className="hud__item" data-stat="enemies">
        <dt>Enemies left</dt>
        <dd>{floor.depth === FINAL_FLOOR ? `${left} + boss` : left}</dd>
      </div>
    </dl>
  );
}

export function FoeCard({ foe }) {
  return (
    <section className="card foe" aria-labelledby="foe-title">
      <h2 id="foe-title">Enemy</h2>
      {foe ? (
        <>
          <div className="foe__head">
            <span className="foe__sprite">
              <Sprite kind={foe.kind} />
            </span>
            <div>
              <strong>{foe.name}</strong>
              <span className="muted">
                Level {foe.level} · hits for {foe.damage[0]}–{foe.damage[1]}
              </span>
            </div>
          </div>
          <Meter value={foe.hp} max={foe.maxHp} tone="enemy" label={`${foe.name} health`} />
          <p className="foe__hp">{foe.hp > 0 ? `${foe.hp} / ${foe.maxHp} health` : 'Defeated'}</p>
        </>
      ) : (
        <p className="muted">No enemy engaged. Walk into an enemy to attack it; you trade blows until one of you falls.</p>
      )}
    </section>
  );
}

export function MessageLog({ messages }) {
  return (
    <section className="card" aria-labelledby="log-title">
      <h2 id="log-title">Journal</h2>
      <ol className="log" aria-live="polite">
        {messages.map((message) => (
          <li key={message.id} className={`log__item log__item--${message.tone}`}>
            {message.text}
          </li>
        ))}
      </ol>
    </section>
  );
}

const LEGEND = [
  ['player', 'You'],
  ['potion', 'Health potion'],
  ['weapon', 'Better weapon'],
  ['stairs', 'Stairs down'],
  ['rat', 'Giant rat (floor 1)'],
  ['goblin', 'Goblin (floor 2)'],
  ['skeleton', 'Skeleton (floor 3)'],
  ['wraith', 'Wraith (floor 4)'],
  ['boss', 'The Hollow King'],
];

export function Legend() {
  return (
    <section className="card" aria-labelledby="legend-title">
      <h2 id="legend-title">Legend</h2>
      <ul className="legend">
        {LEGEND.map(([kind, label]) => (
          <li key={kind}>
            <span className="legend__icon">
              <Sprite kind={kind} />
            </span>
            {label}
          </li>
        ))}
      </ul>
      <p className="muted legend__note">The small number on an enemy is its level.</p>
    </section>
  );
}

const PAD_BUTTONS = [
  ['up', 0, -1],
  ['left', -1, 0],
  ['right', 1, 0],
  ['down', 0, 1],
];

/** On-screen arrows for touch screens. */
export function DPad({ onMove }) {
  return (
    <div className="dpad" role="group" aria-label="Movement">
      {PAD_BUTTONS.map(([name, dx, dy]) => (
        <button
          key={name}
          type="button"
          className={`dpad__button dpad__button--${name}`}
          aria-label={`Move ${name}`}
          onClick={() => onMove(dx, dy)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
    </div>
  );
}

export function EndScreen({ game, onRestart }) {
  const won = game.status === 'won';
  return (
    <div className={`end end--${won ? 'won' : 'lost'}`} role="alertdialog" aria-labelledby="end-title" aria-describedby="end-text">
      <div className="end__card">
        <span className="end__sprite">
          <Sprite kind={won ? 'boss' : 'skeleton'} />
        </span>
        <h2 id="end-title">{won ? 'Victory!' : 'You have fallen'}</h2>
        <p id="end-text">
          {won
            ? 'The Hollow King is defeated and the dungeon falls silent.'
            : `The ${game.foe?.name ?? 'dungeon'} got the better of you on floor ${game.floor.depth}.`}
        </p>
        <ul className="end__stats">
          <li>
            <strong>{game.player.level}</strong> level
          </li>
          <li>
            <strong>{game.kills}</strong> enemies beaten
          </li>
          <li>
            <strong>{game.turn}</strong> turns
          </li>
        </ul>
        <button type="button" className="button button--primary" onClick={onRestart} autoFocus>
          Play again
        </button>
      </div>
    </div>
  );
}
