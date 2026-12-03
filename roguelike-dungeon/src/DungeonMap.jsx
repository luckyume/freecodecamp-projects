import { inSight, MAP_HEIGHT, MAP_WIDTH, SIGHT_RADIUS, tileIndex, WALL } from './game.js';
import Sprite from './Sprite.jsx';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** Lantern light fades from 1 next to the player to about 0.55 at the edge of sight. */
function lightLevel(player, x, y) {
  const distance = Math.hypot(x - player.x, y - player.y);
  return (1 - 0.45 * Math.min(1, distance / (SIGHT_RADIUS + 0.5))).toFixed(2);
}

export function describeEntity(entity) {
  switch (entity.type) {
    case 'enemy':
      return `${entity.name}, level ${entity.level} (${entity.hp}/${entity.maxHp} health)`;
    case 'potion':
      return `Health potion (+${entity.heal} health)`;
    case 'weapon':
      return `${entity.weapon.name} (attack ${entity.weapon.attack})`;
    case 'stairs':
      return 'Stairs to the next floor';
    default:
      return '';
  }
}

function EntitySprite({ entity }) {
  if (entity.type !== 'enemy') return <Sprite kind={entity.type} />;
  return (
    <>
      <Sprite kind={entity.kind} />
      {!entity.boss && <span className="tile__level">{entity.level}</span>}
      {entity.hp < entity.maxHp && (
        <span className="tile__hp" style={{ '--hp': (entity.hp / entity.maxHp).toFixed(3) }} />
      )}
    </>
  );
}

/**
 * A camera-sized window onto the floor, centred on the player.
 * In darkness only tiles inside the lantern's radius are lit; explored tiles stay as a dim memory
 * (walls, floor and stairs only), and unexplored tiles stay black.
 */
export default function DungeonMap({ game, view }) {
  const { floor, player, darkness } = game;
  const cols = Math.min(view.cols, MAP_WIDTH);
  const rows = Math.min(view.rows, MAP_HEIGHT);
  const left = clamp(player.x - Math.floor(cols / 2), 0, MAP_WIDTH - cols);
  const top = clamp(player.y - Math.floor(rows / 2), 0, MAP_HEIGHT - rows);

  const tiles = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = left + col;
      const y = top + row;
      const index = tileIndex(x, y);
      const lit = !darkness || inSight(player, x, y);
      const remembered = !lit && floor.explored[index] === 1;
      const entity = floor.entities[index];
      const isPlayer = x === player.x && y === player.y;

      let className = 'tile';
      let content = null;
      let title;
      if (!lit && !remembered) {
        className += ' tile--unknown';
      } else {
        className += floor.tiles[index] === WALL ? ' tile--wall' : ' tile--floor';
        if (remembered) className += ' tile--remembered';
        if (isPlayer) {
          content = <Sprite kind="player" />;
          title = 'You';
        } else if (entity && (lit || entity.type === 'stairs')) {
          content = <EntitySprite entity={entity} />;
          title = describeEntity(entity);
          if (entity.boss) className += ' tile--boss';
        }
      }

      const style = lit && darkness ? { '--light': lightLevel(player, x, y) } : undefined;
      tiles.push(
        <div key={row * cols + col} className={className} style={style} title={title}>
          {content}
        </div>,
      );
    }
  }

  return (
    <div
      className="map"
      style={{ '--cols': cols, '--rows': rows }}
      role="img"
      aria-label={`Dungeon floor ${floor.depth}. You are at column ${player.x + 1}, row ${player.y + 1}.`}
    >
      {tiles}
    </div>
  );
}
