// Rendering: everything is drawn in code on one 1280×720 canvas —
// floor planks, book spines, lamp glow, ray-cast vision cones that
// stop at shelves, and a HUD that always shows the title numbers
// (letters x/432, night x/36) so a screenshot reads at a glance.

import { T, TILE, COLS, ROWS, HUD_H, tileAt } from './world.js';
import { guardMood, isAsleep } from './guards.js';
import { TOTAL_LETTERS, NIGHT_COUNT, TOOLS } from './data.js';

export const W = 1280, H = 720;
const BOOK_COLORS = ['#b84a3c', '#3c6eb8', '#3ca86e', '#c9a24b', '#7a4ba8',
  '#b87a3c', '#4ba8a0', '#a83c6e', '#5c7a3c', '#8a5a2c'];

export function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const py = (y) => y + HUD_H; // world y → screen y

function drawFloor(ctx, world) {
  const d = world.district;
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const x = tx * TILE, y = py(ty * TILE), tile = world.grid[ty][tx];
      ctx.fillStyle = (tx + ty) % 2 ? d.floor : d.plank;
      ctx.fillRect(x, y, TILE, TILE);
      if (tile === T.RUG) {
        ctx.fillStyle = d.rug; ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = d.rugEdge; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
        ctx.strokeRect(x + 3.5, y + 3.5, TILE - 7, TILE - 7);
        ctx.globalAlpha = 1;
        if ((tx + ty) % 2 === 0) {
          ctx.fillStyle = d.rugEdge; ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.moveTo(x + 16, y + 8); ctx.lineTo(x + 24, y + 16);
          ctx.lineTo(x + 16, y + 24); ctx.lineTo(x + 8, y + 16);
          ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
        }
      } else if (tile === T.SHADOW) {
        ctx.fillStyle = 'rgba(8,12,34,0.62)'; ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(160,190,255,0.5)';
        for (let i = 0; i < 3; i++)
          ctx.fillRect(x + 5 + hash(tx, ty, i) * 22, y + 5 + hash(ty, tx, i) * 22, 2, 2);
      } else if (tile === T.PLANT) {
        ctx.fillStyle = 'rgba(16,42,26,0.85)'; ctx.fillRect(x, y, TILE, TILE);
      }
      // plank seams
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, y + TILE - 1, TILE, 1);
      // fallen pages and book piles dress the bare floor
      if (tile === T.FLOOR && hash(tx, ty, 21) > 0.86) {
        ctx.save();
        ctx.translate(x + 9 + hash(tx, ty, 22) * 14, y + 9 + hash(ty, tx, 22) * 14);
        ctx.rotate(hash(tx, ty, 23) * 1.6 - 0.8);
        ctx.fillStyle = 'rgba(239,227,194,0.8)'; ctx.fillRect(-6, -4.5, 12, 9);
        ctx.fillStyle = 'rgba(138,122,84,0.9)';
        ctx.fillRect(-4, -2.4, 8, 1.1); ctx.fillRect(-4, 0.4, 6.4, 1.1);
        ctx.restore();
      } else if (tile === T.FLOOR && hash(tx, ty, 24) > 0.93) {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = BOOK_COLORS[Math.floor(hash(tx, ty, 25 + i) * BOOK_COLORS.length)];
          ctx.fillRect(x + 7 + i * 1.6, y + 20 - i * 4.4, 17 - i * 2.4, 4);
        }
      }
    }
  }
}

function drawShelf(ctx, x, y, tx, ty, d) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 3, y + 5, TILE - 2, TILE - 2);
  ctx.fillStyle = d.shelf; rr(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 3); ctx.fill();
  ctx.fillStyle = d.shelfTop; rr(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 2); ctx.fill();
  // two rows of book spines, colours fixed per tile
  for (let row = 0; row < 2; row++) {
    let bx = x + 5;
    while (bx < x + TILE - 7) {
      const bw = 3 + hash(tx, ty, row * 31 + bx) * 3.4;
      ctx.fillStyle = BOOK_COLORS[Math.floor(hash(bx, ty, row) * BOOK_COLORS.length)];
      ctx.fillRect(bx, y + 6 + row * 11, bw - 0.8, 9);
      ctx.fillStyle = 'rgba(255,235,190,0.75)';
      ctx.fillRect(bx, y + 7.5 + row * 11, bw - 0.8, 1.2);
      bx += bw;
    }
  }
}

function drawTable(ctx, x, y, tx, ty) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 3, y + 5, TILE - 2, TILE - 3);
  ctx.fillStyle = '#5d4028'; rr(ctx, x + 2, y + 3, TILE - 4, TILE - 6, 4); ctx.fill();
  ctx.fillStyle = '#75522f'; rr(ctx, x + 5, y + 6, TILE - 10, TILE - 12, 3); ctx.fill();
  // an open book and a candle stub on some tables
  if (hash(tx, ty, 7) > 0.12) {
    ctx.fillStyle = '#efe3c2'; ctx.fillRect(x + 8, y + 11, 16, 10);
    ctx.strokeStyle = '#b8a67c'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 16, y + 11); ctx.lineTo(x + 16, y + 21); ctx.stroke();
    ctx.fillStyle = '#8a7a54';
    ctx.fillRect(x + 10, y + 13.5, 4.5, 1.2); ctx.fillRect(x + 17.5, y + 13.5, 4.5, 1.2);
    ctx.fillRect(x + 10, y + 16.5, 4.5, 1.2); ctx.fillRect(x + 17.5, y + 16.5, 4.5, 1.2);
  }
  if (hash(tx, ty, 8) > 0.55) {
    const glow = ctx.createRadialGradient(x + 25, y + 9, 1, x + 25, y + 9, 17);
    glow.addColorStop(0, 'rgba(255,205,120,0.55)'); glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + 25, y + 9, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x + 25, y + 9, 2.4, 0, 7); ctx.fill();
  }
}

function drawPlant(ctx, x, y, tx, ty, t) {
  for (let i = 0; i < 7; i++) {
    const a = hash(tx, ty, i) * Math.PI * 2 + Math.sin(t * 0.9 + i) * 0.05;
    const r = 4 + hash(ty, tx, i) * 9;
    const lx = x + 16 + Math.cos(a) * r, ly = y + 16 + Math.sin(a) * r;
    ctx.fillStyle = i % 2 ? '#2e6e42' : '#3c8a54';
    ctx.beginPath(); ctx.ellipse(lx, ly, 7.5, 4.6, a, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,255,200,0.35)';
    ctx.beginPath(); ctx.ellipse(lx - 1.5, ly - 1.5, 3.4, 1.8, a, 0, 7); ctx.fill();
  }
  if (hash(tx, ty, 12) > 0.6) { // night-bloom flowers
    ctx.fillStyle = '#e8a8c8';
    ctx.beginPath(); ctx.arc(x + 11 + hash(tx, ty, 13) * 10, y + 10 + hash(ty, tx, 13) * 10, 2.6, 0, 7); ctx.fill();
  }
}

function drawWall(ctx, x, y, tx, ty, d) {
  ctx.fillStyle = d.wall; ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = d.wallTop; ctx.fillRect(x, y, TILE, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(x, y, TILE, 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  if (hash(tx, ty, 3) > 0.72) { // a framed portrait / map on the wall
    ctx.fillStyle = '#c9a24b'; ctx.fillRect(x + 7, y + 12, 18, 14);
    ctx.fillStyle = hash(tx, ty, 4) > 0.5 ? '#33415e' : '#5e3333';
    ctx.fillRect(x + 9, y + 14, 14, 10);
    ctx.fillStyle = 'rgba(255,240,200,0.8)';
    ctx.beginPath(); ctx.arc(x + 16, y + 18, 3, 0, 7); ctx.fill();
  }
}

function drawGate(ctx, x, y, open) {
  ctx.fillStyle = '#23202c'; ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = open ? 'rgba(150,160,190,0.35)' : '#9aa4c0';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const bx = x + 5 + i * 7.5;
    ctx.beginPath(); ctx.moveTo(bx, y + 2); ctx.lineTo(bx, y + TILE - 2); ctx.stroke();
  }
  ctx.strokeStyle = open ? 'rgba(150,160,190,0.3)' : '#c9d2e8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 2, y + 9); ctx.lineTo(x + TILE - 2, y + 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 2, y + TILE - 9); ctx.lineTo(x + TILE - 2, y + TILE - 9); ctx.stroke();
  if (!open) {
    ctx.fillStyle = '#e8b34b'; rr(ctx, x + 11, y + 12, 10, 9, 2); ctx.fill();
    ctx.fillStyle = '#5c4310'; ctx.beginPath(); ctx.arc(x + 16, y + 16.5, 2.2, 0, 7); ctx.fill();
  }
}

// Vision cone as a ray-cast polygon: rays stop at walls and shelves,
// so cover visibly bites a notch out of what a guard can see.
export function conePolygon(guard, world) {
  const type = guard.type;
  const rays = 26, pts = [];
  const overShelves = type.id === 'drone' || type.id === 'wraith';
  for (let i = 0; i <= rays; i++) {
    const a = guard.angle - type.fov / 2 + (type.fov * i) / rays;
    let d = type.vision;
    for (let s = 12; s < type.vision; s += 9) {
      const tile = tileAt(world.grid, guard.x + Math.cos(a) * s, guard.y + Math.sin(a) * s);
      if (tile === T.WALL || (tile === T.SHELF && !overShelves)) { d = s; break; }
    }
    pts.push([guard.x + Math.cos(a) * d, py(guard.y + Math.sin(a) * d)]);
  }
  return pts;
}

function drawCone(ctx, guard, world, t) {
  if (isAsleep(guard)) return;
  const pts = conePolygon(guard, world);
  const alert = guard.alert / 100;
  const chase = guard.state === 'chase';
  const base = chase ? '232,64,64' : alert > 0.35 ? '240,150,60' : '248,214,110';
  const grad = ctx.createRadialGradient(guard.x, py(guard.y), 8, guard.x, py(guard.y), guard.type.vision);
  grad.addColorStop(0, `rgba(${base},${chase ? 0.5 : 0.44})`);
  grad.addColorStop(0.75, `rgba(${base},${chase ? 0.3 : 0.24})`);
  grad.addColorStop(1, `rgba(${base},0.05)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(guard.x, py(guard.y));
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `rgba(${base},${0.35 + alert * 0.4})`;
  ctx.lineWidth = 1.4; ctx.stroke();
  if (guard.blindT > 0) { // mirror-flash stars over the eyes
    ctx.fillStyle = '#fff6cf';
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * 2.1;
      text(ctx, '✦', guard.x + Math.cos(a) * 15, py(guard.y) - 14 + Math.sin(a) * 5, 13, '#fff6cf', 'center');
    }
  }
}

function drawGuard(ctx, guard, t) {
  const x = guard.x, y = py(guard.y), type = guard.type;
  const bob = Math.sin(guard.stepPhase * 2.2) * 1.1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + 13, 13, 5, 0, 0, 7); ctx.fill();

  if (type.id === 'camera') {
    ctx.fillStyle = '#2c3548'; rr(ctx, x - 11, y - 11, 22, 22, 5); ctx.fill();
    ctx.strokeStyle = '#7fd4c1'; ctx.lineWidth = 2; rr(ctx, x - 11, y - 11, 22, 22, 5); ctx.stroke();
    const ex = x + Math.cos(guard.angle) * 5, ey = y + Math.sin(guard.angle) * 5;
    ctx.fillStyle = guard.state === 'chase' ? '#ff5040' : '#aef2e2';
    ctx.beginPath(); ctx.arc(ex, ey, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#10201c'; ctx.beginPath(); ctx.arc(ex, ey, 2.4, 0, 7); ctx.fill();
  } else if (type.id === 'hound') {
    ctx.save(); ctx.translate(x, y + bob * 0.5); ctx.rotate(guard.angle);
    ctx.fillStyle = type.coat;
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 8.5, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(15, 0, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#4c3418';
    ctx.beginPath(); ctx.ellipse(11, -6.5, 4.6, 2.6, -0.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, 6.5, 4.6, 2.6, 0.6, 0, 7); ctx.fill();
    ctx.strokeStyle = type.coat; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-15, 0);
    ctx.quadraticCurveTo(-23, Math.sin(t * 7 + guard.id) * 5, -27, -3); ctx.stroke();
    ctx.fillStyle = '#e8d9b8'; ctx.fillRect(4, -8.5, 4, 17); // collar
    ctx.restore();
  } else if (type.id === 'drone') {
    const hover = Math.sin(t * 3.1 + guard.id * 2) * 2.6;
    ctx.strokeStyle = 'rgba(180,205,255,0.75)'; ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      const rx = x + s * 15, ry = y - 8 + hover;
      const spin = Math.sin(t * 42 + s) * 8;
      ctx.beginPath(); ctx.moveTo(rx - 8, ry + spin * 0.14); ctx.lineTo(rx + 8, ry - spin * 0.14); ctx.stroke();
    }
    ctx.fillStyle = type.coat;
    ctx.beginPath(); ctx.ellipse(x, y + hover, 12.5, 9.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = type.color;
    ctx.beginPath(); ctx.arc(x + Math.cos(guard.angle) * 5, y + hover + Math.sin(guard.angle) * 4, 4.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#0e1626';
    ctx.beginPath(); ctx.arc(x + Math.cos(guard.angle) * 6.4, y + hover + Math.sin(guard.angle) * 5, 2, 0, 7); ctx.fill();
  } else {
    const ghost = type.id === 'wraith';
    ctx.globalAlpha = ghost ? 0.78 + Math.sin(t * 2.4 + guard.id) * 0.14 : 1;
    // coat: a teardrop pointing where the guard faces
    ctx.save(); ctx.translate(x, y + bob * 0.4); ctx.rotate(guard.angle);
    ctx.fillStyle = type.coat;
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.quadraticCurveTo(7, -14.5, -10, -12);
    ctx.quadraticCurveTo(-18, 0, -10, 12); ctx.quadraticCurveTo(7, 14.5, 16, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = type.color; ctx.fillRect(-3.5, -12.5, 5, 25); // sash
    ctx.restore();
    // head + hat
    ctx.fillStyle = ghost ? '#eaf4ff' : '#e8c39a';
    ctx.beginPath(); ctx.arc(x, y + bob * 0.4, 7.6, 0, 7); ctx.fill();
    ctx.fillStyle = type.color;
    ctx.beginPath(); ctx.arc(x, y + bob * 0.4, 8.6, guard.angle + 2.2, guard.angle + 4.1); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(guard.angle) * 6, y + bob * 0.4 + Math.sin(guard.angle) * 6,
      6.4, 3.4, guard.angle, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    if (type.id === 'lantern') {
      const lx = x + Math.cos(guard.angle + 0.7) * 17, ly = y + Math.sin(guard.angle + 0.7) * 17;
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 86);
      glow.addColorStop(0, 'rgba(255,214,130,0.5)'); glow.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 86, 0, 7); ctx.fill();
      ctx.fillStyle = '#3c2c10'; rr(ctx, lx - 4.5, ly - 6, 9, 12, 2); ctx.fill();
      ctx.fillStyle = '#ffe2a0'; ctx.fillRect(lx - 2.6, ly - 3.6, 5.2, 7.2);
    }
  }

  // type glyph badge + mood + alert arc: readable at thumbnail size
  ctx.fillStyle = 'rgba(10,12,26,0.82)';
  ctx.beginPath(); ctx.arc(x - 13, y - 15, 8.6, 0, 7); ctx.fill();
  ctx.strokeStyle = type.color; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x - 13, y - 15, 8.6, 0, 7); ctx.stroke();
  text(ctx, type.glyph, x - 13, y - 14.4, 10.5, type.color, 'center', 800);
  const mood = guardMood(guard);
  if (mood) {
    const hot = mood === '!';
    ctx.fillStyle = hot ? '#c82828' : 'rgba(246,238,214,0.95)';
    ctx.beginPath(); ctx.arc(x + 14, y - 19, 9.5, 0, 7); ctx.fill();
    text(ctx, mood, x + 14, y - 18.4, 13, hot ? '#fff' : '#5c4a10', 'center', 900);
  }
  if (guard.alert > 2 && guard.state !== 'chase') {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(x, y, 17, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = guard.alert > 60 ? '#ff7040' : '#f0c040';
    ctx.beginPath();
    ctx.arc(x, y, 17, -Math.PI / 2, -Math.PI / 2 + (guard.alert / 100) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlayer(ctx, s, t) {
  const p = s.player, x = p.x, y = py(p.y);
  const bob = p.moving ? Math.sin(p.stepPhase * 2.4) * 1.3 : Math.sin(t * 2) * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(x, y + 13, 13, 5, 0, 0, 7); ctx.fill();
  if (p.sprinting && p.moving) { // noise ring: sprinting is loud
    ctx.strokeStyle = 'rgba(255,190,110,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 26 + Math.sin(t * 9) * 5, 0, 7); ctx.stroke();
  }
  const disguised = p.disguiseT > 0;
  ctx.save(); ctx.translate(x, y + bob * 0.4); ctx.rotate(p.angle);
  ctx.fillStyle = disguised ? '#6e6250' : '#1f6e6a';
  const squash = p.sneaking ? 0.86 : 1;
  ctx.beginPath();
  ctx.moveTo(16 * squash, 0); ctx.quadraticCurveTo(7, -14.5 * squash, -11, -12);
  ctx.quadraticCurveTo(-19, 0, -11, 12); ctx.quadraticCurveTo(7, 14.5 * squash, 16 * squash, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = disguised ? '#8a7c62' : '#2c9a92'; ctx.fillRect(-4.5, -12.5, 5.5, 25);
  // satchel of rescued letters, fattening as the night goes on
  ctx.fillStyle = '#8a5a2c';
  rr(ctx, -13, 3, 9 + Math.min(6, s.lettersGot * 0.5), 9, 2.5); ctx.fill();
  ctx.fillStyle = '#efe3c2'; ctx.fillRect(-11.5, 1.4, 6, 3.4);
  ctx.restore();
  // hood / porter cap
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(x, y + bob * 0.4, 7.4, 0, 7); ctx.fill();
  ctx.fillStyle = disguised ? '#54483a' : '#17524e';
  ctx.beginPath(); ctx.arc(x, y + bob * 0.4, 8.8, p.angle + 2.0, p.angle + 4.3); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + Math.cos(p.angle) * 6.4, y + bob * 0.4 + Math.sin(p.angle) * 6.4,
    6.2, 3.2, p.angle, 0, 7); ctx.fill();
  // gold ring so the eye always finds the librarian
  ctx.strokeStyle = 'rgba(255,214,110,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 16.5, 0, 7); ctx.stroke();
  if (s.hiddenNow) text(ctx, '◌ hidden', x, y - 27, 12.5, '#a8d8ff', 'center', 800);
  if (disguised) text(ctx, '♟ disguised', x, y - 27, 12.5, '#e8d9b8', 'center', 800);
}

function drawProps(ctx, s, t) {
  const world = s.world;
  // lamps
  for (const lamp of world.lamps) {
    const x = lamp.x, y = py(lamp.y);
    if (lamp.lit) {
      const flick = 0.92 + Math.sin(t * 11 + lamp.flicker) * 0.08;
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 122 * flick);
      glow.addColorStop(0, 'rgba(255,216,140,0.42)');
      glow.addColorStop(0.55, 'rgba(255,196,110,0.14)');
      glow.addColorStop(1, 'rgba(255,196,110,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 122 * flick, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#2c2438'; rr(ctx, x - 3, y - 3, 6, 14, 2); ctx.fill();
    ctx.fillStyle = lamp.lit ? '#ffe2a0' : '#4c4c58';
    ctx.beginPath(); ctx.arc(x, y - 6, 6.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y - 6, 6.4, 0, 7); ctx.stroke();
  }
  // letters: little envelopes with a wax dot, sparkle in turn
  world.letters.forEach((letter, i) => {
    if (letter.taken) return;
    const x = letter.x, y = py(letter.y) + Math.sin(t * 2.6 + i * 1.7) * 1.6;
    ctx.fillStyle = 'rgba(255,220,140,0.35)';
    ctx.beginPath(); ctx.arc(x, y, 13 + Math.sin(t * 3 + i) * 2.4, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(i * 2.3) * 0.35);
    ctx.fillStyle = '#f6ecd2'; rr(ctx, -8.5, -6, 17, 12, 2); ctx.fill();
    ctx.strokeStyle = '#b8a67c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-8.5, -6); ctx.lineTo(0, 1.5); ctx.lineTo(8.5, -6); ctx.stroke();
    ctx.fillStyle = '#b83c3c'; ctx.beginPath(); ctx.arc(0, 2.4, 2.6, 0, 7); ctx.fill();
    ctx.restore();
  });
  // chests
  for (const chest of world.chests) {
    const x = chest.x, y = py(chest.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 13, y - 6, 28, 20);
    ctx.fillStyle = chest.opened ? '#4c3a24' : '#6e4c26';
    rr(ctx, x - 14, y - 10, 28, 20, 3); ctx.fill();
    ctx.fillStyle = '#c9a24b'; ctx.fillRect(x - 14, y - 2, 28, 3);
    ctx.fillRect(x - 3, y - 10, 6, 20);
    if (!chest.opened) text(ctx, '✦', x, y - 18, 13, '#ffd98a', 'center', 900);
  }
  // the sealed bundle — tonight's prize
  if (!world.bundle.taken) {
    const x = world.bundle.x, y = py(world.bundle.y);
    const pulse = 1 + Math.sin(t * 3.4) * 0.09;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 74 * pulse);
    glow.addColorStop(0, 'rgba(255,226,150,0.65)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 74 * pulse, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,150,0.85)'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 22;
    ctx.beginPath(); ctx.arc(x, y, 27 * pulse, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(x, y - 2); ctx.rotate(-0.12);
    ctx.fillStyle = '#f2e4bc'; rr(ctx, -17, -12, 34, 24, 3); ctx.fill();
    ctx.strokeStyle = '#b83c3c'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
    ctx.fillStyle = '#b83c3c'; ctx.beginPath(); ctx.arc(0, 0, 5.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e88a8a'; ctx.beginPath(); ctx.arc(-1.6, -1.6, 1.8, 0, 7); ctx.fill();
    ctx.restore();
    text(ctx, 'SEALED BUNDLE', x, y - 40, 13, '#ffe9b0', 'center', 900);
  }
  // exit door
  const ex = world.exit.x, ey = py(world.exit.y);
  const open = s.hasBundle;
  const glow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 80);
  glow.addColorStop(0, open ? 'rgba(140,255,190,0.55)' : 'rgba(150,200,255,0.42)');
  glow.addColorStop(1, 'rgba(140,255,190,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ex, ey, 80, 0, 7); ctx.fill();
  ctx.fillStyle = open ? '#1f5c40' : '#33507a'; rr(ctx, ex - 20, ey - 24, 40, 48, 7); ctx.fill();
  ctx.strokeStyle = open ? '#7fe8ae' : '#a8c8f0'; ctx.lineWidth = 2.6;
  rr(ctx, ex - 20, ey - 24, 40, 48, 7); ctx.stroke();
  ctx.fillStyle = open ? '#b8ffd4' : '#54627e'; ctx.fillRect(ex - 1.6, ey - 24, 3.2, 48);
  ctx.fillStyle = '#e8b34b';
  ctx.beginPath(); ctx.arc(ex - 7, ey, 3, 0, 7); ctx.arc(ex + 7, ey, 3, 0, 7); ctx.fill();
  text(ctx, open ? 'EXIT → DAWN' : 'EXIT (need bundle)', Math.min(ex, 1172), ey - 36, 13.5,
    open ? '#aef2c8' : '#a8b8d8', 'center', 900);
}

export function drawWorld(ctx, s, t) {
  const world = s.world, d = world.district;
  drawFloor(ctx, world);
  // cones under furniture edges but over floor
  for (const g of world.guards) drawCone(ctx, g, world, t);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const tile = world.grid[ty][tx], x = tx * TILE, y = py(ty * TILE);
      if (tile === T.SHELF) drawShelf(ctx, x, y, tx, ty, d);
      else if (tile === T.TABLE) drawTable(ctx, x, y, tx, ty);
      else if (tile === T.PLANT) drawPlant(ctx, x, y, tx, ty, t);
      else if (tile === T.WALL) drawWall(ctx, x, y, tx, ty, d);
      else if (tile === T.GATE) {
        const gate = world.gates.find(g => g.tx === tx && g.ty === ty);
        drawGate(ctx, x, y, gate?.open);
      }
    }
  }
  drawProps(ctx, s, t);
  // decoys, pebbles, smoke
  for (const decoy of s.decoys) {
    const x = decoy.x, y = py(decoy.y);
    ctx.strokeStyle = 'rgba(232,168,200,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 16 + Math.sin(t * 6) * 3, 0, 7); ctx.stroke();
    text(ctx, '✉', x, y, 19, '#f2c8dc', 'center', 900);
  }
  for (const pebble of s.pebbles) {
    const lift = Math.sin(Math.min(1, pebble.t / pebble.dur) * Math.PI) * 26;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(pebble.x, py(pebble.y) + 3, 5, 2.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8d2c2';
    ctx.beginPath(); ctx.arc(pebble.x, py(pebble.y) - lift, 4.2, 0, 7); ctx.fill();
  }
  const actors = [...world.guards.map(g => ({ y: g.y, g })), { y: s.player.y, p: true }]
    .sort((a, b) => a.y - b.y);
  for (const a of actors) {
    if (a.p) drawPlayer(ctx, s, t); else drawGuard(ctx, a.g, t);
  }
  for (const smoke of s.smokes) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + smoke.seed, r = smoke.r * (0.35 + hash(i, smoke.seed) * 0.6);
      const x = smoke.x + Math.cos(a) * r * 0.7, y = py(smoke.y) + Math.sin(a) * r * 0.5;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, smoke.r * 0.62);
      grad.addColorStop(0, `rgba(205,212,230,${0.34 * smoke.alpha})`);
      grad.addColorStop(1, 'rgba(205,212,230,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, smoke.r * 0.62, 0, 7); ctx.fill();
    }
  }
  // dust motes drifting in the lamplight
  ctx.fillStyle = 'rgba(255,236,190,0.4)';
  for (let i = 0; i < 46; i++) {
    const x = (hash(i, 5) * W + t * (4 + hash(i, 6) * 7)) % W;
    const y = HUD_H + ((hash(i, 7) * ROWS * TILE + Math.sin(t * 0.7 + i) * 9 + ROWS * TILE) % (ROWS * TILE));
    ctx.fillRect(x, y, 1.8, 1.8);
  }
  // particles + floaters
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, py(p.y), p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.str, f.x, py(f.y), f.size ?? 16, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  // aim reticle for the pebble
  if (s.phase === 'play' && s.aim.inside) {
    ctx.strokeStyle = 'rgba(255,226,150,0.85)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(s.aim.x, s.aim.y, 10, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.aim.x - 15, s.aim.y); ctx.lineTo(s.aim.x - 5, s.aim.y);
    ctx.moveTo(s.aim.x + 5, s.aim.y); ctx.lineTo(s.aim.x + 15, s.aim.y);
    ctx.moveTo(s.aim.x, s.aim.y - 15); ctx.lineTo(s.aim.x, s.aim.y - 5);
    ctx.moveTo(s.aim.x, s.aim.y + 5); ctx.lineTo(s.aim.x, s.aim.y + 15);
    ctx.stroke();
  }
  // night vignette, reddening as the eye fills
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.86);
  vig.addColorStop(0, 'rgba(4,6,18,0)');
  vig.addColorStop(1, `rgba(4,6,18,${0.3 + s.alertMax * 0.002})`);
  ctx.fillStyle = vig; ctx.fillRect(0, HUD_H, W, ROWS * TILE);
  if (s.alertMax > 62) {
    ctx.strokeStyle = `rgba(232,64,64,${(s.alertMax - 62) / 90})`;
    ctx.lineWidth = 7; ctx.strokeRect(3, HUD_H + 3, W - 6, ROWS * TILE - 6);
  }
}

export function drawHUD(ctx, s) {
  ctx.fillStyle = '#12152a'; ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#c9a24b'; ctx.fillRect(0, HUD_H - 2.5, W, 2.5);
  const spec = s.world.spec;
  text(ctx, '☾ THE NIGHT LIBRARIAN', 18, 21, 19, '#f2e4bc', 'left', 900);
  text(ctx, `Night ${spec.n}/${NIGHT_COUNT} · ${spec.name} · ${s.world.district.name}`,
    18, 46, 14.5, '#a8b8d8');
  // the title numbers, always on screen
  ctx.fillStyle = 'rgba(201,162,75,0.16)'; rr(ctx, 442, 7, 396, 50, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,75,0.65)'; ctx.lineWidth = 1.6; rr(ctx, 442, 7, 396, 50, 9); ctx.stroke();
  text(ctx, `✉ ${s.totalLetters}/${TOTAL_LETTERS} letters saved`, 640, 23, 20, '#ffe9b0', 'center', 900);
  text(ctx, `tonight ${s.lettersGot}/12 · ${s.hasBundle ? 'bundle ✓ — reach the EXIT' : 'steal the SEALED BUNDLE, then escape'}`,
    640, 46, 14, s.hasBundle ? '#aef2c8' : '#d8cfae', 'center', 700);
  // alert eye
  const ex = 918, ey = 32;
  text(ctx, '◉', ex - 44, ey, 21, '#ffd98a', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, ex - 26, ey - 9, 128, 18, 9); ctx.fill();
  const alert = s.alertMax / 100;
  ctx.fillStyle = alert > 0.62 ? '#e84040' : alert > 0.35 ? '#f0963c' : '#f0d06e';
  if (alert > 0.01) { rr(ctx, ex - 26, ey - 9, Math.max(15, 128 * alert), 18, 9); ctx.fill(); }
  text(ctx, s.alertMax >= 100 ? 'SPOTTED!' : s.alertMax > 35 ? 'suspicion…' : 'unseen',
    ex + 112, ey + 1, 14.5, alert > 0.35 ? '#ffb08a' : '#a8d8b8', 'left', 800);
  const mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
  text(ctx, `⏱ ${mins}:${String(secs).padStart(2, '0')}   spotted ×${s.spottedThisNight}`,
    1258, 21, 16, '#d8e2f2', 'right', 800);
  text(ctx, s.modeName, 1258, 46, 14, '#8a9cc0', 'right', 700);
}

export function drawToolBar(ctx, s) {
  const y0 = HUD_H + ROWS * TILE;
  ctx.fillStyle = '#12152a'; ctx.fillRect(0, y0, W, 48);
  ctx.fillStyle = '#c9a24b'; ctx.fillRect(0, y0, W, 2.5);
  TOOLS.forEach((tool, i) => {
    const x = 14 + i * 104, charges = s.tools[tool.id] ?? 0;
    const ready = charges > 0;
    ctx.fillStyle = ready ? 'rgba(64,72,120,0.55)' : 'rgba(40,44,70,0.4)';
    rr(ctx, x, y0 + 6, 97, 36, 7); ctx.fill();
    ctx.strokeStyle = ready ? 'rgba(201,162,75,0.8)' : 'rgba(120,130,170,0.35)';
    ctx.lineWidth = 1.4; rr(ctx, x, y0 + 6, 97, 36, 7); ctx.stroke();
    text(ctx, tool.key, x + 11, y0 + 24, 13, '#8a9cc0', 'center', 900);
    text(ctx, tool.glyph, x + 30, y0 + 24, 18, ready ? '#ffe9b0' : '#5c6a8c', 'center', 900);
    const short = { pebble: 'Pebble', smoke: 'Smoke', disguise: 'Coat', snuffer: 'Snuffer',
      lockpick: 'Lockpick', mirror: 'Mirror', decoy: 'Decoy', moonstep: 'Moonstep' }[tool.id];
    text(ctx, short, x + 46, y0 + 17, 12, ready ? '#e8e2ce' : '#6a7696', 'left', 800);
    text(ctx, `×${charges}`, x + 46, y0 + 33, 12, ready ? '#aef2c8' : '#5c6a8c', 'left', 900);
  });
  text(ctx, 'WASD move · Shift sprint (loud) · C sneak · Click pebble · P pause',
    1266, y0 + 24, 13.5, '#8a9cc0', 'right', 700);
}
