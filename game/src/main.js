// The Night Librarian — game state, input and the night loop.
// Steal the sealed bundle, gather up to 12 loose letters, reach the
// dawn door. 36 nights × 12 letters = 432 burned letters to save,
// 12 guard types to outwit, 8 tools, 8 endings, 4 modes.

import { LETTER_AUTHORS, MODES, NIGHTS, TOOLS, TOTAL_LETTERS } from './data.js';
import { HUD_H, ROWS, TILE, buildNight, concealment, isWalkBlocked, tileAt, T } from './world.js';
import { hearNoise, sendToInvestigate, updateGuard } from './guards.js';
import { drawHUD, drawToolBar, drawWorld } from './render.js';
import { BACK_BUTTON, MENU_LINKS, MENU_MODES, VICTORY_BUTTONS,
  drawCaught, drawCodex, drawHelp, drawMenu, drawNights, drawPause, drawVictory } from './screens.js';
import { duckPad, ensureAudio, setMuted, sfx, startPad } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const SAVE_KEY = 'night-librarian-v1';
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* private mode: play unsaved */ }
  return { unlocked: 1, stars: {}, lettersByNight: {}, spottedTotal: 0, endlessBest: 0 };
}
const save = loadSave();
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* unsaved */ }
}

const s = {
  phase: 'menu',            // menu | nights | codex | help | play | pause | caught | victory
  mode: 'story', modeName: '36 Nights',
  world: buildNight(18),
  player: null, aim: { x: 640, y: 360, inside: false },
  tools: {}, lettersGot: 0, hasBundle: false, time: 0,
  spottedThisNight: 0, alertMax: 0, hiddenNow: false,
  particles: [], floaters: [], pebbles: [], smokes: [], decoys: [],
  message: '', messageT: 0, caughtBy: '', result: null,
  unlocked: save.unlocked, stars: save.stars, lettersByNight: save.lettersByNight,
  endlessDepth: 0, frozen: false, tutorialT: 0,
};
s.player = freshPlayer(s.world);

function freshPlayer(world) {
  return {
    x: world.spawn.x, y: world.spawn.y, angle: -Math.PI / 2,
    moving: false, sneaking: false, sprinting: false, stepPhase: 0,
    disguiseT: 0, noiseT: 0, stepSfxT: 0,
  };
}

Object.defineProperty(s, 'totalLetters', {
  get() {
    const saved = Object.values(s.lettersByNight).reduce((a, b) => a + b, 0);
    const already = s.lettersByNight[s.world.spec.n] ?? 0;
    return Math.min(TOTAL_LETTERS, saved + Math.max(0, s.lettersGot - already));
  },
});
Object.defineProperty(s, 'totalStars', {
  get: () => Object.values(s.stars).reduce((a, b) => a + b, 0),
});
Object.defineProperty(s, 'campaign', {
  get: () => ({
    letters: s.totalLetters, spotted: save.spottedTotal,
    nights: Object.keys(s.stars).length, stars: s.totalStars,
  }),
});

function freshTools() {
  const tools = {};
  for (const tool of TOOLS) tools[tool.id] = tool.charges;
  return tools;
}

function startNight(nightNumber, mode = s.mode, seedOverride = null, guardBonus = 0) {
  s.mode = mode;
  s.modeName = MODES.find(m => m.id === mode).name +
    (mode === 'endless' ? ` · depth ${s.endlessDepth + 1}` : '');
  s.world = buildNight(nightNumber, seedOverride, guardBonus);
  s.player = freshPlayer(s.world);
  s.tools = freshTools();
  s.lettersGot = 0; s.hasBundle = false; s.time = 0;
  s.spottedThisNight = 0; s.alertMax = 0; s.caughtBy = '';
  s.particles = []; s.floaters = []; s.pebbles = []; s.smokes = []; s.decoys = [];
  s.phase = 'play';
  s.tutorialT = nightNumber === 1 && mode === 'story' ? 14 : 6;
  say(`Night ${s.world.spec.n}/36 — steal the sealed bundle, then reach the EXIT.`);
}

function say(str, secs = 4.2) { s.message = str; s.messageT = secs; }

function burst(x, y, color, count = 14, speed = 90) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    s.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
      life: 0.55 + Math.random() * 0.5, maxLife: 1, size: 2 + Math.random() * 2.6, color,
    });
  }
}
function floater(x, y, str, color = '#ffe9b0', size = 16) {
  s.floaters.push({ x, y, str, color, size, life: 1.5 });
}

// --- tools (keys 1–8, pebble aims with the mouse) -------------------
function useTool(id, aimX = null, aimY = null) {
  if (s.phase !== 'play') return false;
  if ((s.tools[id] ?? 0) <= 0) { sfx.denied(); say('No charges left — chests refill tools.'); return false; }
  const p = s.player, world = s.world;
  const spend = () => { s.tools[id]--; };
  switch (id) {
    case 'pebble': {
      const tx = aimX ?? p.x + Math.cos(p.angle) * 190;
      const ty = aimY ?? p.y + Math.sin(p.angle) * 190;
      spend();
      s.pebbles.push({
        x: p.x, y: p.y, x0: p.x, y0: p.y, x1: tx, y1: ty, t: 0,
        dur: Math.max(0.28, Math.hypot(tx - p.x, ty - p.y) / 520),
      });
      return true;
    }
    case 'smoke':
      spend();
      s.smokes.push({ x: p.x, y: p.y, r: 26, alpha: 1, life: 5, seed: Math.random() * 9 });
      sfx.smoke(); say('Smoke! Every stare is broken — move.');
      return true;
    case 'disguise':
      spend(); p.disguiseT = 8; sfx.disguise();
      say('Porter coat on. Inspectors still know your face.');
      return true;
    case 'snuffer': {
      const lit = world.lamps.filter(l => l.lit)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!lit) {
        sfx.denied(); say('Every lamp is already out. The dark is yours.'); return false;
      }
      spend(); lit.lit = false; sfx.snuff();
      burst(lit.x, lit.y - 6, '#ffd98a', 10, 55);
      say('Lamp pinched out. Darkness is cover.');
      return true;
    }
    case 'lockpick': {
      const gate = world.gates.find(g => !g.open &&
        Math.hypot(g.tx * TILE + 16 - p.x, g.ty * TILE + 16 - p.y) < 58);
      const chest = world.chests.find(c => !c.opened &&
        Math.hypot(c.x - p.x, c.y - p.y) < 52);
      if (gate) {
        spend(); sfx.pick(); setTimeout(() => sfx.unlock(), 160);
        gate.open = true; world.grid[gate.ty][gate.tx] = T.FLOOR;
        floater(gate.tx * TILE + 16, gate.ty * TILE, 'grille open', '#aef2c8');
        return true;
      }
      if (chest) { spend(); openChest(chest); return true; }
      sfx.denied(); say('Stand by a locked grille or chest to pick it.');
      return false;
    }
    case 'mirror': {
      spend(); sfx.mirror();
      let blinded = 0;
      for (const g of world.guards) {
        const d = Math.hypot(g.x - p.x, g.y - p.y);
        const facingMe = Math.abs(Math.atan2(p.y - g.y, p.x - g.x) - g.angle) < 1.2 ||
          Math.abs(Math.abs(Math.atan2(p.y - g.y, p.x - g.x) - g.angle) - Math.PI * 2) < 1.2;
        if (d < 300 && facingMe) { g.blindT = 3; g.alert = Math.min(g.alert, 30); blinded++; }
      }
      burst(p.x, p.y - 8, '#fff6cf', 22, 150);
      say(blinded ? `Mirror flash — ${blinded} guard${blinded > 1 ? 's' : ''} blinded!`
        : 'Mirror flash — nobody was looking. This time.');
      return true;
    }
    case 'decoy':
      spend(); sfx.decoy();
      s.decoys.push({ x: p.x, y: p.y, life: 9 });
      for (const g of hearNoise(world.guards, p.x, p.y, 260))
        sendToInvestigate(g, p.x, p.y, 42);
      say('A perfumed decoy letter. Guards gather to read it.');
      return true;
    case 'moonstep': {
      const tx = aimX ?? p.x + Math.cos(p.angle) * 150;
      const ty = aimY ?? p.y + Math.sin(p.angle) * 150;
      const d = Math.hypot(tx - p.x, ty - p.y) || 1;
      const step = Math.min(168, d);
      const nx = p.x + ((tx - p.x) / d) * step, ny = p.y + ((ty - p.y) / d) * step;
      if (isWalkBlocked(world.grid, nx, ny, 10)) {
        sfx.denied(); say('No shadow to step into there.'); return false;
      }
      spend(); sfx.moonstep();
      burst(p.x, p.y, '#a8c8ff', 16, 80);
      p.x = nx; p.y = ny;
      burst(p.x, p.y, '#cfe0ff', 16, 80);
      return true;
    }
  }
  return false;
}

function openChest(chest) {
  chest.opened = true; sfx.chest();
  const gifts = ['pebble', 'smoke', 'lockpick', 'moonstep', 'mirror', 'snuffer'];
  const a = gifts[Math.floor(Math.random() * gifts.length)];
  const b = gifts[Math.floor(Math.random() * gifts.length)];
  s.tools[a] += 2; s.tools[b] += 1;
  burst(chest.x, chest.y - 6, '#ffd98a', 18, 95);
  floater(chest.x, chest.y - 26, `+2 ${a} · +1 ${b}`, '#ffd98a', 15);
  say('Chest: tool charges refilled.');
}

// --- the night loop ---------------------------------------------------
const keys = new Set();
let alarmPulseT = 0, exitHintT = 0;

function update(dt) {
  if (s.phase !== 'play') return;
  s.time += dt;
  if (s.messageT > 0) s.messageT -= dt;
  if (s.tutorialT > 0) s.tutorialT -= dt;
  const p = s.player, world = s.world;

  // movement: sneak / walk / sprint, axis-separated collision
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  p.sneaking = keys.has('c') || keys.has('control');
  p.sprinting = (keys.has('shift')) && !p.sneaking;
  let mx = (right ? 1 : 0) - (left ? 1 : 0);
  let my = (down ? 1 : 0) - (up ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (p.moving) {
    mx /= len; my /= len;
    p.angle = Math.atan2(my, mx);
    const speed = p.sneaking ? 94 : p.sprinting ? 242 : 162;
    const nx = p.x + mx * speed * dt, ny = p.y + my * speed * dt;
    if (!isWalkBlocked(world.grid, nx, p.y, 11)) p.x = nx;
    if (!isWalkBlocked(world.grid, p.x, ny, 11)) p.y = ny;
    p.stepPhase += dt * speed * 0.055;
    p.stepSfxT -= dt;
    if (p.stepSfxT <= 0) { sfx.step(p.sprinting); p.stepSfxT = p.sprinting ? 0.24 : 0.38; }
    if (p.sprinting) {
      p.noiseT -= dt;
      if (p.noiseT <= 0) {
        p.noiseT = 0.5;
        for (const g of hearNoise(world.guards, p.x, p.y, 148))
          sendToInvestigate(g, p.x, p.y, 30);
      }
    }
  } else if (s.aim.inside) {
    p.angle = Math.atan2(s.aim.y - HUD_H - p.y, s.aim.x - p.x);
  }
  if (p.disguiseT > 0) p.disguiseT -= dt;

  // pickups
  for (const letter of world.letters) {
    if (!letter.taken && Math.hypot(letter.x - p.x, letter.y - p.y) < 25) {
      letter.taken = true; s.lettersGot++;
      sfx.letter(s.lettersGot);
      burst(letter.x, letter.y, '#ffe9b0', 12, 75);
      floater(letter.x, letter.y - 24,
        `✉ ${LETTER_AUTHORS[letter.index]} · ${s.totalLetters}/432`, '#ffe9b0', 14.5);
    }
  }
  if (!world.bundle.taken && Math.hypot(world.bundle.x - p.x, world.bundle.y - p.y) < 32) {
    world.bundle.taken = true; s.hasBundle = true; sfx.bundle();
    burst(world.bundle.x, world.bundle.y, '#ffd98a', 30, 130);
    floater(world.bundle.x, world.bundle.y - 34, 'SEALED BUNDLE STOLEN — to the EXIT!',
      '#aef2c8', 17);
    say('Bundle stolen. Now reach the EXIT door unseen.');
  }
  exitHintT -= dt;
  if (Math.hypot(world.exit.x - p.x, world.exit.y - p.y) < 36) {
    if (s.hasBundle) { finishNight(); return; }
    if (exitHintT <= 0) { exitHintT = 3; say('The dawn door stays shut without the sealed bundle.'); }
  }

  // pebbles land and clatter
  for (const pebble of s.pebbles) {
    pebble.t += dt;
    const k = Math.min(1, pebble.t / pebble.dur);
    pebble.x = pebble.x0 + (pebble.x1 - pebble.x0) * k;
    pebble.y = pebble.y0 + (pebble.y1 - pebble.y0) * k;
    if (k >= 1 && !pebble.landed) {
      pebble.landed = true; sfx.pebble();
      burst(pebble.x, pebble.y, '#d8d2c2', 8, 55);
      floater(pebble.x, pebble.y - 18, 'clatter!', '#d8d2c2', 13.5);
      for (const g of hearNoise(world.guards, pebble.x, pebble.y, 210))
        sendToInvestigate(g, pebble.x, pebble.y, 40);
    }
  }
  s.pebbles = s.pebbles.filter(pb => pb.t < pb.dur + 0.25);
  for (const smoke of s.smokes) {
    smoke.life -= dt;
    smoke.r = Math.min(96, smoke.r + dt * 46);
    smoke.alpha = Math.min(1, smoke.life / 1.6);
  }
  s.smokes = s.smokes.filter(sm => sm.life > 0);
  for (const decoy of s.decoys) decoy.life -= dt;
  s.decoys = s.decoys.filter(d => d.life > 0);

  const inSmoke = s.smokes.some(sm => Math.hypot(sm.x - p.x, sm.y - p.y) < sm.r);
  s.hiddenNow = concealment(world.grid, p.x, p.y, world.lamps) > 0.45 && !inSmoke;

  let maxAlert = 0;
  const ctxGuards = {
    player: p, world, disguised: p.disguiseT > 0, inSmoke,
    onSpotted(guard) {
      s.spottedThisNight++; save.spottedTotal++; persist();
      sfx.spotted();
      floater(p.x, p.y - 36, `SPOTTED by the ${guard.type.name}!`, '#ff9a8a', 17);
      if (s.mode === 'ghost') {
        s.caughtBy = guard.type.name; s.phase = 'caught'; sfx.caught();
      }
    },
    onCaught(guard) {
      if (s.phase !== 'play') return;
      s.caughtBy = guard.type.name; s.phase = 'caught'; sfx.caught();
      burst(p.x, p.y, '#ff9a8a', 24, 110);
    },
    onShout(captain) {
      floater(captain.x, captain.y - 40, '“THIEF! TO ME!”', '#ff9a8a', 15);
      for (const g of world.guards)
        if (g !== captain && Math.hypot(g.x - captain.x, g.y - captain.y) < 330)
          sendToInvestigate(g, p.x, p.y, 62);
    },
    onTwinAlert(twin) {
      for (const g of world.guards)
        if (g !== twin && g.type.id === 'twin') {
          g.state = 'chase'; g.alert = 100; g.lastSeen = { x: p.x, y: p.y };
        }
    },
    onCameraAlarm() {
      floater(p.x, p.y - 36, 'GLASS EYE ALARM!', '#aef2e2', 16);
      for (const g of world.guards) sendToInvestigate(g, p.x, p.y, 66);
    },
  };
  for (const guard of world.guards) {
    updateGuard(guard, dt, ctxGuards);
    maxAlert = Math.max(maxAlert, guard.alert);
    if (s.phase !== 'play') break;
  }
  s.alertMax = maxAlert;
  duckPad(maxAlert / 100);
  alarmPulseT -= dt;
  if (maxAlert > 58 && alarmPulseT <= 0) {
    alarmPulseT = 0.62 - maxAlert / 320;
    sfx.alarmPulse(maxAlert / 100);
  }

  for (const part of s.particles) {
    part.life -= dt; part.x += part.vx * dt; part.y += part.vy * dt;
    part.vy += 130 * dt; part.vx *= 0.94;
  }
  s.particles = s.particles.filter(part => part.life > 0);
  for (const f of s.floaters) { f.life -= dt; f.y -= dt * 26; }
  s.floaters = s.floaters.filter(f => f.life > 0);
}

function finishNight() {
  const spec = s.world.spec;
  const unseen = s.spottedThisNight === 0;
  const stars = 1 + (unseen ? 1 : 0) + (s.lettersGot >= 12 ? 1 : 0);
  const timeBonus = Math.max(0, Math.round((spec.par * 1.6 - s.time) * 4));
  const score = 400 + s.lettersGot * 100 + (unseen ? 500 : 0) + timeBonus;
  const grade = stars === 3 && s.time <= spec.par * 1.5 ? 'S'
    : stars >= 2 ? 'A' : s.lettersGot >= 6 ? 'B' : 'C';
  const authors = s.world.letters.filter(l => l.taken)
    .map(l => LETTER_AUTHORS[l.index]);
  s.result = { grade, stars, letters: s.lettersGot, spotted: s.spottedThisNight,
    time: s.time, score, authors };
  if (s.mode === 'story' || s.mode === 'ghost') {
    s.stars[spec.n] = Math.max(s.stars[spec.n] ?? 0, stars);
    s.lettersByNight[spec.n] = Math.max(s.lettersByNight[spec.n] ?? 0, s.lettersGot);
    s.unlocked = Math.max(s.unlocked, Math.min(36, spec.n + 1));
    save.unlocked = s.unlocked; save.stars = s.stars; save.lettersByNight = s.lettersByNight;
    persist();
  }
  if (s.mode === 'endless') {
    save.endlessBest = Math.max(save.endlessBest, s.endlessDepth + 1);
    persist();
  }
  s.phase = 'victory';
  sfx.win();
  burst(s.player.x, s.player.y, '#aef2c8', 36, 150);
}

// --- input --------------------------------------------------------------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 720,
  };
}
const inRect = (pos, b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h;

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  s.aim = { ...pos, inside: pos.y > HUD_H && pos.y < HUD_H + ROWS * TILE };
});
canvas.addEventListener('mousedown', (event) => {
  ensureAudio(); startPad();
  const pos = canvasPos(event);
  if (s.phase === 'menu') {
    for (const b of MENU_MODES) if (inRect(pos, b)) { sfx.click(); startMode(b.id); return; }
    for (const b of MENU_LINKS) if (inRect(pos, b)) { sfx.click(); s.phase = b.id; return; }
  } else if (s.phase === 'nights') {
    if (inRect(pos, BACK_BUTTON)) { s.phase = 'menu'; return; }
    for (let di = 0; di < 6; di++) for (let k = 0; k < 6; k++) {
      const night = NIGHTS[di * 6 + k];
      const rect = { x: 196 + k * 176, y: 104 + di * 90, w: 164, h: 78 };
      if (inRect(pos, rect) && night.n <= s.unlocked) {
        sfx.click(); startNight(night.n, 'story'); return;
      }
    }
  } else if (s.phase === 'codex' || s.phase === 'help') {
    if (inRect(pos, BACK_BUTTON) || (s.phase === 'help' && pos.y > 580)) s.phase = 'menu';
  } else if (s.phase === 'play') {
    if (pos.y > HUD_H && pos.y < HUD_H + ROWS * TILE) {
      if (event.button === 2) useTool('smoke');
      else useTool('pebble', pos.x, pos.y - HUD_H);
    }
  } else if (s.phase === 'pause') {
    if (inRect(pos, { x: 530, y: 352, w: 220, h: 48 })) s.phase = 'play';
    else if (inRect(pos, { x: 530, y: 412, w: 220, h: 48 })) startNight(s.world.spec.n, s.mode);
    else if (inRect(pos, { x: 530, y: 472, w: 220, h: 48 })) s.phase = 'menu';
  } else if (s.phase === 'caught') {
    if (inRect(pos, { x: 520, y: 392, w: 240, h: 52 })) startNight(s.world.spec.n, s.mode);
    else if (inRect(pos, { x: 520, y: 458, w: 240, h: 52 })) s.phase = 'menu';
  } else if (s.phase === 'victory') {
    for (const b of VICTORY_BUTTONS) if (inRect(pos, b)) {
      sfx.click();
      if (b.id === 'next') {
        if (s.mode === 'endless') {
          s.endlessDepth++;
          startNight(1 + (s.endlessDepth * 7) % 36, 'endless',
            424243 + s.endlessDepth * 977, Math.min(8, s.endlessDepth));
        } else if (s.world.spec.n >= 36) s.phase = 'codex';
        else startNight(s.world.spec.n + 1, s.mode);
      } else if (b.id === 'replay') startNight(s.world.spec.n, s.mode);
      else s.phase = 'nights';
      return;
    }
  }
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

function startMode(mode) {
  if (mode === 'story') startNight(Math.min(36, s.unlocked), 'story');
  else if (mode === 'ghost') startNight(Math.min(36, s.unlocked), 'ghost');
  else if (mode === 'daily') {
    const now = new Date();
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    startNight(1 + (seed % 36), 'daily', seed * 31 + 7, 2);
  } else if (mode === 'endless') {
    s.endlessDepth = 0;
    startNight(9, 'endless', 424243, 0);
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key))
    event.preventDefault();
  ensureAudio(); startPad();
  keys.add(key);
  if (key === 'm') { say(setMuted(!window.__muted) ? 'Muted.' : 'Sound on.'); window.__muted = !window.__muted; }
  if (s.phase === 'play') {
    const tool = TOOLS.find(t => t.key === key);
    if (tool) {
      const aim = s.aim.inside ? [s.aim.x, s.aim.y - HUD_H] : [null, null];
      useTool(tool.id, aim[0], aim[1]);
    }
    if (key === 'e') useTool('lockpick');
    if (key === 'p' || key === 'escape') s.phase = 'pause';
    if (key === 'r') startNight(s.world.spec.n, s.mode);
  } else if (s.phase === 'pause' && (key === 'p' || key === 'escape')) s.phase = 'play';
  else if (s.phase === 'menu' && (key === 'enter' || key === ' ')) startMode('story');
  else if ((s.phase === 'caught' || s.phase === 'victory') && key === 'enter')
    startNight(s.world.spec.n, s.mode);
  else if (key === 'escape' && ['nights', 'codex', 'help'].includes(s.phase)) s.phase = 'menu';
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

// --- staged screenshots (?shot=cover|nights|codex|victory) -------------
function nearestOpen(world, tx, ty) {
  for (let r = 0; r < 9; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = tx + dx, y = ty + dy;
        if (x < 1 || y < 1 || x >= 39 || y >= 18) continue;
        const tile = world.grid[y][x];
        if (tile !== T.WALL && tile !== T.SHELF && tile !== T.TABLE && tile !== T.GATE)
          return { x: x * TILE + 16, y: y * TILE + 16, tx: x, ty: y };
      }
  return { x: tx * TILE + 16, y: ty * TILE + 16, tx, ty };
}

function stageShot(name) {
  s.frozen = true;
  if (name === 'cover') {
    // Night 33, Furnace Court: all 12 guard types, 14 guards, warm light.
    startNight(33, 'story');
    s.phase = 'play'; s.time = 74; s.spottedThisNight = 1; s.tutorialT = 0;
    for (let n = 1; n < 33; n++) { s.lettersByNight[n] = 12; s.stars[n] = 3; }
    s.unlocked = 36;
    // librarian crouched in a fern bed, mid-wing, bundle still ahead
    const spot = nearestOpen(s.world, 14, 11);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) {
      const gx = spot.tx + dx, gy = spot.ty + dy;
      if (s.world.grid[gy]?.[gx] !== T.WALL && s.world.grid[gy]?.[gx] !== T.SHELF)
        s.world.grid[gy][gx] = T.PLANT;
    }
    s.player.x = spot.x; s.player.y = spot.y;
    s.player.angle = -0.5; s.player.sneaking = true;
    s.hiddenNow = true;
    s.lettersGot = 7;
    s.world.letters.slice(0, 7).forEach(l => { l.taken = true; });
    // arrange the patrol so cones, cover, bundle and exit read at once
    const posts = [
      [7, 4, 0.6, 0], [16, 4, 2.4, 46], [24, 4, 1.1, 0], [32, 6, 2.9, 68],
      [6, 9, -0.3, 0], [21, 9, 3.3, 0], [28, 11, -2.3, 38], [35, 12, 3.5, 0],
      [9, 15, -0.9, 0], [22, 15, 0.3, 0], [17, 7, 1.8, 0], [30, 15, -2.7, 0],
      [12, 6, 0.9, 0], [26, 8, -1.6, 52],
    ];
    s.world.guards.forEach((guard, i) => {
      const [tx, ty, angle, alert] = posts[i % posts.length];
      const at = nearestOpen(s.world, tx, ty);
      guard.x = at.x; guard.y = at.y; guard.angle = angle; guard.baseAngle = angle;
      guard.alert = alert;
      guard.state = alert > 35 ? 'suspicious' : 'patrol';
      guard.lastSeen = { x: s.player.x, y: s.player.y };
      guard.pauseT = 99; guard.stateT = i * 1.37;
    });
    s.alertMax = 68;
    s.tools = { pebble: 3, smoke: 2, disguise: 1, snuffer: 2, lockpick: 2, mirror: 2, decoy: 1, moonstep: 2 };
    s.aim = { x: 0, y: 0, inside: false };
    say('Suspicion! Break the stare — the ferns hide you.', 99);
  } else if (name === 'nights') {
    for (let n = 1; n <= 36; n++) {
      s.lettersByNight[n] = n <= 27 ? 12 : n <= 32 ? 9 : 0;
      s.stars[n] = n <= 21 ? 3 : n <= 27 ? 2 : n <= 32 ? 1 : 0;
    }
    s.unlocked = 36; s.lettersGot = 0;
    s.phase = 'nights';
  } else if (name === 'codex') {
    for (let n = 1; n <= 24; n++) { s.lettersByNight[n] = 12; s.stars[n] = 3; }
    s.unlocked = 36; s.lettersGot = 0;
    s.phase = 'codex';
  } else if (name === 'victory') {
    startNight(36, 'story');
    for (let n = 1; n <= 36; n++) { s.lettersByNight[n] = 12; s.stars[n] = 3; }
    s.unlocked = 36;
    s.lettersGot = 12; s.hasBundle = true; s.time = 131; s.tutorialT = 0;
    s.world.bundle.taken = true;
    s.world.letters.forEach(l => { l.taken = true; });
    s.result = {
      grade: 'S', stars: 3, letters: 12, spotted: 0, time: 131, score: 2480,
      authors: s.world.letters.slice(0, 6).map(l => LETTER_AUTHORS[l.index]),
    };
    s.phase = 'victory';
  }
}
if (shot) stageShot(shot);

// --- draw ---------------------------------------------------------------
function draw(t) {
  ctx.fillStyle = '#0a0d1e'; ctx.fillRect(0, 0, 1280, 720);
  if (s.phase === 'nights') { drawNights(ctx, s); return; }
  if (s.phase === 'codex') { drawCodex(ctx, s); return; }
  drawWorld(ctx, s, t);
  drawHUD(ctx, s);
  drawToolBar(ctx, s);
  if (s.phase === 'play' || s.phase === 'pause') {
    if (s.messageT > 0 && s.message) {
      ctx.font = '700 16px Georgia, serif';
      const w = ctx.measureText(s.message).width + 36;
      ctx.fillStyle = 'rgba(10,12,28,0.88)';
      ctx.beginPath(); ctx.roundRect(640 - w / 2, 78, w, 34, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(201,162,75,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#f2e4bc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.message, 640, 96);
    }
    if (s.tutorialT > 0 && s.phase === 'play') {
      ctx.fillStyle = 'rgba(10,12,28,0.85)';
      ctx.beginPath(); ctx.roundRect(316, 612, 648, 52, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(140,200,255,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#cfe0ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 15px Georgia, serif';
      ctx.fillText('WASD move · C sneak in ferns & shadow · Shift sprint is LOUD · click = pebble', 640, 630);
      ctx.fillText('Yellow cone = calm · orange = suspicion · red = run. Shelves break the stare.', 640, 652);
    }
  }
  if (s.phase === 'menu') drawMenu(ctx, s, t);
  else if (s.phase === 'help') drawHelp(ctx);
  else if (s.phase === 'pause') drawPause(ctx, s);
  else if (s.phase === 'caught') drawCaught(ctx, s);
  else if (s.phase === 'victory') drawVictory(ctx, s, t);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!s.frozen) update(dt);
  draw(s.frozen ? 12.34 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest hooks (also handy for curious librarians in the console).
window.__game = { state: s, startNight, startMode, useTool, finishNight };
