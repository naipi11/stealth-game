// Screens: title, the 36-night ledger, the guard codex, pause,
// caught and dawn. Each screen repeats the title numbers in its own
// layout — the ledger counts 36 nights and 432 letters, the codex
// counts 12 guard types, 8 tools and 8 endings — so every screenshot
// carries a different slice of the game's real content.

import { DISTRICTS, ENDINGS, GUARD_TYPES, MODES, NIGHTS, TOOLS,
  TOTAL_LETTERS, TOTAL_STARS, endingFor } from './data.js';
import { W, H, rr, text } from './render.js';

export const MENU_MODES = MODES.map((m, i) => ({
  id: m.id, x: 196 + i * 228, y: 472, w: 212, h: 76,
}));
export const MENU_LINKS = [
  { id: 'nights', label: '☾ 36 Nights Ledger', x: 300, y: 572, w: 212, h: 46 },
  { id: 'codex', label: '◉ Guard Codex', x: 534, y: 572, w: 212, h: 46 },
  { id: 'help', label: '? How to Steal', x: 768, y: 572, w: 212, h: 46 },
];
export const BACK_BUTTON = { id: 'back', x: 24, y: 656, w: 150, h: 44 };
export const VICTORY_BUTTONS = [
  { id: 'next', label: 'Next Night →', x: 402, y: 578, w: 220, h: 52 },
  { id: 'replay', label: '↺ Replay', x: 640, y: 578, w: 170, h: 52 },
  { id: 'menu', label: '☾ Ledger', x: 828, y: 578, w: 170, h: 52 },
];

function panel(ctx, x, y, w, h, fill = 'rgba(13,16,34,0.93)') {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 5, y + 7, w, h, 16); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,75,0.85)'; ctx.lineWidth = 2.2;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(201,162,75,0.3)'; ctx.lineWidth = 1;
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 11); ctx.stroke();
}

export function drawButton(ctx, b, label, sub, hot) {
  ctx.fillStyle = hot ? 'rgba(122,84,32,0.92)' : 'rgba(46,54,96,0.92)';
  rr(ctx, b.x, b.y, b.w, b.h, 11); ctx.fill();
  ctx.strokeStyle = hot ? '#ffd98a' : 'rgba(168,184,216,0.65)';
  ctx.lineWidth = hot ? 2.4 : 1.6; rr(ctx, b.x, b.y, b.w, b.h, 11); ctx.stroke();
  text(ctx, label, b.x + b.w / 2, b.y + (sub ? 24 : b.h / 2 + 1), 18,
    hot ? '#fff2d2' : '#e8e2ce', 'center', 900);
  if (sub) text(ctx, sub, b.x + b.w / 2, b.y + 52, 12, '#b8c4de', 'center', 600);
}

function wrap(ctx, str, x, y, maxW, size, color, lh = 21, align = 'center') {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, yy, size, color, align, 600);
      line = word; yy += lh;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, yy, size, color, align, 600);
  return yy;
}

export function drawMenu(ctx, s, t) {
  ctx.fillStyle = 'rgba(6,8,20,0.58)'; ctx.fillRect(0, 0, W, H);
  // moon + drifting ash over the title
  const moon = ctx.createRadialGradient(1092, 108, 8, 1092, 108, 130);
  moon.addColorStop(0, 'rgba(246,236,205,0.95)'); moon.addColorStop(0.28, 'rgba(246,236,205,0.28)');
  moon.addColorStop(1, 'rgba(246,236,205,0)');
  ctx.fillStyle = moon; ctx.beginPath(); ctx.arc(1092, 108, 130, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6eccd'; ctx.beginPath(); ctx.arc(1092, 108, 37, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(190,175,140,0.5)';
  ctx.beginPath(); ctx.arc(1080, 96, 7, 0, 7); ctx.arc(1104, 120, 5, 0, 7); ctx.fill();
  for (let i = 0; i < 60; i++) {
    const x = (i * 173 + t * (9 + (i % 5) * 3)) % W;
    const y = (i * 97 + Math.sin(t + i) * 14 + H) % H;
    ctx.fillStyle = i % 4 ? 'rgba(220,215,200,0.4)' : 'rgba(255,170,90,0.75)';
    ctx.fillRect(x, y, 2.2, 2.2);
  }
  text(ctx, '☾', 640, 74, 40, '#ffd98a', 'center', 900);
  text(ctx, 'THE NIGHT LIBRARIAN', 640, 128, 57, '#f6eccd', 'center', 900);
  text(ctx, 'Steal back 432 burned letters across 36 nights', 640, 172, 25, '#ffd98a', 'center', 800);
  wrap(ctx, 'The Censor-General burned every love letter, confession and last word in the Grand Library. ' +
    'You catalogued them all. For 36 nights you slip past 12 kinds of guard, steal the sealed bundle ' +
    'and reach the dawn door unseen — get caught, and the letters burn twice.',
    640, 206, 860, 16.5, '#c8d2e8', 23);
  // the five title numbers as ledger chips
  const chips = [
    ['36', 'nights'], ['432', 'letters'], ['12', 'guard types'],
    ['8', 'tools'], ['8', 'endings'], ['108', 'stars'],
  ];
  chips.forEach(([num, label], i) => {
    const x = 238 + i * 136;
    ctx.fillStyle = 'rgba(18,21,42,0.92)'; rr(ctx, x, 296, 122, 74, 11); ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,75,0.75)'; ctx.lineWidth = 1.8;
    rr(ctx, x, 296, 122, 74, 11); ctx.stroke();
    text(ctx, num, x + 61, 322, 31, '#ffe9b0', 'center', 900);
    text(ctx, label, x + 61, 351, 13.5, '#a8b8d8', 'center', 700);
  });
  text(ctx, `✉ ${s.totalLetters}/${TOTAL_LETTERS} letters already saved · ★ ${s.totalStars}/${TOTAL_STARS} · night ${Math.min(36, s.unlocked)}/36 reached`,
    640, 398, 17, '#aef2c8', 'center', 800);
  text(ctx, 'CHOOSE TONIGHT\u2019S THEFT', 640, 440, 15, '#8a9cc0', 'center', 900);
  MENU_MODES.forEach((b, i) => {
    drawButton(ctx, b, MODES[i].name, '', i === 0);
    wrap(ctx, MODES[i].rule, b.x + b.w / 2, b.y + 50, b.w - 22, 11.5, '#b8c4de', 15);
  });
  for (const b of MENU_LINKS) drawButton(ctx, b, b.label, '', false);
  text(ctx, 'WASD / arrows move · Shift sprint (loud) · C sneak · click throws a pebble · 1–8 tools · P pause · M mute',
    640, 656, 14.5, '#8a9cc0', 'center', 700);
}

export function drawNights(ctx, s) {
  ctx.fillStyle = '#0d1024'; ctx.fillRect(0, 0, W, H);
  text(ctx, '☾ THE 36-NIGHT LEDGER', 640, 40, 34, '#f6eccd', 'center', 900);
  text(ctx, `Six wings of the Grand Library · 12 letters a night · ${TOTAL_LETTERS} to save before dawn · ★ ${s.totalStars}/${TOTAL_STARS}`,
    640, 74, 16.5, '#a8b8d8', 'center', 700);
  DISTRICTS.forEach((d, di) => {
    const y = 104 + di * 90;
    text(ctx, d.short, 112, y + 38, 14, d.accent, 'center', 900);
    for (let k = 0; k < 6; k++) {
      const night = NIGHTS[di * 6 + k];
      const x = 196 + k * 176;
      const locked = night.n > s.unlocked;
      const stars = s.stars[night.n] ?? 0;
      ctx.fillStyle = locked ? 'rgba(30,34,58,0.9)' : 'rgba(38,44,80,0.95)';
      rr(ctx, x, y, 164, 78, 10); ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(110,122,160,0.4)' : d.accent;
      ctx.lineWidth = locked ? 1.2 : 2; rr(ctx, x, y, 164, 78, 10); ctx.stroke();
      ctx.fillStyle = locked ? '#39415e' : d.rug;
      rr(ctx, x, y, 164, 26, 10); ctx.fill(); ctx.fillRect(x, y + 16, 164, 10);
      text(ctx, `Night ${night.n}`, x + 12, y + 14, 14.5, locked ? '#7a86a8' : '#ffe9b0', 'left', 900);
      text(ctx, locked ? '🔒' : `✉ ${s.lettersByNight[night.n] ?? 0}/12`,
        x + 152, y + 14, 13, locked ? '#7a86a8' : '#aef2c8', 'right', 900);
      text(ctx, night.name, x + 12, y + 40, 13.5, locked ? '#66739a' : '#e8e2ce', 'left', 800);
      text(ctx, `${night.guards} guards · par ${night.par}s`, x + 12, y + 58, 11.5, '#8a9cc0', 'left', 700);
      text(ctx, '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars),
        x + 152, y + 58, 13, stars ? '#ffd98a' : '#4c5878', 'right', 900);
    }
  });
  drawButton(ctx, BACK_BUTTON, '← Back', '', false);
  text(ctx, 'Click a night to steal it. Stars: finish · finish unseen · save all 12 letters.',
    720, 678, 15, '#8a9cc0', 'center', 700);
}

export function drawCodex(ctx, s) {
  ctx.fillStyle = '#0d1024'; ctx.fillRect(0, 0, W, H);
  text(ctx, '◉ THE GUARD CODEX', 640, 38, 33, '#f6eccd', 'center', 900);
  text(ctx, '12 guard types · 8 tools · 8 endings — know them all before the ash carts roll',
    640, 70, 16.5, '#a8b8d8', 'center', 700);
  GUARD_TYPES.forEach((g, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 24 + col * 244, y = 92 + row * 128;
    ctx.fillStyle = 'rgba(32,38,70,0.95)'; rr(ctx, x, y, 232, 116, 11); ctx.fill();
    ctx.strokeStyle = g.color; ctx.lineWidth = 2; rr(ctx, x, y, 232, 116, 11); ctx.stroke();
    // portrait disc
    ctx.fillStyle = g.coat; ctx.beginPath(); ctx.arc(x + 34, y + 36, 24, 0, 7); ctx.fill();
    ctx.strokeStyle = g.color; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + 34, y + 36, 24, 0, 7); ctx.stroke();
    text(ctx, g.glyph, x + 34, y + 37, 24, g.color, 'center', 900);
    text(ctx, g.name, x + 68, y + 24, 16.5, '#f2e4bc', 'left', 900);
    const traits = g.speed === 0 ? 'stationary' :
      g.hearing >= 150 ? 'keen ears' : g.vision >= 185 ? 'far sight' : 'patrols';
    text(ctx, `${traits} · sight ${g.vision} · ears ${g.hearing}`, x + 68, y + 46, 11.5, '#8a9cc0', 'left', 700);
    wrap(ctx, g.rule, x + 14, y + 74, 206, 12, '#c8d2e8', 16, 'left');
  });
  // tools + endings column
  const x = 1012;
  panel(ctx, x, 92, 244, 372);
  text(ctx, '8 TOOLS (keys 1–8)', x + 122, 118, 16, '#ffe9b0', 'center', 900);
  TOOLS.forEach((tool, i) => {
    const y = 144 + i * 39;
    text(ctx, tool.key, x + 22, y, 13, '#8a9cc0', 'center', 900);
    text(ctx, tool.glyph, x + 46, y, 17, '#ffd98a', 'center', 900);
    text(ctx, tool.name, x + 66, y - 7, 13.5, '#e8e2ce', 'left', 800);
    const brief = { pebble: 'click: guards investigate', smoke: 'breaks every stare',
      disguise: 'walk as staff 8s', snuffer: 'pinch out a lamp',
      lockpick: 'grilles & chests', mirror: 'blind facing guards',
      decoy: 'guards gather to read', moonstep: 'step through shadow' }[tool.id];
    text(ctx, brief, x + 66, y + 9, 10.5, '#8a9cc0', 'left', 600);
  });
  panel(ctx, 24, 484, 976, 158);
  text(ctx, '8 ENDINGS — the dawn decides by letters saved, times spotted and stars',
    512, 510, 16.5, '#ffe9b0', 'center', 900);
  ENDINGS.forEach((e, i) => {
    const ex = 44 + (i % 4) * 244, ey = 544 + Math.floor(i / 4) * 52;
    const yours = endingFor(s.campaign).id === e.id;
    text(ctx, `${yours ? '☾ ' : ''}${e.name}`, ex, ey, 14.5,
      yours ? '#aef2c8' : '#e8e2ce', 'left', 900);
    text(ctx, e.need, ex, ey + 19, 11, '#8a9cc0', 'left', 600);
  });
  drawButton(ctx, BACK_BUTTON, '← Back', '', false);
  text(ctx, `Your ending so far: ${endingFor(s.campaign).name} · ✉ ${s.totalLetters}/${TOTAL_LETTERS}`,
    760, 678, 15.5, '#aef2c8', 'center', 800);
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6,8,20,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 66, 700, 588);
  text(ctx, '? HOW TO STEAL A NIGHT', 640, 108, 29, '#f6eccd', 'center', 900);
  const lines = [
    ['☾ The job', 'Steal the glowing SEALED BUNDLE, then reach the EXIT door. ' +
      'The 12 loose letters each night are optional — all 432 for the best ending.'],
    ['👁 Vision cones', 'Yellow is calm, orange suspicious, red means run. The meter ' +
      'above a guard fills as it stares; break line of sight behind shelves and it cools.'],
    ['◌ Cover', 'Plants and shadow pools hide you. Lamp light and the bright rug expose ' +
      'you. Lantern Keepers burn shadow away; drones and wraiths ignore shelves.'],
    ['♪ Noise', 'Shift sprints — fast and loud, guards investigate. C sneaks — slow, ' +
      'quiet, harder to see. Click throws a pebble to pull a patrol away.'],
    ['⚿ Tools 1–8', 'Smoke breaks stares, the porter coat disguises you, the snuffer ' +
      'kills lamps, lockpicks open grilles and chests, mirror flash blinds, decoys ' +
      'gather readers, moonstep steps through shadow. Chests refill charges.'],
    ['★ Stars', 'One for escaping, one for never being fully spotted, one for all ' +
      '12 letters. 108 stars and 432 letters earn Dawn, Unburned.'],
  ];
  let y = 150;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, 17, '#ffd98a', 'left', 900);
    y = wrap(ctx, body, 340, y + 24, 600, 14.5, '#c8d2e8', 20, 'left') + 34;
  }
  drawButton(ctx, { x: 545, y: 588, w: 190, h: 46 }, '← Back', '', true);
}

export function drawPause(ctx, s) {
  ctx.fillStyle = 'rgba(6,8,20,0.66)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 196, 400, 328);
  text(ctx, '☾ PAUSED', 640, 252, 36, '#f6eccd', 'center', 900);
  text(ctx, `Night ${s.world.spec.n}/36 · ${s.world.spec.name}`, 640, 292, 17, '#a8b8d8', 'center', 700);
  text(ctx, `✉ ${s.totalLetters}/${TOTAL_LETTERS} letters · tonight ${s.lettersGot}/12`,
    640, 322, 16, '#ffe9b0', 'center', 800);
  drawButton(ctx, { x: 530, y: 352, w: 220, h: 48 }, '▶ Keep Stealing', '', true);
  drawButton(ctx, { x: 530, y: 412, w: 220, h: 48 }, '↺ Restart Night', '', false);
  drawButton(ctx, { x: 530, y: 472, w: 220, h: 48 }, '☾ Abandon to Ledger', '', false);
}

export function drawCaught(ctx, s) {
  ctx.fillStyle = 'rgba(40,6,10,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 176, 500, 368, 'rgba(34,12,20,0.95)');
  text(ctx, '✦ CAUGHT', 640, 238, 44, '#ff9a8a', 'center', 900);
  wrap(ctx, s.caughtBy
    ? `The ${s.caughtBy} has you by the coat. The bundle goes back to the furnace — ` +
      'but the night is young, and so is your patience.'
    : 'A hand closes on your coat. The bundle goes back to the furnace.',
    640, 286, 420, 16, '#e8c8c0', 22);
  text(ctx, `✉ ${s.totalLetters}/${TOTAL_LETTERS} letters still saved · night ${s.world.spec.n}/36`,
    640, 352, 16.5, '#ffe9b0', 'center', 800);
  drawButton(ctx, { x: 520, y: 392, w: 240, h: 52 }, '↺ Try the Night Again', '', true);
  drawButton(ctx, { x: 520, y: 458, w: 240, h: 52 }, '☾ Back to Ledger', '', false);
}

export function drawVictory(ctx, s, t) {
  ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fillRect(0, 0, W, H);
  // dawn rays behind the panel
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.05;
    ctx.strokeStyle = 'rgba(255,214,130,0.13)'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(640, 330);
    ctx.lineTo(640 + Math.cos(a) * 620, 330 + Math.sin(a) * 620); ctx.stroke();
  }
  panel(ctx, 330, 78, 620, 564);
  const r = s.result;
  text(ctx, '☀ DAWN — YOU SLIPPED AWAY', 640, 122, 27, '#f6eccd', 'center', 900);
  text(ctx, `Night ${s.world.spec.n}/36 · ${s.world.spec.name} · ${s.world.district.name}`,
    640, 154, 16, '#a8b8d8', 'center', 700);
  // grade medallion
  const grad = ctx.createRadialGradient(452, 248, 8, 452, 248, 66);
  grad.addColorStop(0, '#ffeeb8'); grad.addColorStop(1, '#c9932c');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(452, 248, 62, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a6414'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(452, 248, 62, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(452, 248, 50, 0, 7); ctx.stroke();
  text(ctx, r.grade, 452, 250, 64, '#5c4310', 'center', 900);
  text(ctx, '★★★'.slice(0, r.stars) + '☆☆☆'.slice(0, 3 - r.stars),
    452, 332, 30, '#ffd98a', 'center', 900);
  const rows = [
    ['✉ Letters tonight', `${r.letters}/12`],
    ['✉ Letters saved', `${s.totalLetters}/${TOTAL_LETTERS}`],
    ['👁 Times spotted', r.spotted === 0 ? 'never — a ghost' : `${r.spotted}`],
    ['⏱ Time', `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')} (par ${s.world.spec.par}s)`],
    ['★ Stars', `${s.totalStars}/${TOTAL_STARS}`],
    ['Score', `${r.score}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 208 + i * 37;
    text(ctx, k, 566, y, 16.5, '#a8b8d8', 'left', 700);
    text(ctx, v, 900, y, 17.5, '#f2e4bc', 'right', 900);
  });
  // rescued authors roll
  ctx.fillStyle = 'rgba(201,162,75,0.14)'; rr(ctx, 386, 446, 508, 62, 9); ctx.fill();
  text(ctx, 'Tonight you saved the words of', 640, 466, 13, '#8a9cc0', 'center', 700);
  wrap(ctx, r.authors.length ? r.authors.join(' · ') : 'the sealed bundle, at least',
    640, 488, 480, 13.5, '#e8d9b8', 17);
  const ending = endingFor(s.campaign);
  text(ctx, `Ending on course: ${ending.name} — ${ending.need}`, 640, 536, 15, '#aef2c8', 'center', 800);
  for (const b of VICTORY_BUTTONS)
    drawButton(ctx, b, b.id === 'next' && s.world.spec.n >= 36 ? '☀ The Dawn' : b.label, '', b.id === 'next');
}
