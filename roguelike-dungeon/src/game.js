// Game rules for "Lantern Deep", a small roguelike dungeon crawler.
//
// This module has no DOM or React code. `gameReducer` is a pure function:
// every random roll comes from a seeded generator whose state is kept in the
// game state, so the same seed and the same moves always replay the same game.

export const MAP_WIDTH = 60;
export const MAP_HEIGHT = 42;
export const FINAL_FLOOR = 4;
export const SIGHT_RADIUS = 5;

export const WALL = 0;
export const FLOOR = 1;

export const WEAPONS = [
  { name: 'Bare fists', attack: 4 },
  { name: 'Rusty dagger', attack: 9 },
  { name: 'Iron mace', attack: 15 },
  { name: 'Knight’s longsword', attack: 22 },
  { name: 'Emberbrand', attack: 30 },
];

// One monster family per floor; deeper floors hold stronger monsters.
const MONSTERS = [
  { kind: 'rat', name: 'Giant rat' },
  { kind: 'goblin', name: 'Goblin' },
  { kind: 'skeleton', name: 'Skeleton' },
  { kind: 'wraith', name: 'Wraith' },
];

const BOSS = { kind: 'boss', name: 'Hollow King', level: 8, maxHp: 320, damage: [22, 34] };

const START_HP = 100;
const HP_PER_LEVEL = 20;
const POTIONS_PER_FLOOR = 6;
const ELITE_CHANCE = 0.25;
const MAX_MESSAGES = 8;

const DIRECTIONS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/* ---------- Balance formulas ---------- */

export const xpToNextLevel = (level) => 50 * level;
const potionHeal = (depth) => 25 + 10 * depth;
const enemyCount = (depth) => 7 + 2 * depth;

/** The player's damage grows with both level and weapon. */
export function playerDamageRange(player) {
  const base = player.weapon.attack + 3 * player.level;
  return [Math.floor(base * 0.75), Math.ceil(base * 1.25)];
}

/** An enemy's health, damage and XP all come from its level. */
function enemyStats(level) {
  return {
    maxHp: 18 + 14 * level,
    damage: [3 * level + 1, 5 * level + 2],
    xp: 12 * level,
  };
}

/* ---------- Seeded random numbers (mulberry32) ---------- */

export function createRng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (min, max) => min + Math.floor(next() * (max - min + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.state = () => state;
  return next;
}

/* ---------- Map helpers ---------- */

export const tileIndex = (x, y) => y * MAP_WIDTH + x;
const isInside = (x, y) => x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT;
const roomCenter = (room) => ({ x: room.x + Math.floor(room.w / 2), y: room.y + Math.floor(room.h / 2) });

/** True when (x, y) is close enough to the player to be lit by the lantern. */
export function inSight(player, x, y) {
  const dx = x - player.x;
  const dy = y - player.y;
  return dx * dx + dy * dy <= SIGHT_RADIUS * SIGHT_RADIUS + SIGHT_RADIUS;
}

function roomsOverlap(a, b, margin) {
  return (
    a.x - margin < b.x + b.w && a.x + a.w + margin > b.x && a.y - margin < b.y + b.h && a.y + a.h + margin > b.y
  );
}

function roomTiles(room) {
  const tiles = [];
  for (let y = room.y; y < room.y + room.h; y += 1) {
    for (let x = room.x; x < room.x + room.w; x += 1) tiles.push(tileIndex(x, y));
  }
  return tiles;
}

function carveLine(tiles, from, to) {
  const stepX = Math.sign(to.x - from.x);
  const stepY = Math.sign(to.y - from.y);
  let { x, y } = from;
  tiles[tileIndex(x, y)] = FLOOR;
  while (x !== to.x || y !== to.y) {
    x += stepX;
    y += stepY;
    tiles[tileIndex(x, y)] = FLOOR;
  }
}

/** L-shaped corridor between two points. */
function carveCorridor(tiles, rng, from, to) {
  const corner = rng() < 0.5 ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
  carveLine(tiles, from, corner);
  carveLine(tiles, corner, to);
}

/** Rooms joined to their nearest neighbour, so every room is reachable. */
function carveDungeon(rng) {
  const tiles = new Uint8Array(MAP_WIDTH * MAP_HEIGHT); // everything starts as wall
  const rooms = [];
  const wanted = rng.int(10, 13);

  for (let attempt = 0; attempt < 500 && rooms.length < wanted; attempt += 1) {
    const w = rng.int(5, 11);
    const h = rng.int(4, 8);
    const room = { x: rng.int(1, MAP_WIDTH - w - 1), y: rng.int(1, MAP_HEIGHT - h - 1), w, h };
    if (rooms.some((other) => roomsOverlap(room, other, 2))) continue;

    for (const index of roomTiles(room)) tiles[index] = FLOOR;
    if (rooms.length > 0) {
      const center = roomCenter(room);
      const nearest = rooms.reduce((best, other) =>
        distanceSq(roomCenter(other), center) < distanceSq(roomCenter(best), center) ? other : best,
      );
      carveCorridor(tiles, rng, roomCenter(nearest), center);
    }
    rooms.push(room);
  }

  // A couple of extra corridors add loops, so there is often more than one route.
  for (let i = 0; i < 2; i += 1) {
    carveCorridor(tiles, rng, roomCenter(rng.pick(rooms)), roomCenter(rng.pick(rooms)));
  }
  return { tiles, rooms };
}

const distanceSq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Walking distance from `start` to every tile (-1 = unreachable). */
function walkingDistances(tiles, start) {
  const distance = new Int16Array(tiles.length).fill(-1);
  const queue = [tileIndex(start.x, start.y)];
  distance[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    const x = current % MAP_WIDTH;
    const y = (current - x) / MAP_WIDTH;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!isInside(nx, ny)) continue;
      const next = tileIndex(nx, ny);
      if (tiles[next] === FLOOR && distance[next] < 0) {
        distance[next] = distance[current] + 1;
        queue.push(next);
      }
    }
  }
  return distance;
}

/* ---------- Floors and entities ---------- */

function makeEnemy(depth, level) {
  const { kind, name } = MONSTERS[depth - 1];
  const stats = enemyStats(level);
  return { type: 'enemy', kind, name, level, hp: stats.maxHp, ...stats, boss: false };
}

function makeBoss() {
  return { type: 'enemy', ...BOSS, hp: BOSS.maxHp, xp: 0, boss: true };
}

function placeRandomly(rng, entities, candidates, blocked, entity) {
  for (let tries = 0; tries < 300; tries += 1) {
    const index = rng.pick(candidates);
    if (!entities[index] && index !== blocked) {
      entities[index] = entity;
      return;
    }
  }
}

/** Builds one dungeon floor with randomly placed items and enemies. */
function createFloor(rng, depth) {
  const { tiles, rooms } = carveDungeon(rng);
  const startRoom = rng.pick(rooms);
  const start = roomCenter(startRoom);
  const startIndex = tileIndex(start.x, start.y);

  // The stairs (or the boss) wait in the room that is the longest walk away.
  const distance = walkingDistances(tiles, start);
  const goalRoom = rooms.reduce((best, room) => {
    const far = distance[tileIndex(roomCenter(room).x, roomCenter(room).y)];
    return far > distance[tileIndex(roomCenter(best).x, roomCenter(best).y)] ? room : best;
  });
  const goal = roomCenter(goalRoom);

  const entities = {};
  entities[tileIndex(goal.x, goal.y)] = depth === FINAL_FLOOR ? makeBoss() : { type: 'stairs' };

  const anywhere = rooms.flatMap(roomTiles);
  const awayFromStart = rooms.filter((room) => room !== startRoom).flatMap(roomTiles);

  placeRandomly(rng, entities, anywhere, startIndex, { type: 'weapon', weapon: WEAPONS[depth] });
  for (let i = 0; i < POTIONS_PER_FLOOR; i += 1) {
    placeRandomly(rng, entities, anywhere, startIndex, { type: 'potion', heal: potionHeal(depth) });
  }
  for (let i = 0; i < enemyCount(depth); i += 1) {
    const level = depth + (rng() < ELITE_CHANCE ? 1 : 0);
    placeRandomly(rng, entities, awayFromStart, startIndex, makeEnemy(depth, level));
  }

  return { depth, tiles, entities, explored: new Uint8Array(tiles.length), start };
}

/* ---------- State ---------- */

export function createGame(seed) {
  const rng = createRng(seed);
  const floor = createFloor(rng, 1);
  const state = {
    seed: seed >>> 0,
    rngState: rng.state(),
    status: 'playing', // 'playing' | 'won' | 'lost'
    floor,
    player: {
      x: floor.start.x,
      y: floor.start.y,
      hp: START_HP,
      maxHp: START_HP,
      level: 1,
      xp: 0,
      weapon: WEAPONS[0],
    },
    darkness: true,
    turn: 0,
    kills: 0,
    foe: null, // the enemy fought most recently, for the HUD
    messages: [],
    nextMessageId: 1,
  };
  const intro = `You light your lantern and step into the dungeon. The Hollow King waits on floor ${FINAL_FLOOR}.`;
  return reveal(addMessages(state, [[intro, 'info']]));
}

export function gameReducer(state, action) {
  switch (action.type) {
    case 'move':
      return move(state, action.dx, action.dy);
    case 'toggle-darkness':
      return { ...state, darkness: !state.darkness };
    case 'new-game':
      return createGame(action.seed);
    default:
      return state;
  }
}

export function enemiesLeft(floor) {
  return Object.values(floor.entities).filter((entity) => entity.type === 'enemy' && !entity.boss).length;
}

function move(state, dx, dy) {
  if (state.status !== 'playing') return state;
  const x = state.player.x + dx;
  const y = state.player.y + dy;
  // Walls and the map edge simply block the step; no turn passes.
  if (!isInside(x, y) || state.floor.tiles[tileIndex(x, y)] === WALL) return state;

  const rng = createRng(state.rngState);
  const log = [];
  const target = state.floor.entities[tileIndex(x, y)];
  const next =
    target?.type === 'enemy' ? attack(state, tileIndex(x, y), target, rng, log) : walk(state, x, y, target, rng, log);
  return addMessages({ ...next, rngState: rng.state(), turn: state.turn + 1 }, log);
}

const roll = (rng, [min, max]) => rng.int(min, max);

/** One exchange of blows: the player strikes first, then the enemy (if it still stands). */
function attack(state, key, foe, rng, log) {
  const { player, floor } = state;
  const dealt = roll(rng, playerDamageRange(player));
  const foeHp = foe.hp - dealt;

  if (foeHp <= 0) {
    const entities = { ...floor.entities };
    delete entities[key];
    const defeated = { ...foe, hp: 0 };
    const nextState = { ...state, floor: { ...floor, entities }, kills: state.kills + 1, foe: defeated };
    if (foe.boss) {
      log.push([`You hit the ${foe.name} for ${dealt} and strike him down. The dungeon falls silent.`, 'win']);
      return { ...nextState, status: 'won' };
    }
    log.push([`You hit the ${foe.name} for ${dealt} and defeat it. +${foe.xp} XP`, 'good']);
    return { ...nextState, player: gainXp(player, foe.xp, log) };
  }

  const taken = roll(rng, foe.damage);
  const hp = Math.max(0, player.hp - taken);
  const wounded = { ...foe, hp: foeHp };
  const nextState = {
    ...state,
    player: { ...player, hp },
    floor: { ...floor, entities: { ...floor.entities, [key]: wounded } },
    foe: wounded,
  };
  log.push([`You hit the ${foe.name} for ${dealt}. It hits back for ${taken}.`, 'combat']);
  if (hp === 0) {
    log.push([`The ${foe.name} has slain you on floor ${floor.depth}.`, 'danger']);
    return { ...nextState, status: 'lost' };
  }
  return nextState;
}

function gainXp(player, amount, log) {
  let { level, xp, maxHp, hp } = player;
  xp += amount;
  while (xp >= xpToNextLevel(level)) {
    xp -= xpToNextLevel(level);
    level += 1;
    maxHp += HP_PER_LEVEL;
    hp = Math.min(maxHp, hp + HP_PER_LEVEL);
    log.push([`Level up! You are now level ${level} (+${HP_PER_LEVEL} max health).`, 'level']);
  }
  return { ...player, level, xp, maxHp, hp };
}

function walk(state, x, y, item, rng, log) {
  const key = tileIndex(x, y);
  let player = { ...state.player, x, y };
  let { floor } = state;
  const removeItem = () => {
    const entities = { ...floor.entities };
    delete entities[key];
    floor = { ...floor, entities };
  };

  if (item?.type === 'potion') {
    if (player.hp < player.maxHp) {
      const healed = Math.min(item.heal, player.maxHp - player.hp);
      player = { ...player, hp: player.hp + healed };
      removeItem();
      log.push([`You drink a health potion and recover ${healed} health.`, 'good']);
    } else {
      log.push(['A health potion. You are at full health, so you leave it for later.', 'info']);
    }
  } else if (item?.type === 'weapon') {
    if (item.weapon.attack > player.weapon.attack) {
      player = { ...player, weapon: item.weapon };
      removeItem();
      log.push([`You pick up the ${item.weapon.name} (attack ${item.weapon.attack}).`, 'good']);
    } else {
      log.push([`You find a ${item.weapon.name}, but your ${player.weapon.name} is better.`, 'info']);
    }
  } else if (item?.type === 'stairs') {
    const depth = floor.depth + 1;
    const nextFloor = createFloor(rng, depth);
    log.push([
      depth === FINAL_FLOOR
        ? `You descend to floor ${depth}. Something huge stirs in the dark…`
        : `You take the stairs down to floor ${depth}.`,
      'level',
    ]);
    player = { ...player, x: nextFloor.start.x, y: nextFloor.start.y };
    return reveal({ ...state, player, floor: nextFloor, foe: null });
  }

  return reveal({ ...state, player, floor });
}

/** Marks every tile within the lantern's radius as explored. */
function reveal(state) {
  const { player, floor } = state;
  const explored = floor.explored.slice();
  for (let y = player.y - SIGHT_RADIUS; y <= player.y + SIGHT_RADIUS; y += 1) {
    for (let x = player.x - SIGHT_RADIUS; x <= player.x + SIGHT_RADIUS; x += 1) {
      if (isInside(x, y) && inSight(player, x, y)) explored[tileIndex(x, y)] = 1;
    }
  }
  return { ...state, floor: { ...floor, explored } };
}

function addMessages(state, entries) {
  if (entries.length === 0) return state;
  let id = state.nextMessageId;
  const fresh = entries.map(([text, tone]) => ({ id: id++, text, tone })).reverse();
  return { ...state, messages: [...fresh, ...state.messages].slice(0, MAX_MESSAGES), nextMessageId: id };
}
