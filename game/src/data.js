// The Night Librarian — catalogue data: 36 nights, 432 burned letters,
// 12 guard types, 8 tools, 8 endings, 4 modes. Every number in the title
// is counted from these tables by the logic test and shown in the HUD.
//
// Story: the Censor-General burned 432 love letters, confessions and
// last words in the Grand Library's furnace court. You are the night
// librarian who catalogued them. Across 36 nights you steal them back,
// one sealed bundle a night, before the ash carts roll at dawn. Get
// caught and the letters burn twice — and so does your name.

export const TITLE = 'The Night Librarian';
export const TAGLINE =
  'Steal back 432 burned letters across 36 nights — 12 guard types, 8 tools, 8 endings';
export const LETTERS_PER_NIGHT = 12;
export const NIGHT_COUNT = 36;
export const TOTAL_LETTERS = LETTERS_PER_NIGHT * NIGHT_COUNT; // 432
export const STARS_PER_NIGHT = 3;
export const TOTAL_STARS = STARS_PER_NIGHT * NIGHT_COUNT; // 108

// Six wings of the Grand Library, six nights each. Palettes drive the
// floor, rug, shelf wood and lamp light of every generated level.
export const DISTRICTS = [
  { name: 'Ashen Reading Room', short: 'Reading Room', floor: '#2b3049', plank: '#232840',
    rug: '#5b2a3c', rugEdge: '#c9a24b', shelf: '#4a3220', shelfTop: '#5d4028',
    wall: '#1c2036', wallTop: '#2e3557', accent: '#e8b34b', lamp: '#ffd98a' },
  { name: 'Cartographers Gallery', short: 'Map Gallery', floor: '#22383a', plank: '#1b2e30',
    rug: '#274b5c', rugEdge: '#7fd4c1', shelf: '#3c2f1e', shelfTop: '#4e3d27',
    wall: '#16262a', wallTop: '#274046', accent: '#7fd4c1', lamp: '#ffe9b0' },
  { name: 'Botanical Annex', short: 'Botanical', floor: '#26382c', plank: '#1f2f24',
    rug: '#3d5a34', rugEdge: '#d8c26a', shelf: '#40301d', shelfTop: '#524026',
    wall: '#18261d', wallTop: '#2c4433', accent: '#9fe08a', lamp: '#fff0b3' },
  { name: 'Clockwork Stacks', short: 'Clock Stacks', floor: '#37303e', plank: '#2c2733',
    rug: '#4c3a5e', rugEdge: '#e0a458', shelf: '#463322', shelfTop: '#59422c',
    wall: '#241f2c', wallTop: '#3d3450', accent: '#e0a458', lamp: '#ffd9a0' },
  { name: 'Drowned Archive', short: 'Drowned', floor: '#1f3350', plank: '#192a42',
    rug: '#274a6e', rugEdge: '#8fc7e8', shelf: '#2e2a20', shelfTop: '#3d382a',
    wall: '#142238', wallTop: '#24395c', accent: '#8fc7e8', lamp: '#ffe4ae' },
  { name: 'Furnace Court', short: 'Furnace Court', floor: '#3d2a2c', plank: '#332224',
    rug: '#6e2f26', rugEdge: '#f0b35e', shelf: '#33241a', shelfTop: '#443022',
    wall: '#281a1c', wallTop: '#4a2e30', accent: '#ff9a52', lamp: '#ffc98a' },
];

const NIGHT_NAMES = [
  'First Ashes', 'The Quiet Shelf', 'Dust and Ink', 'A Borrowed Key',
  'The Reading Lamp', 'Six Sealed Names',
  'Maps of Nowhere', 'The Brass Meridian', 'Coastlines at Night',
  'A Compass Spins', 'The Cartographer Sleeps', 'Every Road Home',
  'Glasshouse Moon', 'The Fern Corridor', 'Pollen and Patience',
  'Roots Under Stone', 'The Night Bloom', 'A Garden of Paper',
  'The Eleventh Hour', 'Gears in the Dark', 'A Clockwork Confession',
  'Pendulum Weather', 'The Mainspring Vault', 'Midnight, Twice',
  'Water in the Stacks', 'The Sunken Catalogue', 'Ink Runs Downhill',
  'A Tide of Letters', 'The Drowned Index', 'What the River Kept',
  'Embers for Breakfast', 'The Ash Cart Road', 'A Furnace Confession',
  'The Censor-General', 'The 432nd Letter', 'Dawn, Unburned',
];

// Night n (1..36): wing, name, guard roster size and the letter bundle.
// The roster grows and the later guard types unlock as the nights pass.
export const NIGHTS = NIGHT_NAMES.map((name, i) => {
  const n = i + 1;
  return {
    n,
    name,
    district: Math.floor(i / 6),
    letters: LETTERS_PER_NIGHT,
    guards: 3 + Math.floor(i / 3),          // 3 on night 1 … 14 on night 36
    lamps: 3 + (i % 4),
    gates: n >= 7 ? 1 + (n % 3) : 0,        // locked grilles from night 7
    chests: 1 + (n % 2),
    par: 55 + n * 4,                        // par seconds for the S grade
    seed: 7919 * n + 104729,
  };
});

// The twelve things that can catch you. Behaviour differs for real:
// vision range/angle, hearing, speed, and one special rule each, all
// implemented in guards.js and main.js.
export const GUARD_TYPES = [
  { id: 'patrol',   name: 'Patrol',        glyph: 'P', color: '#c8503c', coat: '#7e2f24',
    speed: 62, vision: 168, fov: 1.15, hearing: 92,  rule: 'Walks a fixed round. Learn it, slip behind it.' },
  { id: 'sentry',   name: 'Sentry',        glyph: 'S', color: '#d98a3c', coat: '#8a5424',
    speed: 0,  vision: 196, fov: 0.95, hearing: 70,  rule: 'Never moves. Sweeps its gaze like a lighthouse.' },
  { id: 'lantern',  name: 'Lantern Keeper', glyph: 'L', color: '#e8b34b', coat: '#8a6a24',
    speed: 52, vision: 150, fov: 1.5,  hearing: 80,  rule: 'Its lantern burns away shadow — hiding near it fails.' },
  { id: 'hound',    name: 'Ash Hound',     glyph: 'H', color: '#a8763e', coat: '#6e4c26',
    speed: 96, vision: 104, fov: 1.3,  hearing: 150, rule: 'Smells you through shelves. Sneak, or feed it distance.' },
  { id: 'camera',   name: 'Glass Eye',     glyph: '◉', color: '#7fd4c1', coat: '#2c5a50',
    speed: 0,  vision: 214, fov: 0.62, hearing: 0,   rule: 'A wall camera. Slow sweep, instant alarm at full stare.' },
  { id: 'drone',    name: 'Moth Drone',    glyph: 'M', color: '#9fb7e8', coat: '#44588a',
    speed: 74, vision: 132, fov: 1.05, hearing: 40,  rule: 'Flies over shelves. Cover does not break its stare.' },
  { id: 'listener', name: 'Listener',      glyph: '♪', color: '#b48ae0', coat: '#5e448a',
    speed: 58, vision: 92,  fov: 1.0,  hearing: 230, rule: 'Nearly blind, hears a sprint across the wing.' },
  { id: 'captain',  name: 'Captain',       glyph: '★', color: '#e84b6a', coat: '#8a2438',
    speed: 68, vision: 188, fov: 1.25, hearing: 120, rule: 'Shouts: every guard nearby learns where you are.' },
  { id: 'twin',     name: 'Twin Wardens',  glyph: 'T', color: '#4bc8a8', coat: '#22685a',
    speed: 60, vision: 156, fov: 1.1,  hearing: 96,  rule: 'Two wardens, one mind: alert one and both come.' },
  { id: 'sleepy',   name: 'Sleepy Porter', glyph: 'Z', color: '#8a94b8', coat: '#4c5478',
    speed: 46, vision: 142, fov: 1.0,  hearing: 64,  rule: 'Nods off for four seconds in every eleven. Time it.' },
  { id: 'inspector', name: 'Inspector',    glyph: 'I', color: '#e8e3d5', coat: '#6e6a5c',
    speed: 64, vision: 172, fov: 1.05, hearing: 88,  rule: 'Sees through disguises at arm\u2019s length.' },
  { id: 'wraith',   name: 'Catalogue Wraith', glyph: 'W', color: '#cfe8ff', coat: '#5c7a9e',
    speed: 50, vision: 178, fov: 1.35, hearing: 110, rule: 'Drifts through shelves. No cover, only distance.' },
];

// Which guard types may appear on night n: a new type every three
// nights, so night 36 fields all twelve.
export function guardPoolForNight(n) {
  const unlocked = Math.min(GUARD_TYPES.length, 2 + Math.ceil(n / 3));
  return GUARD_TYPES.slice(0, unlocked);
}

// Eight tools, keys 1–8. Charges refill a little each night and from
// chests; every effect is real (see useTool in main.js).
export const TOOLS = [
  { id: 'pebble',   key: '1', name: 'Pebble',       glyph: '●', charges: 5,
    rule: 'Click to throw: guards investigate the clatter.' },
  { id: 'smoke',    key: '2', name: 'Smoke Bomb',   glyph: '☁', charges: 2,
    rule: 'A cloud that breaks every stare for five seconds.' },
  { id: 'disguise', key: '3', name: 'Porter Coat',  glyph: '♟', charges: 2,
    rule: 'Walk as staff for eight seconds. Inspectors still know.' },
  { id: 'snuffer',  key: '4', name: 'Lamp Snuffer', glyph: '✦', charges: 3,
    rule: 'Pinch out the nearest lamp. Darkness is cover.' },
  { id: 'lockpick', key: '5', name: 'Lockpick',     glyph: '⚿', charges: 3,
    rule: 'Open a locked grille or chest without a key.' },
  { id: 'mirror',   key: '6', name: 'Mirror Shard', glyph: '◇', charges: 2,
    rule: 'Flash every guard facing you: blinded for three seconds.' },
  { id: 'decoy',    key: '7', name: 'Decoy Letter', glyph: '✉', charges: 2,
    rule: 'Drop a perfumed fake. Guards gather to read it.' },
  { id: 'moonstep', key: '8', name: 'Moonstep',     glyph: '☾', charges: 2,
    rule: 'Step through shadow twelve paces toward your aim.' },
];

// Eight endings, decided by letters saved, times spotted and nights
// cleared. The codex lists them all; the dawn screen names yours.
export const ENDINGS = [
  { id: 'ash',       name: 'Ash and Silence',   need: 'Save fewer than 120 letters',
    text: 'The carts roll at dawn. What you saved fits in one coat pocket.' },
  { id: 'pocket',    name: 'A Pocketful',       need: 'Save 120 letters',
    text: 'A hundred strangers get their words back. The rest is smoke.' },
  { id: 'satchel',   name: 'The Satchel',       need: 'Save 240 letters',
    text: 'Half the fire undone. The Censor-General starts locking doors.' },
  { id: 'archive',   name: 'The Secret Archive', need: 'Save 360 letters',
    text: 'Under the floorboards, a second library grows by lamplight.' },
  { id: 'whole',     name: 'Every Last Letter', need: 'Save all 432 letters',
    text: 'Four hundred thirty-two. Not one word left in the furnace.' },
  { id: 'ghost',     name: 'The Ghost Librarian', need: 'Finish 36 nights never fully spotted',
    text: 'They swear the shelves rearrange themselves. Nobody saw a thing.' },
  { id: 'legend',    name: 'The Name They Whisper', need: 'Save 400+ and be spotted at most 3 times',
    text: 'Porters leave the side door unlatched now. On purpose.' },
  { id: 'dawn',      name: 'Dawn, Unburned',    need: 'All 432 letters, 108 stars',
    text: 'At dawn the whole city reads. The furnace goes cold, for good.' },
];

export function endingFor(stats) {
  const { letters, spotted, nights, stars } = stats;
  if (letters >= TOTAL_LETTERS && stars >= TOTAL_STARS) return ENDINGS[7];
  if (letters >= 400 && spotted <= 3 && nights >= NIGHT_COUNT) return ENDINGS[6];
  if (nights >= NIGHT_COUNT && spotted === 0) return ENDINGS[5];
  if (letters >= TOTAL_LETTERS) return ENDINGS[4];
  if (letters >= 360) return ENDINGS[3];
  if (letters >= 240) return ENDINGS[2];
  if (letters >= 120) return ENDINGS[1];
  return ENDINGS[0];
}

export const MODES = [
  { id: 'story',   name: '36 Nights',      rule: 'The campaign: six wings, 432 letters, dawn at the end.' },
  { id: 'daily',   name: 'Daily Ashes',    rule: 'One seeded wing a day. Same fire for everyone.' },
  { id: 'ghost',   name: 'Ghost',          rule: 'One full stare ends the night. Never be seen.' },
  { id: 'endless', name: 'Endless Patrol', rule: 'Nights without end, guards without mercy. How deep?' },
];

// The 432 letter-writers, generated from name parts so every rescued
// letter in the HUD and the dawn roll has a real, countable author.
const FIRST = ['Ana', 'Bram', 'Celia', 'Dario', 'Elif', 'Felix', 'Greta', 'Hugo',
  'Ines', 'Jonas', 'Kira', 'Ludo', 'Mira', 'Nils', 'Odette', 'Pavel', 'Ruth',
  'Silas', 'Tessa', 'Umar', 'Vera', 'Wren', 'Yusuf', 'Zola'];
const LAST = ['Ashworth', 'Bell', 'Cinder', 'Dove', 'Ember', 'Fenn', 'Gale',
  'Hollow', 'Inkwell', 'Juniper', 'Kestrel', 'Lantern', 'Marsh', 'Nightingale',
  'Ochre', 'Pyre', 'Quill', 'Rowan'];
export const LETTER_AUTHORS = [];
for (let i = 0; i < TOTAL_LETTERS; i++) {
  LETTER_AUTHORS.push(`${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}`);
}
