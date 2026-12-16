// World generation: one library wing per night, laid out on a tile
// grid from a seed, then proven walkable (spawn → sealed bundle →
// exit, and every one of the 12 letters reachable) before it is
// handed to the game. Shelves and walls block sight; plants and
// shadow pools hide you; lamps make you easier to see.

import { DISTRICTS, NIGHTS, guardPoolForNight } from './data.js';

export const TILE = 32;
export const COLS = 40;               // 40 × 32 = 1280 px wide
export const ROWS = 19;               // playfield under the HUD bar
export const HUD_H = 64;
export const VIEW_W = COLS * TILE;    // 1280
export const VIEW_H = HUD_H + ROWS * TILE + 48; // + tool bar = 720

// Tile kinds. Sight blockers and walk blockers are separate: a table
// stops your feet but not a guard's eyes; a plant stops neither but
// hides you; a grille stops feet until picked.
export const T = {
  FLOOR: 0, WALL: 1, SHELF: 2, TABLE: 3, PLANT: 4, SHADOW: 5,
  GATE: 6, RUG: 7, DOOR: 8,
};
const WALK_BLOCK = new Set([T.WALL, T.SHELF, T.TABLE, T.GATE]);
const SIGHT_BLOCK = new Set([T.WALL, T.SHELF]);

export function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const tileCenter = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
export const toTile = (x, y) => ({ tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) });

// A wing layout: border walls, a few interior wall runs with door
// gaps, shelf rows (the classic stealth cover), tables, plant
// clusters, shadow pools in the corners, and a rug down the middle.
function layOut(rng, night) {
  const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(T.FLOOR));
  for (let x = 0; x < COLS; x++) { grid[0][x] = T.WALL; grid[ROWS - 1][x] = T.WALL; }
  for (let y = 0; y < ROWS; y++) { grid[y][0] = T.WALL; grid[y][COLS - 1] = T.WALL; }

  // Central rug, the bright dangerous middle of the room.
  const rugY = 7 + Math.floor(rng() * 5);
  for (let x = 6; x < COLS - 6; x++)
    for (let y = rugY; y < rugY + 3; y++) grid[y][x] = T.RUG;

  // Interior wall runs with 2-tile door gaps.
  const walls = 2 + Math.floor(rng() * 2) + (night > 18 ? 1 : 0);
  for (let i = 0; i < walls; i++) {
    const vertical = rng() < 0.55;
    const len = 5 + Math.floor(rng() * 6);
    const gapAt = 1 + Math.floor(rng() * (len - 2));
    if (vertical) {
      const x = 6 + Math.floor(rng() * (COLS - 12));
      const y0 = 2 + Math.floor(rng() * (ROWS - len - 3));
      for (let k = 0; k < len; k++) {
        if (k === gapAt || k === gapAt + 1) continue;
        if (grid[y0 + k][x] !== T.RUG) grid[y0 + k][x] = T.WALL;
      }
    } else {
      const y = 3 + Math.floor(rng() * (ROWS - 6));
      const x0 = 3 + Math.floor(rng() * (COLS - len - 5));
      for (let k = 0; k < len; k++) {
        if (k === gapAt || k === gapAt + 1) continue;
        if (grid[y][x0 + k] !== T.RUG) grid[y][x0 + k] = T.WALL;
      }
    }
  }

  // Shelf rows: 3–5 long, in loose ranks, never on the rug.
  const shelves = 9 + Math.floor(rng() * 5);
  for (let i = 0; i < shelves; i++) {
    const horiz = rng() < 0.72;
    const len = 3 + Math.floor(rng() * 3);
    const x0 = 2 + Math.floor(rng() * (COLS - len - 3));
    const y0 = 2 + Math.floor(rng() * (ROWS - 4));
    for (let k = 0; k < len; k++) {
      const x = horiz ? x0 + k : x0, y = horiz ? y0 : y0 + k;
      if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1) continue;
      if (grid[y][x] === T.FLOOR) grid[y][x] = T.SHELF;
    }
  }

  // Tables (low cover), plants (hiding), shadow pools (dark corners).
  const scatter = (kind, count, size) => {
    for (let i = 0; i < count; i++) {
      const x0 = 2 + Math.floor(rng() * (COLS - 5));
      const y0 = 2 + Math.floor(rng() * (ROWS - 5));
      for (let dy = 0; dy < size; dy++)
        for (let dx = 0; dx < size; dx++) {
          const x = x0 + dx, y = y0 + dy;
          if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1) continue;
          if (grid[y][x] === T.FLOOR || (kind === T.SHADOW && grid[y][x] === T.RUG))
            grid[y][x] = kind;
        }
    }
  };
  scatter(T.TABLE, 5 + Math.floor(rng() * 3), 2);
  scatter(T.PLANT, 6 + Math.floor(rng() * 3), 2);
  scatter(T.SHADOW, 7 + Math.floor(rng() * 4), 2);
  return grid;
}

// Breadth-first walkability from a tile, treating gates as openable
// (a lockpick or a key always exists) so proof covers shortcuts too.
export function reachable(grid, sx, sy) {
  const seen = new Set([`${sx},${sy}`]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || seen.has(key)) continue;
      const t = grid[ny][nx];
      if (t === T.WALL || t === T.SHELF || t === T.TABLE) continue;
      seen.add(key); queue.push([nx, ny]);
    }
  }
  return seen;
}

function freeTiles(grid, kinds) {
  const out = [];
  for (let y = 1; y < ROWS - 1; y++)
    for (let x = 1; x < COLS - 1; x++)
      if (kinds.includes(grid[y][x])) out.push({ tx: x, ty: y });
  return out;
}

// Build one night. Retries seeds until the wing proves walkable and
// every letter, the bundle and the exit sit on reachable floor.
export function buildNight(nightNumber, seedOverride = null, guardBonus = 0) {
  const spec = NIGHTS[Math.min(NIGHTS.length, Math.max(1, nightNumber)) - 1];
  const district = DISTRICTS[spec.district];
  for (let attempt = 0; attempt < 200; attempt++) {
    const seed = (seedOverride ?? spec.seed) + attempt * 131;
    const rng = mulberry(seed);
    const grid = layOut(rng, spec.n);

    const spawn = { tx: 2, ty: ROWS - 3 };
    const exit = { tx: COLS - 3, ty: 2 };
    for (const p of [spawn, exit])
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if (grid[p.ty + dy]?.[p.tx + dx] !== T.WALL) grid[p.ty + dy][p.tx + dx] = T.FLOOR;
    grid[exit.ty][exit.tx] = T.DOOR;

    const reach = reachable(grid, spawn.tx, spawn.ty);
    if (!reach.has(`${exit.tx},${exit.ty}`)) continue;
    const open = freeTiles(grid, [T.FLOOR, T.RUG, T.PLANT, T.SHADOW])
      .filter(p => reach.has(`${p.tx},${p.ty}`) &&
        Math.abs(p.tx - spawn.tx) + Math.abs(p.ty - spawn.ty) > 4);
    if (open.length < 90) continue;

    const take = (minDistFromSpawn) => {
      const pool = open.filter(p =>
        Math.abs(p.tx - spawn.tx) + Math.abs(p.ty - spawn.ty) >= minDistFromSpawn);
      const pick = pool[Math.floor(rng() * pool.length)];
      open.splice(open.indexOf(pick), 1);
      return pick;
    };

    // The sealed bundle waits deep in the wing; 12 loose letters are
    // scattered, some in shadow, some brazenly on the rug.
    const bundle = take(26);
    const letters = [];
    for (let i = 0; i < spec.letters; i++) {
      const p = take(5);
      letters.push({ ...tileCenter(p.tx, p.ty), tx: p.tx, ty: p.ty, taken: false,
        index: (spec.n - 1) * spec.letters + i });
    }
    const chests = [];
    for (let i = 0; i < spec.chests; i++) {
      const p = take(10);
      chests.push({ ...tileCenter(p.tx, p.ty), tx: p.tx, ty: p.ty, opened: false });
    }
    const lamps = [];
    for (let i = 0; i < spec.lamps; i++) {
      const p = take(8);
      lamps.push({ ...tileCenter(p.tx, p.ty), tx: p.tx, ty: p.ty, lit: true, flicker: rng() * 9 });
    }
    // Locked grilles seal shelf alcoves: shortcut tiles turned gates.
    const gates = [];
    for (let i = 0; i < spec.gates; i++) {
      const p = take(12);
      grid[p.ty][p.tx] = T.GATE;
      gates.push({ tx: p.tx, ty: p.ty, open: false });
    }

    // Guard roster: types unlock over the campaign; each guard gets
    // a home tile far from spawn and two patrol waypoints.
    const pool = guardPoolForNight(spec.n);
    const guards = [];
    const guardCount = spec.guards + guardBonus;
    for (let i = 0; i < guardCount; i++) {
      const type = pool[Math.floor(rng() * pool.length)];
      const home = take(12);
      const wp = [home, take(9), take(9)];
      guards.push({
        type, ...tileCenter(home.tx, home.ty), home,
        waypoints: wp.map(p => tileCenter(p.tx, p.ty)),
        wpIndex: 0, angle: rng() * Math.PI * 2, baseAngle: rng() * Math.PI * 2,
        alert: 0, state: 'patrol', stateT: rng() * 4, lastSeen: null,
        blindT: 0, pauseT: 0, id: i, stepPhase: rng() * 9,
      });
    }
    // Twin Wardens come in linked pairs: convert an odd twin count.
    const twins = guards.filter(g => g.type.id === 'twin');
    if (twins.length % 2 === 1) twins[0].type = pool[0];

    return {
      spec, district, grid, seed, spawn: tileCenter(spawn.tx, spawn.ty),
      exit: { ...tileCenter(exit.tx, exit.ty), tx: exit.tx, ty: exit.ty },
      bundle: { ...tileCenter(bundle.tx, bundle.ty), tx: bundle.tx, ty: bundle.ty, taken: false },
      letters, chests, lamps, gates, guards,
    };
  }
  throw new Error(`no walkable layout for night ${nightNumber}`);
}

// --- geometry helpers shared by guards, render and main -------------

export function tileAt(grid, x, y) {
  const { tx, ty } = toTile(x, y);
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return T.WALL;
  return grid[ty][tx];
}

export function isWalkBlocked(grid, x, y, radius = 11) {
  for (const [dx, dy] of [[-radius, -radius], [radius, -radius], [-radius, radius], [radius, radius], [0, 0]]) {
    if (WALK_BLOCK.has(tileAt(grid, x + dx, y + dy))) return true;
  }
  return false;
}

// Line of sight: sample the segment; shelves and walls cut it.
// Drones and wraiths pass over/through shelves (but not walls).
export function hasLineOfSight(grid, x0, y0, x1, y1, overShelves = false) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(2, Math.ceil(dist / 10));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tile = tileAt(grid, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    if (tile === T.WALL) return false;
    if (tile === T.SHELF && !overShelves) return false;
  }
  return true;
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// How hidden the player is on this tile: 0 exposed … 1 invisible.
export function concealment(grid, x, y, lamps) {
  const tile = tileAt(grid, x, y);
  let hide = 0;
  if (tile === T.PLANT) hide = 0.82;
  else if (tile === T.SHADOW) hide = 0.68;
  else if (tile === T.RUG) hide = -0.25;
  for (const lamp of lamps) {
    if (!lamp.lit) continue;
    const d = Math.hypot(lamp.x - x, lamp.y - y);
    if (d < 118) hide -= 0.55 * (1 - d / 118);
  }
  return Math.max(-0.4, Math.min(0.92, hide));
}
