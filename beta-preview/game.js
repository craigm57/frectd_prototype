// =============================================================
//  STEP 1: draw the map
//  STEP 2: casualties walk along the path to the ED
//  STEP 3: one tent treats casualties who come within range
//  STEP 4: tap empty grass to build tents with care points
//  STEP 5: casualty types, waves, ED capacity, win or lose
//  STEP 6: a menu of towers, and a green/red placement preview
//  STEP 7: phone-friendly: tap once to preview, tap again to build
//  Later: RRV and marquee towers; sprain and stretcher casualties; leaking
//  PART A: several maps to choose from, and a side panel for the menu
//  STEP 8: targeting modes: tap a placed tower to choose who it treats first
//
//  STEP 9: maps can have different sizes, plus a bigger 20 x 11 map
//  STEP 10: each game has its own list of waves, which can be changed during play
//  STEP 11: map-wide factors: penalties and bonuses for speed and healing power
//  STEP 12: building has its own function, and each tower has its own numbers
//  STEP 13: a function to remove a tower
//  STEP 14: a function to upgrade a tower
//  STEP 15: Upgrade and Sell buttons in the side panel
//  STEP 16: clearer ground: boulders mark the narrow squares, and sand can be rough too
//  STEP 17: an on/off switch for selling and upgrading
//  STEP 18: hard modes, chosen on the start screen: Remote Medic and Working Hours Directive
//  STEP 19: a pause button, an intro, a "How to play" card and three tutorials.
//           Their words are in words.js, which index.html loads before this file.
//  STEP 22: Level 1 replaces the Basic Tutorial. The player chooses where most of the
//           tents go, and the level ends with stars and an "Unlocked!" card.
//
//  Most maps are 16 tiles wide and 9 tiles tall. Each tile is 64 pixels,
//  so those maps are 1024 x 576 pixels. The side panel adds 208 pixels on the right.
//  A bigger map keeps 64-pixel tiles and simply makes the whole picture bigger.
//  Phaser then shrinks the picture to fit the screen, so speeds and ranges
//  mean the same number of tiles on every map.
// =============================================================

// STEP 17: the switch for selling and upgrading towers. It is off in the normal game.
// The test copy (test/index.html) sets window.TEST_COPY, which turns it on there.
// To turn it on everywhere, change this line to: const SELLING_AND_UPGRADES_ON = true;
const SELLING_AND_UPGRADES_ON = window.TEST_COPY === true;

// STEP 19: shown on the start screen and the pause card, so feedback can be matched to a version
const VERSION = 'v0.3 test 8';

const TILE = 64;           // size of one tile, in pixels
const PANEL_WIDTH = 208;   // the side panel to the right of a 9-row map (it grows on taller maps)
const MENU_WIDTH = 1232;   // the "Choose a map" screen is the size of a 16 x 9 map plus the panel
const MENU_HEIGHT = 576;

// -------------------------------------------------------------
//  Map letters. Each letter is one tile:
//   .  open grass      (all towers can go here)
//   P  path            (casualties walk along this)
//   R  rough earth     (only the cycle responder and RRV can build here)
//   r  rough sand      (the same rule as R, but sand-coloured)
//   N  narrow earth    (boulders in the way: only the cycle responder fits)
//   n  narrow sand     (the same rule as N, but sand-coloured)
//   H  hospital        (the hospital picture covers these squares)
//   B  blocked         (trees, stalls, buildings: no towers)
//   W  deep water      (no towers)            - used in Part B
//   S  swim lane       (a path in the water)  - used in Part B
// -------------------------------------------------------------

// Which picture goes under each letter.
// N and n are not here: narrowPicture() chooses theirs from the squares around them.
const TILE_IMAGES = {
  '.': 'grass', 'P': 'path', 'R': 'rough_earth', 'r': 'rough_sand',
  'H': 'grass', 'B': 'grass', 'W': 'grass', 'S': 'path',
};
// Words for the "can't build here" message
const GROUND_NAMES = {
  '.': 'grass', 'P': 'the path', 'R': 'rough ground', 'r': 'rough ground',
  'N': 'narrow ground', 'n': 'narrow ground', 'H': 'the hospital',
  'B': 'trees or buildings', 'W': 'water', 'S': 'the swim lane',
};

// STEP 16: every narrow picture has a boulder in each corner. The letters in its
// name are the sides that are also closed off by rocks: North, East, South, West.
// For example 'NS' has rocks along the top and the bottom.
const NARROW_SHAPES = [
  'corners', 'N', 'E', 'S', 'W', 'NS', 'EW', 'NE', 'ES', 'SW', 'NW', 'NES', 'ESW', 'NSW', 'NEW',
];

// Choose the picture for the narrow square at this column and row.
// A side is open if it touches the path, the swim lane or another narrow square.
function narrowPicture(grid, col, row) {
  const isOpen = (c, r) => grid[r] !== undefined && grid[r][c] !== undefined && 'PSNn'.includes(grid[r][c]);
  let closed = '';
  if (!isOpen(col, row - 1)) closed += 'N';
  if (!isOpen(col + 1, row)) closed += 'E';
  if (!isOpen(col, row + 1)) closed += 'S';
  if (!isOpen(col - 1, row)) closed += 'W';
  // Nothing closed, or everything closed (a square on its own): just the corner boulders
  if (closed === '' || closed === 'NESW') closed = 'corners';
  const colour = grid[row][col] === 'n' ? 'sand' : 'earth';
  return 'narrow_' + colour + '_' + closed;
}

// STEP 5: the kinds of casualty (the picture has the same name as the type).
//   speed:        pixels per second
//   healthNeeded: how much treatment they need
//   reward:       care points earned for treating them
//   leak:         how fast they get worse when nobody is treating them
//                 (treatment needed goes back up by this much each second,
//                  but never above where they started)
const CASUALTY_TYPES = {
  minor_cut:       { speed: 110, healthNeeded: 60,  reward: 3,  leak: 0 },
  sprain_or_faint: { speed: 65,  healthNeeded: 100, reward: 4,  leak: 0 },
  walking_wounded: { speed: 80,  healthNeeded: 150, reward: 6,  leak: 0 },
  stretcher_case:  { speed: 55,  healthNeeded: 300, reward: 12, leak: 4 },
  cardiac_arrest:  { speed: 45,  healthNeeded: 900, reward: 30, leak: 15 },
};
const SECONDS_BEFORE_LEAK = 1;   // they start getting worse after this long without treatment

// many('minor_cut', 3) is a shortcut for 'minor_cut', 'minor_cut', 'minor_cut'
function many(type, count) {
  return Array(count).fill(type);
}

// STEP 5: the waves. Each wave has:
//   gap:  seconds between one casualty and the next
//   list: who comes, in order
//   countdown: (optional) seconds to wait before the wave starts.
//              Leave it out to use SECONDS_BEFORE_WAVE.
//   factors:   (optional) penalties or bonuses for this wave only (see START_FACTORS)
const STANDARD_WAVES = [
  { gap: 2.0, list: [...many('minor_cut', 8)] },
  { gap: 1.6, list: [...many('minor_cut', 4), ...many('sprain_or_faint', 2), ...many('walking_wounded', 6)] },
  { gap: 1.3, list: [...many('walking_wounded', 10), ...many('sprain_or_faint', 3), 'stretcher_case',
                     ...many('minor_cut', 8)] },
  { gap: 1.0, list: [...many('minor_cut', 10), ...many('walking_wounded', 5), 'stretcher_case',
                     ...many('sprain_or_faint', 2), ...many('walking_wounded', 5), 'stretcher_case'] },
  { gap: 1.0, list: [...many('walking_wounded', 10), 'stretcher_case', 'cardiac_arrest', 'stretcher_case',
                     ...many('minor_cut', 12), ...many('walking_wounded', 12)] },
];
const SECONDS_BEFORE_WAVE = 5;   // breathing space before each wave

// STEP 11: map-wide factors. The game multiplies by these numbers, so
// 1 = normal, 0.8 = 20% less (a penalty), 1.2 = 20% more (a bonus).
// They affect every tower, or every casualty, on the map. Always use numbers above 0.
const START_FACTORS = {
  treatmentSpeed: 1,   // how quickly towers treat, one treatment after another
  healingPower: 1,     // how much each treatment heals
  walkingSpeed: 1,     // how fast casualties move
};

// PART B: casualties who come in from the water.
// On the triathlon, route 0 is the land entrance and route 1 is the water entrance.
// swim('minor_cut', 3) means three minor cuts who come in by the water route.
const WATER = 1;
function swim(type, count) {
  return Array(count).fill({ type, route: WATER });
}
// mix(a, b) takes turns: one from a, one from b, and so on, so both entrances stay busy
function mix(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < a.length) out.push(a[i]);
    if (i < b.length) out.push(b[i]);
  }
  return out;
}

// The same waves, but with a longer gap between casualties (for shorter routes)
function slower(waves, extraSeconds) {
  return waves.map(wave => ({ gap: wave.gap + extraSeconds, list: wave.list }));
}

// STEP 10: make a separate copy of a wave.
// Writing "const b = a" does not copy a wave: a and b would be two names for the
// same wave, so changing one would change the other. Here we build a new wave,
// with a new list, and a new copy of each { type, route } entry in the list.
// (Plain names such as 'minor_cut' are text, which can be shared safely.)
function copyWave(wave) {
  const copy = {
    ...wave,
    list: wave.list.map(entry => (typeof entry === 'string' ? entry : { ...entry })),
  };
  if (wave.factors) copy.factors = { ...wave.factors };   // STEP 11
  return copy;
}

// Six waves for maps with two entrances. The triathlon and the bigger map share them.
// many() sends people in by route 0 and swim() by route 1. On the triathlon route 1 is
// the water; on the bigger map it is the top entrance.
const TWO_ENTRANCE_WAVES = [
  // 1: land, minor cuts
  { gap: 1.8, list: [...many('minor_cut', 10)] },
  // 2: water, minor cuts and sprains
  { gap: 1.5, list: [...swim('minor_cut', 8), ...swim('sprain_or_faint', 6)] },
  // 3: land walking wounded, and water minor cuts, taking turns
  { gap: 1.3, list: mix(many('walking_wounded', 12), swim('minor_cut', 10)) },
  // 4: land, stretcher cases and walking wounded
  { gap: 1.3, list: [...many('walking_wounded', 6), 'stretcher_case', ...many('walking_wounded', 6),
                     'stretcher_case'] },
  // 5: water, a larger group coming in faster
  { gap: 0.7, list: [...swim('minor_cut', 10), ...swim('sprain_or_faint', 6), ...swim('minor_cut', 10)] },
  // 6: land cardiac arrest and stretcher cases, water minor cuts and sprains
  { gap: 1.3, list: mix(['stretcher_case', 'cardiac_arrest', ...many('walking_wounded', 4), 'stretcher_case'],
                        [...swim('minor_cut', 8), ...swim('sprain_or_faint', 4)]) },
];

// -------------------------------------------------------------
//  PART A: the maps. Each map has:
//   name:     shown on the start screen
//   grid:     the letters, one string per row (any size: the game counts the rows and columns)
//   routes:   the path(s) casualties walk, as lists of [column, row] corners.
//             The first corner is just off the left edge.
//   entrances: names for the routes, if there is more than one
//   hospital: which picture, and the column and row of its top-left corner
//   blocks:   big blocked things drawn as coloured boxes: [column, row, width, height, kind]
//             Any other B square gets a tree.
//   waves:    the waves for this map
//   messageCol: (optional) the column to centre messages on, to keep them off an entrance
// -------------------------------------------------------------
const MAPS = {
  park: {
    name: 'Park',
    grid: [
      '................',
      '...PPPPP........',
      '...PRRRP........',
      '...PRRRP.....HHH',
      'PPPP...P..PPPHHH',
      '.......P..P.....',
      '.......P..P.....',
      '.......PPPP.....',
      '.......NNNN.....',
    ],
    routes: [[[-1, 4], [3, 4], [3, 1], [7, 1], [7, 7], [10, 7], [10, 4], [13, 4]]],
    hospital: { image: 'hospital_long', col: 13, row: 3 },
    blocks: [],
    waves: STANDARD_WAVES,
  },

  festival: {
    name: 'Festival',
    grid: [
      'BB.............B',
      'PPPPPPPPPPPP.BBB',
      'B....BB....P.BBB',
      '...........P.BBB',
      'RRPPPPPPPPPP....',
      'RRP..NNNN...BB..',
      'RRP..NNNN.....HH',
      'RRPPPPPPPPPPPPHH',
      'RR..BB........HH',
    ],
    routes: [[[-1, 1], [11, 1], [11, 4], [2, 4], [2, 7], [14, 7]]],
    hospital: { image: 'hospital_tall', col: 14, row: 6 },
    blocks: [
      [13, 1, 3, 3, 'stage'],    // main stage
      [5, 2, 2, 1, 'stall'],     // food stall
      [12, 5, 2, 1, 'stall'],    // food stall
    ],
    waves: STANDARD_WAVES,
  },

  fun_run: {
    name: 'Fun run',
    grid: [
      'B...B......BBB..',
      'PPPPPPPPP..BBB..',
      '.NNNNNBBPRR.....',
      '......BBPRR...BB',
      '..BBB...PRR...BB',
      '..BBB...PBBB....',
      '........PBBB..HH',
      'BB......PPPPPPHH',
      'BB............HH',
    ],
    routes: [[[-1, 1], [8, 1], [8, 7], [14, 7]]],
    hospital: { image: 'hospital_tall', col: 14, row: 6 },
    blocks: [
      [11, 0, 3, 2, 'building'],
      [6, 2, 2, 2, 'building'],   // the building by the first corner
      [2, 4, 3, 2, 'building'],   // town centre
      [9, 5, 3, 2, 'building'],
    ],
    // The route is short, so casualties come 0.3 s further apart to keep it fair
    waves: slower(STANDARD_WAVES, 0.3),
  },

  // PART B: two entrances. Swimmers come ashore, then both routes join before the hospital.
  triathlon: {
    name: 'Triathlon',
    grid: [
      'WWWWWWBB....BBBB',
      'SSSSSPPPP.BBBBBB',
      'nnnnnn..P.BB....',
      'rrrrrr..P.....HH',
      '....B...PPPPPPHH',
      '........PRRR..HH',
      'PPPPPPPPPRRR....',
      '...RRRR.......BB',
      'BBB...........BB',
    ],
    routes: [
      [[-1, 6], [8, 6], [8, 4], [14, 4]],   // route 0: land entrance
      [[-1, 1], [8, 1], [8, 4], [14, 4]],   // route 1: water entrance (WATER)
    ],
    entrances: ['LAND', 'WATER'],
    hospital: { image: 'hospital_tall', col: 14, row: 3 },
    blocks: [
      [10, 1, 2, 2, 'stall'],
    ],
    waves: TWO_ENTRANCE_WAVES,
  },

  // STEP 9: a bigger map, 20 x 11, with two entrances (the left and the top).
  two_gates: {
    name: 'Two gates (bigger)',
    grid: [
      'BB........P....BBBBB',
      'PPPPPPP.B.P....BBBBB',
      'BB....P...P....BBBBB',
      'BB.NN.P...PPPPPPP...',
      '...NN.P.BB......P.BB',
      'RRPPPPP.BB.NNN..P.BB',
      'RRP...B...PPPPPPP...',
      'RRP.......P.........',
      'R.P..BB...P.rr....HH',
      'RRPPPPPPPPPPPPPPPPHH',
      'RR....nnn...rr....HH',
    ],
    routes: [
      [[-1, 1], [6, 1], [6, 5], [2, 5], [2, 9], [18, 9]],               // route 0: from the left
      [[10, -1], [10, 3], [16, 3], [16, 6], [10, 6], [10, 9], [18, 9]], // route 1: from the top
    ],
    entrances: ['LEFT', 'TOP'],
    messageCol: 5,   // keep messages away from the top entrance
    hospital: { image: 'hospital_tall', col: 18, row: 8 },
    blocks: [
      [15, 0, 5, 3, 'stage'],
      [0, 2, 2, 2, 'stall'],
      [5, 8, 2, 1, 'stall'],
      [8, 4, 2, 2, 'building'],
      [18, 4, 2, 2, 'building'],
    ],
    waves: TWO_ENTRANCE_WAVES,
  },
};

// -------------------------------------------------------------
//  STEP 18: the modes. Any mode can be played on any map. Each mode has:
//   name:    shown on the start screen
//   summary: one line about it, also on the start screen
//   intro:   (optional) a card shown before the game: a picture, a title and some words
//   wonWords, lostWords: (optional) an extra line when the game ends
//  and the rules that make it different from the normal game (leave out any it doesn't use):
//   placeBetweenWavesOnly: true = no building during a wave, and each wave
//                          waits until the player taps "Start wave"
//   breaks:                { work, rest } = every tower works for this many seconds,
//                          then stops for this many. The clock starts when it is built.
//   noSelling:             true = towers can't be sold, even if selling is switched on
// -------------------------------------------------------------
const TEA_BREAKS = { work: 20, rest: 5 };   // change these two numbers to adjust the difficulty

const MODES = {
  normal: {
    name: 'Normal',
    summary: 'Deploy units whenever you like.',
  },

  remote_medic: {
    name: 'Remote Medic',
    summary: 'No deploying units during a wave, so plan ahead.',
    placeBetweenWavesOnly: true,
    intro: {
      picture: 'cycle_responder',
      title: 'Remote Medic',
      words: 'You are a long way from anywhere, and nobody is coming to help. ' +
             'What you bring is what you have got.\n\n' +
             '•  Deploy units only between waves.\n' +
             '•  Plan for as long as you like, then tap Start wave.\n' +
             '•  During a wave you can still tap a unit to alter its treatment priority.',
    },
    wonWords: 'Remote Medic: you brought just enough.',
    lostWords: 'Remote Medic: next time, pack more plasters.',
  },

  working_hours: {
    name: 'Working Hours Directive',
    summary: 'Statutory breaks become compulsory. No exceptions!',
    breaks: TEA_BREAKS,
    noSelling: true,
    intro: {
      picture: 'inspector',
      title: 'Working Hours Directive',
      words: '“Good morning. Inspector Crumpet, Department of Tea Breaks. ' +
             'Somebody is having a cardiac arrest? How unfortunate. Rules are rules.”\n\n' +
             '•  Every unit works for ' + TEA_BREAKS.work + ' seconds, then stops for ' +
                TEA_BREAKS.rest + ' seconds, whatever is happening.\n' +
             '•  Its clock starts when you deploy it. The small dial shows the time left.\n' +
             '•  You can\'t shift the timing of a break. Time your deployments to make sure ' +
             'you don\'t have everyone stop at once.',
    },
    wonWords: '“All breaks taken. Oh, and the patients are fine too.”',
    lostWords: '“A disaster. But a punctual one. Biscuit?”',
  },
};

// What the inspector says when a tower stops for tea with a cardiac arrest in range
const INSPECTOR_REMARKS = [
  '“Cardiac arrest? Tea first.”',
  '“Put the defibrillator down. Break time.”',
  '“The patient can wait. The biscuits cannot.”',
  '“Rules are rules. Milk and sugar?”',
];
const SECONDS_BETWEEN_REMARKS = 12;   // so the inspector doesn't fill the screen

// Colours for the big blocked things
const BLOCK_COLOURS = {
  stage:    { fill: 0x5b4a8b, edge: 0x2c2350 },
  stall:    { fill: 0xe08c45, edge: 0x5a3415 },
  building: { fill: 0x5f7389, edge: 0x1f2933 },   // slate, so it can't be mistaken for rough earth
};

// STEP 6: the kinds of tower (the picture has the same name as the type).
//   name:          shown on the menu button
//   cost:          care points to build one
//   range:         how far it can reach, in pixels
//   healPerHit:    how much treatment it gives each time
//   secondsPerHit: how often it treats someone
//   canBuildOn:    which map letters it can go on (see the letter key above)
//   upgrades:      STEP 15: what each upgrade costs, and the tower's new numbers.
//                  The first one takes it to level 2, the second one to level 3.
//                  (These come from the "Upgrades and refunds" tab of the design sheet.)
//
// Treatment speed depends on how many staff a tower has:
//   slow   (0.8 s): cycle responder (one person on their own)
//   medium (0.5 s): simple tent and RRV car (a couple of staff)
//   fast  (0.25 s): ambulance (three staff) and marquee (large tent)
// Idea for later: treating a cardiac arrest doubles the wait before that tower's next shot.
const TOWER_TYPES = {
  tent_simple: {
    name: 'Tent', cost: 50, range: 150, healPerHit: 15, secondsPerHit: 0.5,    // medium
    canBuildOn: ['.'],
    upgrades: [
      { cost: 30, healPerHit: 20, range: 160 },
      { cost: 50, healPerHit: 25, range: 170 },
    ],
  },
  cycle_responder: {
    name: 'Cycle responder', cost: 25, range: 130, healPerHit: 15, secondsPerHit: 0.8,   // slow
    canBuildOn: ['.', 'R', 'r', 'N', 'n'],   // the only one that fits on narrow ground
    upgrades: [
      { cost: 15, healPerHit: 20, range: 140 },
      { cost: 25, healPerHit: 25, range: 150 },
    ],
  },
  // RRV: two staff in a small car, so no stronger than a tent. Its advantage is
  // only where it can go: rough ground as well as grass.
  rrv_car: {
    name: 'RRV', cost: 60, range: 150, healPerHit: 15, secondsPerHit: 0.5,   // medium
    canBuildOn: ['.', 'R', 'r'],
    upgrades: [
      { cost: 35, healPerHit: 20, range: 160 },
      { cost: 60, healPerHit: 25, range: 170 },
    ],
  },
  // Marquee: a large tent with more staff, so fast, but it can't reach far
  tent_marquee: {
    name: 'Marquee', cost: 110, range: 130, healPerHit: 15, secondsPerHit: 0.25,   // fast
    canBuildOn: ['.'],
    upgrades: [
      { cost: 65, healPerHit: 20, range: 140 },
      { cost: 110, healPerHit: 25, range: 150 },
    ],
  },
  ambulance: {
    name: 'Ambulance', cost: 150, range: 170, healPerHit: 18, secondsPerHit: 0.25,  // fast
    canBuildOn: ['.'],
    upgrades: [
      { cost: 90, healPerHit: 24, range: 170 },
      { cost: 150, healPerHit: 30, range: 170 },
    ],
  },
};

// -------------------------------------------------------------
//  STEP 19: the tutorials. They are maps like the ones above, with a few extras:
//   words:       which part of words.js holds this tutorial's messages
//   startPoints: care points at the start
//   towers:      which towers are in the side panel
//   startTower:  which one is picked at first
//   steps:       what happens, one step at a time
//   stars:       (levels only) the ED capacity that must be left for [two, three] stars
//   unlocks:     (levels only) what the "Unlocked!" card shows after a win:
//                { picture, ground }, where ground lists the pictures of the squares it opens up
//   tryAgain:    (levels only) where a new try begins, so that nobody repeats the instructions:
//                { step, wave, points, towers }
//
//  The bottom two rows of a tutorial are left empty, because the messages go there.
//  A level's messages only cover the bottom row.
//
//  Each step can have:
//   say:       the message to show (its name in words.js). Leave it out for no message.
//   label:     a few words beside the flashing square (their name in words.js)
//   startButton: true = show the "Start wave" button, so the player decides when to go on
//   button:    the words on the button that ends the step
//   until:     or a check that ends the step by itself, as soon as it gives back true
//   startWave: true = send in the next wave when this step begins
//   run:       true = casualties walk during this step. Otherwise the game stands still.
//   point:     what flashes: { squares } or { panel } (see tutorialTargets).
//              With pointUntil, a check like the ones below, it stops flashing sooner.
//   build:     which tower the player may build: a type, or 'any'
//   squares:   the only squares they may build it on (leave out for anywhere)
//   tapTowers: true = the player may tap a placed tower to open its menu
// -------------------------------------------------------------

// Checks for "until". Each one makes a function that looks at the game and says yes or no.
const towersBuilt = count => game => game.towers.length >= count;
const waveCleared = number => game => game.waveNumber > number;
const towerPicked = type => game => game.selectedTower === type;

// Has the player started the wave that was waiting for them?
const waveStarted = game => !game.waitingToStart;

const TUTORIALS = {
  // STEP 22: the first level. After two guided taps the player is on their own.
  level1: {
    name: WORDS.level1.name,
    words: WORDS.level1,
    startPoints: 125,   // enough for two tents. A third needs points earned in play.
    towers: ['tent_simple'],
    startTower: 'tent_simple',
    grid: [
      '..B...........B.',
      'PPPPPPPP........',
      '.......P....B...',
      '.B.....P........',
      '.......P......HH',
      '...B...PPPPPPPHH',
      '..............HH',
      '................',
      '................',
    ],
    routes: [[[-1, 1], [7, 1], [7, 5], [14, 5]]],
    hospital: { image: 'hospital_tall', col: 14, row: 4 },
    blocks: [],
    waves: [
      { gap: 2.0, list: many('minor_cut', 3) },    // one tent treats everyone
      { gap: 1.5, list: many('minor_cut', 6) },    // one tent just misses somebody
      { gap: 0.8, list: many('minor_cut', 16) },   // one tent alone loses
    ],
    stars: [300, 450],
    unlocks: { picture: 'cycle_responder', ground: ['narrow_earth_corners', 'rough_earth'] },
    tryAgain: { step: 3, wave: 2, points: 84, towers: [['tent_simple', 6, 2]] },
    steps: [
      { say: 'welcome', label: 'tapHere', build: 'tent_simple', squares: [[6, 2]], point: { squares: [[6, 2]] },
        until: game => game.pendingTile || game.towers.length > 0 },
      { label: 'tapAgain', build: 'tent_simple', squares: [[6, 2]], point: { squares: [[6, 2]] }, until: towersBuilt(1) },
      { startWave: true, run: true, build: 'any', until: waveCleared(1) },
      { say: 'deployMore', build: 'any', startButton: true, point: { panel: 'tent_simple' }, pointUntil: towersBuilt(2),
        until: waveStarted },
      { run: true, build: 'any', until: waveCleared(2) },
      { say: 'bigGroup', build: 'any', startButton: true, until: waveStarted },
      { run: true, build: 'any' },
    ],
  },

  intermediate: {
    name: WORDS.intermediate.name,
    words: WORDS.intermediate,
    startPoints: 100,
    towers: ['cycle_responder', 'tent_simple', 'rrv_car'],
    startTower: 'tent_simple',
    grid: [
      'BBBBBBBBBBBBBB.B',
      'PPPPBPPPPPBBBB..',
      'BBBPBPBRRPBB..B.',
      'BBBPBPBBRPRR..HH',
      'BBBPNPBBBPPPPPHH',
      'BBBPPPBB......HH',
      'BBBBBBBBB......B',
      '................',
      '................',
    ],
    routes: [[[-1, 1], [3, 1], [3, 5], [5, 5], [5, 1], [9, 1], [9, 4], [14, 4]]],
    hospital: { image: 'hospital_tall', col: 14, row: 3 },
    blocks: [],
    waves: [
      // Close enough together that a few get past the cycle, so the player loses some ED capacity
      { gap: 1.6, list: many('minor_cut', 6) },
      { gap: 3.0, list: many('walking_wounded', 5) },
      // The yellow discs come first, because the message before this wave introduces them
      { gap: 2.0, list: [...many('sprain_or_faint', 3), ...many('minor_cut', 6), ...many('walking_wounded', 5)] },
    ],
    steps: [
      { say: 'welcome', button: WORDS.next },
      { say: 'pickCycle', point: { panel: 'cycle_responder' }, until: towerPicked('cycle_responder') },
      { say: 'narrow', build: 'cycle_responder', squares: [[4, 4]], point: { squares: [[4, 4]] },
        until: towersBuilt(1) },
      { say: 'firstWave', startWave: true, run: true, until: waveCleared(1) },
      { say: 'pickRrv', point: { panel: 'rrv_car' }, until: towerPicked('rrv_car') },
      { say: 'rough', build: 'rrv_car', squares: [[8, 2], [10, 3]],
        point: { squares: [[8, 2], [10, 3]] }, until: towersBuilt(2) },
      { say: 'secondWave', startWave: true, run: true, until: waveCleared(2) },
      { say: 'ownChoice', build: 'any', tapTowers: true, until: towersBuilt(3) },
      { say: 'ready', build: 'any', tapTowers: true, button: WORDS.startLastWave },
      { say: 'lastWave', startWave: true, run: true, build: 'any', tapTowers: true },
    ],
  },

  advanced: {
    name: WORDS.advanced.name,
    words: WORDS.advanced,
    startPoints: 200,
    towers: Object.keys(TOWER_TYPES),
    startTower: 'tent_simple',
    grid: [
      'B...........BBBB',
      'PPPPPPPPPPP.BBBB',
      '..........P.....',
      '...PPPPPPPP...B.',
      '.B.P..........HH',
      '...PPPPPPPPPPPHH',
      '..............HH',
      '................',
      '................',
    ],
    routes: [[[-1, 1], [10, 1], [10, 3], [3, 3], [3, 5], [14, 5]]],
    hospital: { image: 'hospital_tall', col: 14, row: 4 },
    blocks: [[12, 0, 4, 2, 'building']],
    waves: [
      { gap: 1.6, list: [...many('minor_cut', 3), 'stretcher_case', ...many('minor_cut', 5)] },
      // This wave goes best with the ambulance on Weakest and the tent on First
      { gap: 0.8, list: [...many('minor_cut', 5), ...many('stretcher_case', 2), ...many('sprain_or_faint', 4),
                         ...many('minor_cut', 6)] },
      { gap: 1.3, list: [...many('walking_wounded', 6), 'stretcher_case', ...many('sprain_or_faint', 4), 'stretcher_case',
                         ...many('minor_cut', 8)] },
    ],
    steps: [
      { say: 'welcome', button: WORDS.next, point: { panel: 'care' } },
      { say: 'pickAmbulance', point: { panel: 'ambulance' }, until: towerPicked('ambulance') },
      { say: 'buildAmbulance', build: 'ambulance', squares: [[8, 2]], point: { squares: [[8, 2]] },
        until: towersBuilt(1) },
      { say: 'firstWave', startWave: true, run: true, until: waveCleared(1) },
      { say: 'pickTent', point: { panel: 'tent_simple' }, until: towerPicked('tent_simple') },
      { say: 'buildTent', build: 'tent_simple', squares: [[8, 4]], point: { squares: [[8, 4]] }, until: towersBuilt(2) },
      { say: 'tapTower', tapTowers: true, point: { panel: 'firstTower' }, until: game => game.openTower === game.towers[0] },
      { say: 'chooseWeakest', tapTowers: true, point: { panel: 'weakest' },
        until: game => game.towers[0].targetMode === 'weakest' },
      { say: 'tapDone', tapTowers: true, point: { panel: 'done' }, until: game => game.openTower === null },
      { say: 'secondWave', startWave: true, run: true, until: waveCleared(2) },
      { say: 'tradeOff', button: WORDS.next },
      { say: 'ownChoice', build: 'any', tapTowers: true, until: towersBuilt(3) },
      { say: 'ready', build: 'any', tapTowers: true, button: WORDS.startLastWave },
      { say: 'lastWave', startWave: true, run: true, build: 'any', tapTowers: true },
    ],
  },
};

// Every map the game can open, tutorials included
const ALL_MAPS = { ...MAPS, ...TUTORIALS };

// STEP 15: selling a tower gives back this percentage of everything paid for it,
// upgrades included
const REFUND_PERCENT = 60;

// STEP 8: targeting modes: who a tower treats first when several people are in range.
//   name:  shown on the button
//   hint:  a short explanation (shown when there is room: see createTargetMenu)
//   score: gives each casualty a number. The LOWEST number is treated first.
//          A minus sign flips the order, so the biggest value wins instead.
const TARGET_MODES = {
  first:      { name: 'First',      hint: 'nearest the ED',        score: (tower, c) => distanceToED(c) },
  last:       { name: 'Last',       hint: 'furthest from the ED',  score: (tower, c) => -distanceToED(c) },
  closest:    { name: 'Closest',    hint: 'nearest this unit',    score: (tower, c) => distanceToTower(tower, c) },
  weakest:    { name: 'Weakest',    hint: 'needs most treatment',  score: (tower, c) => -c.healthNeeded },
  healthiest: { name: 'Healthiest', hint: 'needs least treatment', score: (tower, c) => c.healthNeeded },
};
const START_TARGET_MODE = 'first';   // what every new tower uses

// How far a casualty still has to walk to reach the ED, in pixels
function distanceToED(casualty) {
  return casualty.routeLength - casualty.travelled;
}

// How far a casualty is from a tower, in a straight line
function distanceToTower(tower, casualty) {
  return Phaser.Math.Distance.Between(tower.x, tower.y, casualty.x, casualty.y);
}

// Pick one casualty from a list, using the tower's targeting mode
function choosePatient(tower, casualties) {
  const score = TARGET_MODES[tower.targetMode].score;
  const sorted = [...casualties].sort((a, b) =>
    score(tower, a) - score(tower, b) ||      // lowest score first...
    distanceToED(a) - distanceToED(b)         // ...and if it's a tie, nearest the ED
  );
  return sorted[0];
}

// STEP 5: how much the ED can take. A casualty who arrives
// takes away whatever treatment they still need.
const ED_CAPACITY = 500;

// STEP 4: care points (the money of the game)
const START_CARE_POINTS = 100;   // enough for 2 tents

// Text styles
const FONT = 'Arial, sans-serif';
const PANEL_TEXT = { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' };

// Turn a [column, row] into the pixel position of that tile's centre
function tileCentre([col, row]) {
  return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
}

// How long a route is, in pixels, from its first corner to its last
function routeLength(route) {
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    const a = tileCentre(route[i - 1]);
    const b = tileCentre(route[i]);
    total += Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
  }
  return total;
}

// A button: a dark box with words on it. Returns the box so we can listen for taps.
function makeButton(scene, x, y, width, height, words, depth, fontSize = 26) {
  const box = scene.add.rectangle(x, y, width, height, 0x1b3a2a, 0.95)
    .setStrokeStyle(3, 0xffffff, 0.8).setDepth(depth).setInteractive();
  scene.add.text(x, y, words, { fontFamily: FONT, fontSize: fontSize + 'px', fontStyle: 'bold', color: '#ffffff', align: 'center' })
    .setOrigin(0.5).setDepth(depth + 1);
  return box;
}

// The full-screen button. Tapping it hides the browser's bars, so the game can
// grow to fill the phone. Tapping it again brings them back.
// With withWords it says "Full screen"; without, it is just a small icon.
function makeFullScreenButton(scene, x, y, width, height, depth, withWords) {
  // Some browsers (such as on iPhones) can't do this, so leave the button out
  if (!scene.scale.fullscreen.available) return;

  const box = scene.add.rectangle(x, y, width, height, 0x1b3a2a, 0.95)
    .setStrokeStyle(2, 0xffffff, 0.8).setDepth(depth).setInteractive();
  const icon = scene.add.graphics({ x: withWords ? x - width / 2 + 45 : x, y }).setDepth(depth + 1);
  const label = scene.add.text(x + 25, y, '', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff' })
    .setOrigin(0.5).setDepth(depth + 1).setVisible(withWords);

  // Draw four corners: pointing outwards for "bigger", inwards for "smaller"
  const refresh = () => {
    const isFull = scene.scale.isFullscreen;
    const corner = isFull ? 4 : 12;   // how far each corner's point is from the middle
    const end = isFull ? 12 : 4;      // how far its two ends are from the middle
    icon.clear().lineStyle(3, 0xffffff, 1);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        icon.beginPath();
        icon.moveTo(sx * end, sy * corner);
        icon.lineTo(sx * corner, sy * corner);
        icon.lineTo(sx * corner, sy * end);
        icon.strokePath();
      }
    }
    label.setText(isFull ? 'Exit full screen' : 'Full screen');
  };
  refresh();

  // Browsers only allow full screen when a finger lifts, so this uses
  // 'pointerup' where our other buttons use 'pointerdown'.
  // The finger must also have gone down on this button. Otherwise a tap that closes a
  // card could press the button behind it as the finger lifts.
  let pressed = false;
  box.on('pointerdown', () => { pressed = true; });
  box.on('pointerout', () => { pressed = false; });
  box.on('pointerup', () => {
    if (pressed) scene.scale.toggleFullscreen();
    pressed = false;
  });

  // Redraw whenever full screen starts or stops, even if the player left it
  // with the phone's Back gesture. Stop listening when this screen closes.
  scene.scale.on('enterfullscreen', refresh);
  scene.scale.on('leavefullscreen', refresh);
  const stop = () => {
    scene.scale.off('enterfullscreen', refresh);
    scene.scale.off('leavefullscreen', refresh);
  };
  scene.events.once('shutdown', stop);
  box.once('destroy', stop);   // such as when an intro card closes
}

// STEP 19: a card in the middle of the screen, with everything behind it darkened.
// draw() adds what goes on the card, placed around (0, 0), the middle of the card.
// Gives back a container: call destroy() on it to close the card.
function openCard(scene, width, height, draw) {
  const alreadyThere = scene.children.list.length;   // how many things are on screen so far
  // The dark sheet covers the whole screen and catches taps, so nothing behind it can be pressed
  scene.add.rectangle(0, 0, 4000, 4000, 0x000000, 0.6).setInteractive();
  scene.add.rectangle(0, 0, width, height, 0x1e2a24).setStrokeStyle(4, 0xffffff, 0.9);
  draw();
  // Gather it all into one container, in the middle of the screen
  const parts = scene.children.list.slice(alreadyThere);
  const screen = scene.scale.gameSize;
  return scene.add.container(screen.width / 2, screen.height / 2, parts)
    .setScale(screen.height / MENU_HEIGHT).setDepth(40);   // bigger maps need a bigger card
}

// Text styles for cards
const CARD_TITLE = { fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#ffd54f' };
const CARD_WORDS = { fontFamily: FONT, fontSize: '21px', color: '#ffffff', lineSpacing: 6 };

// STEP 19: the "How to play" card, opened from the start screen or the pause card
function openHowToPlay(scene) {
  const words = WORDS.howToPlay;
  const card = openCard(scene, 1180, 556, () => {
    scene.add.text(-565, -264, words.title, CARD_TITLE);

    // Left: the rules, one under the other
    const small = { ...CARD_WORDS, fontSize: '20px', lineSpacing: 3, wordWrap: { width: 545 } };
    let y = -208;
    words.rules.forEach((rule, i) => {
      scene.add.text(-565, y, (i + 1) + '.', { ...small, fontStyle: 'bold', color: '#ffd54f' });
      y += scene.add.text(-537, y, rule, small).height + 13;
    });

    // Right: the casualties, then the ground
    const left = 45;
    const heading = { ...small, fontStyle: 'bold', color: '#ffd54f' };
    scene.add.text(left, -254, words.casualtiesTitle, heading);
    Object.keys(CASUALTY_TYPES).forEach((type, i) => scene.add.image(left + 32 + i * 84, -190, type));
    scene.add.text(left, -148, words.casualtiesNote, { ...small, wordWrap: { width: 520 } });

    scene.add.text(left, -82, words.groundTitle, heading);
    [['grass', words.grass], ['rough_earth', words.rough], ['narrow_earth_corners', words.narrow]].forEach(([picture, text], i) => {
      const middle = -20 + i * 68;
      scene.add.image(left + 32, middle, picture).setDisplaySize(60, 60);
      scene.add.text(left + 78, middle, text, { ...small, wordWrap: { width: 440 } }).setOrigin(0, 0.5);
    });

    makeButton(scene, 0, 232, 260, 62, WORDS.close, 1).on('pointerdown', () => card.destroy());
  });
  return card;
}

// Pictures both scenes need
function loadPictures(scene) {
  scene.load.image('grass', 'assets/towerDefense_tile119.png');
  scene.load.image('path',  'assets/towerDefense_tile257.png');
  scene.load.image('rough_earth', 'assets/towerDefense_tile158.png');
  scene.load.image('rough_sand',  'assets/rough_sand.png');
  for (const shape of NARROW_SHAPES) {
    for (const colour of ['earth', 'sand']) {
      const picture = 'narrow_' + colour + '_' + shape;
      scene.load.image(picture, 'assets/' + picture + '.png');
    }
  }
  scene.load.image('tree',  'assets/towerDefense_tile134.png');
  scene.load.image('hospital_long', 'assets/hospital_long_3x2.png');
  scene.load.image('hospital_tall', 'assets/hospital_tall_2x3_door_left.png');
  scene.load.image('inspector', 'assets/inspector.png');
  for (const type of Object.keys(TOWER_TYPES)) scene.load.image(type, 'assets/' + type + '.png');
  for (const type of Object.keys(CASUALTY_TYPES)) scene.load.image(type, 'assets/' + type + '.png');
}

// =============================================================
//  PART A: the start screen, where you choose a map
// =============================================================
class ChooseMapScene extends Phaser.Scene {
  constructor() {
    super('ChooseMapScene');
  }

  preload() {
    loadPictures(this);
  }

  create() {
    const width = MENU_WIDTH;
    this.scale.setGameSize(MENU_WIDTH, MENU_HEIGHT);   // the last map may have been a different size
    this.add.rectangle(0, 0, width, MENU_HEIGHT, 0x2e7d4f).setOrigin(0, 0);

    // STEP 19: the game's name, and the version in the corner
    const title = this.add.text(36, 16, WORDS.gameName, {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#ffffff',
    });
    this.add.text(36 + title.width + 20, 32, WORDS.tagline, { fontFamily: FONT, fontSize: '26px', color: '#ffd54f' });
    this.add.text(width - 36, 34, VERSION, { fontFamily: FONT, fontSize: '18px', color: '#cfe3d6' }).setOrigin(1, 0);

    const heading = (y, words) => this.add.text(36, y, words, {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff',
    });

    // STEP 19: the tutorials always use the normal mode
    heading(80, WORDS.startScreen.tutorials);
    Object.keys(TUTORIALS).forEach((key, i) => {
      const box = makeButton(this, width / 2 + (i - 1) * 392, 146, 376, 64, TUTORIALS[key].name, 1, 24);
      box.setFillStyle(0x1565c0);
      box.on('pointerdown', () => this.scene.start('MapScene', { mapKey: key }));
    });

    // One button per map, side by side
    heading(194, WORDS.startScreen.maps);
    let modeKey = this.registry.get('modeKey') || 'normal';
    const keys = Object.keys(MAPS);
    keys.forEach((key, i) => {
      const map = MAPS[key];
      const x = width / 2 + (i - (keys.length - 1) / 2) * 234;
      const box = makeButton(this, x, 268, 220, 84, map.name + '\n' + map.waves.length + ' waves', 1, 22);
      box.on('pointerdown', () => this.scene.start('MapScene', { mapKey: key, modeKey }));
    });

    // STEP 18: one button per mode. The registry is Phaser's shared notebook: it keeps
    // the chosen mode while we go to a map and back.
    heading(328, WORDS.startScreen.modes);
    const modeButtons = {};
    const summary = this.add.text(width / 2, 446, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff' })
      .setOrigin(0.5);
    // Outline the chosen mode in yellow and show its summary
    const pickMode = key => {
      modeKey = key;
      this.registry.set('modeKey', key);
      for (const k of Object.keys(modeButtons)) {
        const picked = k === key;
        modeButtons[k].setStrokeStyle(picked ? 6 : 2, picked ? 0xffd54f : 0xffffff, picked ? 1 : 0.5);
      }
      summary.setText(MODES[key].summary);
    };
    Object.keys(MODES).forEach((key, i) => {
      const x = width / 2 + (i - 1) * 392;
      modeButtons[key] = makeButton(this, x, 395, 376, 58, MODES[key].name, 1, 24);
      modeButtons[key].on('pointerdown', () => pickMode(key));
    });
    pickMode(modeKey);

    makeButton(this, width / 2 - 392, 518, 376, 72, WORDS.howToPlay.title, 1)
      .on('pointerdown', () => openHowToPlay(this));
    makeFullScreenButton(this, width / 2 + 392, 518, 376, 72, 1, true);

    // STEP 19: the intro, only the first time this screen appears
    if (!this.registry.get('introSeen')) this.openIntro(0);
  }

  // STEP 19: show one card of the intro. Its button opens the next one.
  openIntro(number) {
    this.registry.set('introSeen', true);
    const intro = WORDS.intro[number];
    const isLast = number === WORDS.intro.length - 1;
    const pictures = [
      ['minor_cut', 'sprain_or_faint', 'walking_wounded', 'stretcher_case', 'cardiac_arrest'],
      ['cycle_responder', 'tent_simple', 'rrv_car', 'tent_marquee', 'ambulance'],
    ][number];
    // The card fills the whole screen, so the words are easy to read on a phone
    const card = openCard(this, MENU_WIDTH - 8, MENU_HEIGHT - 8, () => {
      this.add.text(0, -252, WORDS.gameName + ': ' + WORDS.tagline, { ...CARD_WORDS, fontSize: '28px', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.add.text(0, -202, intro.title, { ...CARD_TITLE, fontSize: '44px' }).setOrigin(0.5);
      pictures.forEach((picture, i) => this.add.image((i - 2) * 124, -124, picture).setDisplaySize(92, 92));
      this.add.text(-560, -64, intro.words, { ...CARD_WORDS, fontSize: '29px', wordWrap: { width: 1120 } });

      // Skip on the left, full screen in the middle (where the phone allows it), Next on the right
      const next = makeButton(this, 392, 234, 336, 76, isLast ? WORDS.letsGo : WORDS.next, 1);
      next.on('pointerdown', () => {
        card.destroy();
        if (!isLast) this.openIntro(number + 1);
      });
      if (!isLast) makeButton(this, -392, 234, 336, 76, WORDS.skip, 1).on('pointerdown', () => card.destroy());
      makeFullScreenButton(this, 0, 234, 376, 76, 1, true);
    });
  }
}

// =============================================================
//  The game itself
// =============================================================
class MapScene extends Phaser.Scene {
  constructor() {
    super('MapScene');
  }

  // init(): Phaser gives us the data passed to scene.start(), here the chosen map and mode
  init(data) {
    this.mapKey = data.mapKey || 'park';
    this.map = ALL_MAPS[this.mapKey];
    this.modeKey = data.modeKey || 'normal';   // STEP 18
    this.mode = MODES[this.modeKey];
    this.skipIntro = data.skipIntro === true;  // "Play again" doesn't repeat the intro
    this.grid = this.map.grid;
    // STEP 10: this game's own copy of the waves. "Play again" runs init() again,
    // so every game starts with the map's original waves.
    this.waves = this.map.waves.map(copyWave);
    // STEP 22: after a level's first try, start from its "tryAgain" point instead of the beginning
    this.checkpoint = data.fromCheckpoint ? this.map.tryAgain : null;

    // STEP 11: every game starts with its own copy of the factors, all at 1
    this.factors = { ...START_FACTORS };

    // STEP 9: work out the sizes from the grid, so any size of map works
    this.rows = this.grid.length;
    this.cols = this.grid[0].length;
    this.mapWidth = this.cols * TILE;
    this.mapHeight = this.rows * TILE;
    // Taller maps are shrunk more to fit the screen, so we enlarge the panel to
    // match. That way its words and buttons look the same size on every map.
    this.panelScale = this.mapHeight / MENU_HEIGHT;   // 1 for 9 rows, 1.22 for 11 rows
  }

  // create(): runs every time a game starts, to build the screen
  create() {
    // STEP 9: make the game picture the right size for this map
    this.scale.setGameSize(Math.round(this.mapWidth + PANEL_WIDTH * this.panelScale), this.mapHeight);
    this.drawMap();

    // Towers are built by tapping, so we start with none
    this.towers = [];
    this.casualties = [];
    this.carePoints = this.map.startPoints ?? START_CARE_POINTS;   // STEP 19: tutorials can set their own
    this.edCapacity = ED_CAPACITY;

    // PART A: the side panel with the numbers and the tower menu
    this.selectedTower = this.map.startTower || 'tent_simple';
    this.pendingTile = null;
    this.createPanel();

    // STEP 6: the placement preview: a see-through tower and its range circle,
    // which follows the pointer around
    this.previewCircle = this.add.circle(0, 0, 10).setDepth(15).setVisible(false);
    this.previewImage = this.add.image(0, 0, 'tent_simple').setAlpha(0.6).setDepth(15).setVisible(false);
    this.input.on('pointermove', (pointer, overUI) => this.updatePreview(pointer, overUI));

    // A short message at the top of the map, for "can't build here" etc.
    // It goes in the middle, unless the map asks for a different column.
    const messageX = this.map.messageCol ? this.map.messageCol * TILE : this.mapWidth / 2;
    this.messageText = this.add.text(messageX, 10, '', {
      fontFamily: FONT, fontSize: '20px', color: '#ffffff',
      backgroundColor: '#b71c1cdd', padding: { x: 8, y: 4 },
    }).setOrigin(0.5, 0).setDepth(20).setScale(this.panelScale).setVisible(false);

    // When the player taps or clicks, try to build there.
    // "overUI" is a list of buttons or panel items under the pointer.
    this.input.on('pointerdown', (pointer, overUI) => this.handleTap(pointer, overUI));

    // A drawing layer for the health bars and treatment beams.
    // We wipe it and redraw it every frame.
    this.overlay = this.add.graphics().setDepth(10);

    this.pauseCard = null;   // STEP 19

    // STEP 5: get ready for the first wave
    this.gameOver = false;
    this.waveNumber = this.checkpoint ? this.checkpoint.wave - 1 : 0;   // 0 means "before wave 1"
    this.remarkCount = 0;       // STEP 18: how many times the inspector has spoken...
    this.firstBreakDone = false;
    this.remarkWait = 0;        // ...and seconds until they may speak again
    this.startNextWave();
    this.updatePanel();

    // STEP 18: explain the mode first. The game waits until the card is closed.
    this.introOpen = false;
    if (this.mode.intro && !this.skipIntro) this.openIntro();

    // STEP 19: begin the tutorial, if this map is one
    this.step = null;
    this.stepNumber = -1;
    this.lossExplained = false;   // STEP 22: has the player been told what using up capacity means?
    if (this.checkpoint) {
      for (const [type, col, row] of this.checkpoint.towers) this.buildTower(type, col, row);
      this.carePoints = this.checkpoint.points;
      this.stepNumber = this.checkpoint.step - 1;   // nextStep() adds 1
      this.updatePanel();
    }
    if (this.map.steps) this.startTutorial();
  }

  // ---------------------------------------------------------
  //  STEP 18: the card that explains a mode
  // ---------------------------------------------------------
  openIntro() {
    this.introOpen = true;
    const intro = this.mode.intro;
    this.introCard = openCard(this, 1000, 540, () => {
      this.add.image(-400, -165, intro.picture).setDisplaySize(130, 130);
      this.add.text(-310, -235, intro.title, CARD_TITLE);
      this.add.text(-310, -178, intro.words, { ...CARD_WORDS, fontSize: '23px', wordWrap: { width: 770 } });
      makeButton(this, 0, 212, 300, 72, WORDS.letsGo, 1).on('pointerdown', () => this.closeIntro());
    });
  }

  closeIntro() {
    this.introOpen = false;
    this.introCard.destroy();   // this destroys everything inside it too
  }

  // ---------------------------------------------------------
  //  STEP 19: pausing. update() does nothing while the pause card is open.
  // ---------------------------------------------------------
  openPause() {
    if (this.gameOver || this.introOpen || this.pauseCard) return;
    const words = WORDS.pause;
    this.pauseCard = openCard(this, 460, 480, () => {
      this.add.text(0, -196, words.title, CARD_TITLE).setOrigin(0.5);
      this.add.text(0, -160, this.map.name + '  •  ' + VERSION, { ...CARD_WORDS, fontSize: '18px' }).setOrigin(0.5);
      const button = (y, label, action) => makeButton(this, 0, y, 360, 72, label, 1).on('pointerdown', action);
      button(-96, words.carryOn, () => this.closePause());
      button(-8, words.howToPlay, () => openHowToPlay(this));   // opens on top of this card
      button(80, words.startAgain, () => this.playAgain());
      button(168, words.leave, () => this.scene.start('ChooseMapScene'));
    });
  }

  closePause() {
    this.pauseCard.destroy();
    this.pauseCard = null;
  }

  // Start this map again, in the same mode, without repeating the mode's intro.
  // STEP 22: a level can start from its "tryAgain" point, to skip the instructions.
  playAgain(fromCheckpoint = false) {
    this.scene.restart({ mapKey: this.mapKey, modeKey: this.modeKey, skipIntro: true, fromCheckpoint });
  }

  // ---------------------------------------------------------
  //  STEP 19: the tutorials (see TUTORIALS for what a step can have)
  // ---------------------------------------------------------
  startTutorial() {
    // A drawing layer for the flashing outlines
    this.tutorialGlow = this.add.graphics().setDepth(36);

    // The message strip, along the bottom two rows of the map (one row in a level, which
    // has shorter messages, so that the player can use more of the grass)
    const stripRows = this.map.stars ? 1 : 2;
    const width = this.mapWidth - 16, height = stripRows * TILE - (stripRows === 1 ? 6 : 16);
    const x = this.mapWidth / 2, y = this.mapHeight - stripRows * TILE / 2;
    this.strip = this.add.rectangle(x, y, width, height, 0x1e2a24, 0.96)
      .setStrokeStyle(3, 0xffd54f, 0.9).setDepth(30).setInteractive();
    this.stripWords = this.add.text(x - width / 2 + 20, y, '', { ...CARD_WORDS, fontSize: '23px', lineSpacing: 4 })
      .setOrigin(0, 0.5).setDepth(31);
    this.stripButton = this.add.rectangle(x + width / 2 - 100, y, 170, 72, 0x2e7d4f)
      .setStrokeStyle(3, 0xffffff, 0.8).setDepth(31).setInteractive();
    this.stripButton.on('pointerdown', () => this.nextStep());
    this.stripLabel = this.add.text(x + width / 2 - 100, y, '', {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(32);

    // STEP 22: a level's title, at the top until the first unit is deployed
    this.levelTitle = this.map.stars && !this.checkpoint
      ? this.add.text(this.mapWidth / 2, TILE / 2, this.map.name, {
        fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#ffffff', stroke: '#1e2a24', strokeThickness: 7,
      }).setOrigin(0.5).setDepth(20)
      : null;

    // The few words beside a flashing square
    this.stepLabel = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#1e2a24',
      backgroundColor: '#ffd54f', padding: { x: 12, y: 8 },
    }).setOrigin(1, 0.5).setDepth(36);

    this.nextStep();
  }

  // Move on to the next step and show its message
  nextStep() {
    this.stepNumber++;
    this.step = this.map.steps[this.stepNumber];
    const step = this.step;
    this.messageText.setVisible(false);   // such as "Tap again to deploy"
    const hasButton = step.button !== undefined;
    this.strip.setVisible(step.say !== undefined);
    this.stripWords.setText(step.say ? this.map.words[step.say] : '');
    this.stripWords.setWordWrapWidth(this.strip.width - (hasButton ? 230 : 40));   // leave room for the button
    this.stripButton.setVisible(hasButton);
    this.stripLabel.setText(hasButton ? step.button : '');
    if (this.levelTitle && this.towers.length > 0) this.levelTitle.setVisible(false);
    this.stepLabel.setVisible(step.label !== undefined);
    if (step.label) {
      const [col, row] = step.point.squares[0];
      this.stepLabel.setText(this.map.words[step.label]).setPosition(col * TILE - 14, row * TILE + TILE / 2);
    }
    if (this.startBox) {
      this.startBox.setVisible(step.startButton === true);
      this.startLabel.setVisible(step.startButton === true);
    }
    if (step.startWave) this.startWaveNow();
  }

  // Called every frame: has the player done what this step asks for?
  updateTutorial() {
    if (this.step.until && this.step.until(this)) this.nextStep();

    // Flash whatever the step points to, by going from bright to faint and back
    const g = this.tutorialGlow;
    g.clear();
    const swing = (Math.sin(this.time.now / 180) + 1) / 2;   // between 0 and 1
    for (const box of this.tutorialTargets()) {
      g.lineStyle(6, 0xffd54f, 0.35 + 0.65 * swing).strokeRect(box.x, box.y, box.width, box.height);
      // An arrow that bobs above it. For things in the side panel it goes on the left,
      // so it doesn't cover the words above.
      const bob = 8 * swing;
      g.fillStyle(0xffd54f, 1);
      if (box.x < this.mapWidth) {
        const tipX = box.x + box.width / 2, tipY = box.y - 6 - bob;
        g.fillTriangle(tipX, tipY, tipX - 16, tipY - 22, tipX + 16, tipY - 22);
      } else {
        const tipX = box.x - 6 - bob, tipY = box.y + box.height / 2;
        g.fillTriangle(tipX, tipY, tipX - 22, tipY - 16, tipX - 22, tipY + 16);
      }
    }
  }

  // The boxes to flash for this step, as a list of { x, y, width, height }
  tutorialTargets() {
    const point = this.step.point;
    if (!point || (this.step.pointUntil && this.step.pointUntil(this))) return [];
    // Squares on the map: [column, row], or [column, row, width, height] for a bigger area
    if (point.squares) {
      // (a square stops flashing once it has a tower)
      return point.squares.filter(([col, row]) => !this.towerAt(col, row)).map(([col, row, w = 1, h = 1]) =>
        ({ x: col * TILE, y: row * TILE, width: w * TILE, height: h * TILE }));
    }
    // Something else, by name. getBounds() gives back the box it covers on the screen.
    const name = point.panel;
    const tower = this.towers[0];
    const mode = this.targetButtons.find(b => b.mode === name);
    if (name === 'care') return [this.careText.getBounds()];
    if (name === 'ed') return [this.edText.getBounds()];
    // If the player closed the tower's menu too soon, point to the tower again
    if (name === 'firstTower' || (mode && this.openTower !== tower)) return [tower.getBounds()];
    if (mode) return [mode.box.getBounds()];
    if (name === 'done') return [this.doneBox.getBounds()];
    return [this.menuButtons.find(b => b.type === name).box.getBounds()];
  }

  // Why the tutorial won't let the player build here yet, or null if it will
  whyNotInTutorial(col, row) {
    const step = this.step;
    const words = WORDS.tutorialNudges;
    if (!step.build) {
      if (step.button) return words.readFirst;
      return step.run ? words.watch : words.tapFlashing;
    }
    if (step.build !== 'any' && this.selectedTower !== step.build) return words.pickFirst;
    if (step.squares && !step.squares.some(([c, r]) => c === col && r === row)) {
      return step.squares.length === 1 ? words.onlySquare : words.flashingSquare;
    }
    return null;
  }

  // Draw the tiles, scenery and hospital for the chosen map
  drawMap() {
    // 1. Every square gets its ground picture
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const letter = this.grid[row][col];
        // setOrigin(0, 0) means "x, y is the top-left corner of the picture"
        const isNarrow = letter === 'N' || letter === 'n';
        const picture = isNarrow ? narrowPicture(this.grid, col, row) : TILE_IMAGES[letter];
        this.add.image(col * TILE, row * TILE, picture).setOrigin(0, 0);

        // PART B: Kenney has no water tile, so water is a plain blue square
        if (letter === 'W') {
          this.add.rectangle(col * TILE, row * TILE, TILE, TILE, 0x4aa8d8).setOrigin(0, 0);
        }
        // The swim lane: lighter water with orange buoys along both edges
        if (letter === 'S') {
          this.add.rectangle(col * TILE, row * TILE, TILE, TILE, 0xa8dcf5).setOrigin(0, 0);
          this.add.circle(col * TILE + TILE / 2, row * TILE + 6, 5, 0xf39c12);
          this.add.circle(col * TILE + TILE / 2, row * TILE + TILE - 6, 5, 0xf39c12);
        }
      }
    }

    // 2. Big blocked things (stage, stalls, buildings) as coloured boxes
    const covered = new Set();   // squares a box covers, so they don't also get a tree
    for (const [col, row, w, h, kind] of this.map.blocks) {
      const colours = BLOCK_COLOURS[kind];
      const box = this.add.rectangle(col * TILE + 4, row * TILE + 4, w * TILE - 8, h * TILE - 8, colours.fill)
        .setOrigin(0, 0).setStrokeStyle(4, colours.edge);
      if (kind === 'stall') {
        // White stripes so it looks like a stall awning
        for (let x = col * TILE + 16; x < (col + w) * TILE - 12; x += 22) {
          this.add.rectangle(x, row * TILE + 8, 9, h * TILE - 16, 0xfde3c4).setOrigin(0, 0);
        }
      }
      if (kind === 'building') this.drawRoof(col * TILE + 6, row * TILE + 6, w * TILE - 12, h * TILE - 12);
      for (let c = col; c < col + w; c++) {
        for (let r = row; r < row + h; r++) covered.add(c + ',' + r);
      }
    }

    // 3. Any other blocked square gets a tree
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this.grid[row][col] === 'B' && !covered.has(col + ',' + row)) {
          this.add.image(col * TILE, row * TILE, 'tree').setOrigin(0, 0);
        }
      }
    }

    // 4. The hospital
    const h = this.map.hospital;
    this.add.image(h.col * TILE, h.row * TILE, h.image).setOrigin(0, 0);
  }

  // A sloping roof seen from above: four sides that meet at a ridge along the middle
  drawRoof(x, y, width, height) {
    const inset = Math.min(width, height) / 2;
    const wide = width >= height;
    // The two ends of the ridge
    const a = wide ? [x + inset, y + height / 2] : [x + width / 2, y + inset];
    const b = wide ? [x + width - inset, y + height / 2] : [x + width / 2, y + height - inset];
    const topLeft = [x, y], topRight = [x + width, y];
    const bottomLeft = [x, y + height], bottomRight = [x + width, y + height];
    const roof = this.add.graphics();
    const side = (colour, ...corners) => {
      const points = corners.map(([px, py]) => ({ x: px, y: py }));
      roof.fillStyle(colour, 1).fillPoints(points, true);
      roof.lineStyle(3, 0x1f2933, 0.7).strokePoints(points, true);
    };
    // Lighter towards the top left, as if the sun shines from there
    side(0x8fa3b8, topLeft, topRight, ...(wide ? [b, a] : [a]));
    side(0x7b8fa5, topLeft, bottomLeft, ...(wide ? [a] : [b, a]));
    side(0x5f7389, topRight, bottomRight, ...(wide ? [b] : [b, a]));
    side(0x4d5f73, bottomLeft, bottomRight, ...(wide ? [b, a] : [b]));
  }

  // ---------------------------------------------------------
  //  PART A: the side panel
  // ---------------------------------------------------------

  createPanel() {
    // Everything is placed as if the panel started at 0 and the map had 9 rows.
    // At the end we move it all to the right of the map and scale it, in one go.
    const left = 0;
    const alreadyThere = this.children.list.length;   // how many things are on screen so far
    this.startBox = null;   // forget the button of the game before this one

    // The dark background. setInteractive() makes it "catch" taps, so tapping
    // the panel never builds a tower.
    this.add.rectangle(left, 0, PANEL_WIDTH, MENU_HEIGHT, 0x1e2a24).setOrigin(0, 0)
      .setDepth(19).setInteractive();

    // STEP 19: Pause, with the full-screen button beside it. Phones that can't do
    // full screen (such as iPhones) get a wider Pause button instead.
    const pauseWidth = this.scale.fullscreen.available ? 138 : PANEL_WIDTH - 12;
    makeButton(this, left + 6 + pauseWidth / 2, 28, pauseWidth, 44, 'Pause', 20, 20)
      .on('pointerdown', () => this.openPause());
    makeFullScreenButton(this, left + PANEL_WIDTH - 32, 28, 52, 44, 20, false);

    const numbers = { ...PANEL_TEXT, fontSize: '17px' };
    this.careText = this.add.text(left + 8, 56, '', numbers).setDepth(20);
    this.edText = this.add.text(left + 8, 79, '', numbers).setDepth(20);
    this.waveText = this.add.text(left + 8, 102, '', {
      ...PANEL_TEXT, fontStyle: 'normal', fontSize: '17px', wordWrap: { width: PANEL_WIDTH - 20 },
    }).setDepth(20);

    this.createTowerMenu(left + 6, 146);
    if (this.hasStartButton()) this.createStartButton(left + 6, 506);   // STEP 18
    this.createTargetMenu(left + 6, 146);   // STEP 8: hidden until a placed tower is tapped

    // STEP 9: gather up everything we just made into one container
    const panelParts = this.children.list.slice(alreadyThere);
    this.add.container(this.mapWidth, 0, panelParts).setScale(this.panelScale).setDepth(19);
  }

  // One button per tower, stacked in the panel, cheapest first
  createTowerMenu(left, top) {
    this.menuButtons = [];
    // STEP 18: slightly shorter buttons if the "Start wave" button has to fit below them
    const short = this.hasStartButton();
    const width = PANEL_WIDTH - 12, height = short ? 65 : 80, gap = 6;
    const types = [...(this.map.towers || Object.keys(TOWER_TYPES))];   // STEP 19: tutorials offer fewer
    types.sort((a, b) => TOWER_TYPES[a].cost - TOWER_TYPES[b].cost);

    for (const type of types) {
      const info = TOWER_TYPES[type];
      const box = this.add.rectangle(left, top, width, height, 0x000000, 0.5)
        .setOrigin(0, 0).setDepth(20).setInteractive();
      const icon = this.add.image(left + 34, top + height / 2, type).setScale(short ? 0.8 : 0.9).setDepth(21);
      const label = this.add.text(left + 72, top + height / 2, info.name + '\n' + info.cost + ' points', {
        fontFamily: FONT, fontSize: short ? '16px' : '17px', color: '#ffffff', lineSpacing: short ? 0 : 4,
        wordWrap: { width: width - 76 },
      }).setOrigin(0, 0.5).setDepth(21);

      // Tapping the button picks this tower
      box.on('pointerdown', () => {
        this.selectedTower = type;
        this.pendingTile = null;   // STEP 7: forget any half-finished phone tap
        this.refreshMenu();
      });

      this.menuButtons.push({ type, box, icon, label });
      top += height + gap;
    }
    this.refreshMenu();
  }

  // Does this game need a "Start wave" button? Remote Medic does, and so do the levels.
  hasStartButton() {
    return this.mode.placeBetweenWavesOnly === true || this.map.stars !== undefined;
  }

  // STEP 18: the "Start wave" button, at the bottom of the panel
  createStartButton(left, top) {
    const width = PANEL_WIDTH - 12, height = 64;
    this.startBox = this.add.rectangle(left, top, width, height, 0x2e7d4f)
      .setOrigin(0, 0).setDepth(20).setInteractive();
    this.startLabel = this.add.text(left + width / 2, top + height / 2, '', {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(21);
    this.startBox.on('pointerdown', () => this.tapStartWave());
  }

  // Green while the game waits for the player, grey during a wave
  refreshStartButton() {
    const ready = this.waitingToStart;
    this.startBox.setFillStyle(ready ? 0x2e7d4f : 0x2a332e)
      .setStrokeStyle(ready ? 4 : 1, ready ? 0xffd54f : 0xffffff, ready ? 1 : 0.4);
    this.startLabel.setText(ready ? 'Start wave ' + this.waveNumber : 'Wave under way')
      .setAlpha(ready ? 1 : 0.5);
  }

  tapStartWave() {
    if (this.gameOver || !this.waitingToStart) return;
    if (this.towers.length === 0) {
      this.showMessage('Deploy at least one unit first');
      return;
    }
    this.startWaveNow();
  }

  // Outline the picked tower in yellow, and grey out any you can't afford
  refreshMenu() {
    for (const b of this.menuButtons) {
      const picked = b.type === this.selectedTower;
      b.box.setStrokeStyle(picked ? 4 : 1, picked ? 0xffd54f : 0xffffff, picked ? 1 : 0.4);
      const affordable = this.carePoints >= TOWER_TYPES[b.type].cost && this.canPlaceNow();
      b.icon.setAlpha(affordable ? 1 : 0.4);
      b.label.setAlpha(affordable ? 1 : 0.5);
    }
  }

  // ---------------------------------------------------------
  //  STEP 8: the menu for a placed tower: who it treats first,
  //  and (STEP 15) upgrading and selling it, if that is switched on
  // ---------------------------------------------------------

  // Build this menu once. It sits in the same place as the tower menu,
  // and we show one or the other.
  createTargetMenu(left, top) {
    this.openTower = null;      // the placed tower we are choosing for, if any
    this.sellPending = false;   // STEP 15: true after the first tap on Sell
    this.targetButtons = [];
    this.targetParts = [];      // everything in this menu, so we can show or hide it all
    const width = PANEL_WIDTH - 12, gap = 6;
    const middle = left + width / 2;

    // Two helpers, so each button below takes only a line or two
    const addBox = (x, y, w, h, colour) => {
      const box = this.add.rectangle(x, y, w, h, colour).setOrigin(0, 0)
        .setStrokeStyle(2, 0xffffff, 0.8).setDepth(20).setInteractive();
      this.targetParts.push(box);
      return box;
    };
    const addWords = (x, y, words, size, bold) => {
      const text = this.add.text(x, y, words, {
        fontFamily: FONT, fontSize: size + 'px', fontStyle: bold ? 'bold' : 'normal', color: '#ffffff',
      }).setOrigin(0.5).setDepth(21);
      this.targetParts.push(text);
      return text;
    };

    this.targetIcon = this.add.image(left + 28, top + 28, 'tent_simple').setScale(0.8).setDepth(21);
    this.targetParts.push(this.targetIcon);
    this.targetTitle = addWords(left + 60, top + 28, '', 17, true).setOrigin(0, 0.5);

    // Adds one targeting mode's button: a tap makes the open tower use that mode
    const addMode = (mode, x, y, w, h, colour) => {
      const box = addBox(x, y, w, h, colour);
      box.on('pointerdown', () => {
        this.openTower.targetMode = mode;   // the tower uses this from its next treatment
        this.sellPending = false;
        this.refreshTargetMenu();
      });
      this.targetButtons.push({ mode, box });
      return box;
    };
    const modes = Object.keys(TARGET_MODES);

    // STEP 17: with selling and upgrading off there is room for one mode per row, with its hint
    if (!SELLING_AND_UPGRADES_ON) {
      this.targetTitle.setWordWrapWidth(width - 62);
      modes.forEach((mode, i) => {
        const y = top + 54 + i * 62;
        addMode(mode, left, y, width, 56, 0x000000).setFillStyle(0x000000, 0.5);
        addWords(left + 12, y + 6, TARGET_MODES[mode].name, 19, true).setOrigin(0, 0);
        addWords(left + 12, y + 30, TARGET_MODES[mode].hint, 16, false).setOrigin(0, 0).setColor('#cfe3d6');
      });
    } else {
      addWords(left + 2, top + 70, 'Treat first:', 15, false).setOrigin(0, 0.5).setColor('#cfe3d6');

      // The targeting modes, two to a row. If the last one is alone, it fills the row.
      const half = (width - gap) / 2;
      const inPairs = ['first', 'last', 'weakest', 'healthiest', 'closest'];
      inPairs.forEach((mode, i) => {
        const alone = i === inPairs.length - 1 && i % 2 === 0;
        const w = alone ? width : half;
        const x = left + (i % 2) * (half + gap);        // i % 2 is 0 on the left, 1 on the right
        const y = top + 82 + Math.floor(i / 2) * 47;    // go down a row after every two
        addMode(mode, x, y, w, 42, 0x0f1512);
        addWords(x + w / 2, y + 21, TARGET_MODES[mode].name, 16, true);
      });

      // STEP 15: Upgrade and Sell. refreshTargetMenu() fills in the words.
      this.upgradeBox = addBox(left, top + 228, width, 88, 0x1565c0);
      this.upgradeTitle = addWords(middle, top + 246, '', 18, true);
      this.upgradeDetails = addWords(middle, top + 284, '', 16, false).setAlign('center').setLineSpacing(4);
      this.upgradeBox.on('pointerdown', () => this.tapUpgrade());

      this.sellBox = addBox(left, top + 323, width, 52, 0x5d2323);
      this.sellTitle = addWords(middle, top + 349, '', 17, true).setAlign('center');
      this.sellBox.on('pointerdown', () => this.tapSell());
    }

    this.doneBox = addBox(left, top + 380, width, 44, 0x2e7d4f);
    addWords(middle, top + 402, 'Done', 22, true);
    this.doneBox.on('pointerdown', () => this.closeTargetMenu());

    this.showTargetMenu(false);
  }

  // true: show the targeting menu. false: show the tower menu.
  // (Phaser ignores taps on hidden things, so the hidden menu can't be pressed.)
  showTargetMenu(show) {
    for (const b of this.menuButtons) {
      for (const thing of [b.box, b.icon, b.label]) thing.setVisible(!show);
    }
    for (const thing of this.targetParts) thing.setVisible(show);
    if (this.mode.placeBetweenWavesOnly) {   // STEP 18
      this.startBox.setVisible(!show);
      this.startLabel.setVisible(!show);
    }
  }

  // The player tapped a placed tower
  openTargetMenu(tower) {
    this.closeTargetMenu();   // in case another tower was open
    this.openTower = tower;
    this.sellPending = false;
    this.pendingTile = null;  // forget any half-finished phone tap
    this.previewCircle.setVisible(false);
    this.previewImage.setVisible(false);
    // Show this tower's range circle, lit up
    tower.rangeCircle.setVisible(true).setFillStyle(0xffd54f, 0.2).setStrokeStyle(4, 0xffd54f, 1);
    this.targetIcon.setTexture(tower.texture.key);
    this.refreshTargetMenu();
    this.showTargetMenu(true);
  }

  // Go back to the tower menu
  closeTargetMenu() {
    if (!this.openTower) return;
    this.openTower.rangeCircle.setFillStyle(0xffffff, 0.06).setStrokeStyle(2, 0xffffff, 0.35)
      .setVisible(this.showsRangeCircles());
    this.openTower = null;
    this.showTargetMenu(false);
  }

  // Bring the menu up to date with the tower it is open for
  refreshTargetMenu() {
    const tower = this.openTower;
    this.targetTitle.setText(tower.info.name + (SELLING_AND_UPGRADES_ON ? '\nLevel ' + tower.level : ''));

    // Outline the mode this tower is using in yellow
    for (const b of this.targetButtons) {
      const picked = b.mode === tower.targetMode;
      b.box.setStrokeStyle(picked ? 4 : 1, picked ? 0xffd54f : 0xffffff, picked ? 1 : 0.4);
    }

    if (!SELLING_AND_UPGRADES_ON) return;   // STEP 17: the rest is about upgrading and selling

    // STEP 15: what the next upgrade costs, and what it changes
    const next = this.nextUpgrade(tower);
    if (next) {
      // Players see range in squares, to one decimal place
      const squares = pixels => (pixels / TILE).toFixed(1);
      const lines = ['Healing ' + tower.info.healPerHit + ' → ' + next.healPerHit];
      if (next.range !== tower.info.range) {
        lines.push('Range ' + squares(tower.info.range) + ' → ' + squares(next.range) + ' squares');
      }
      this.upgradeTitle.setText('Upgrade: ' + next.cost + ' points');
      this.upgradeDetails.setText(lines.join('\n'));
    } else {
      this.upgradeTitle.setText('Fully upgraded');
      this.upgradeDetails.setText('');
    }
    this.upgradeBox.setFillStyle(next ? 0x1565c0 : 0x2a332e);   // blue, or grey at the top level
    const greyedOut = next && this.carePoints < next.cost;
    for (const thing of [this.upgradeBox, this.upgradeTitle, this.upgradeDetails]) {
      thing.setAlpha(greyedOut ? 0.5 : 1);
    }

    // STEP 18: some modes don't allow selling
    if (this.mode.noSelling) {
      this.sellTitle.setText('No selling\nin this mode').setAlpha(0.5);
      this.sellBox.setFillStyle(0x2a332e).setAlpha(0.5);
      return;
    }

    // STEP 15: after one tap, the Sell button turns bright red and asks for another
    const refund = this.refundFor(tower);
    this.sellTitle.setText(this.sellPending
      ? 'Tap again to sell\nfor ' + refund + ' points'
      : 'Sell: get ' + refund + ' points');
    this.sellBox.setFillStyle(this.sellPending ? 0xc62828 : 0x5d2323)
      .setStrokeStyle(this.sellPending ? 4 : 2, this.sellPending ? 0xffd54f : 0xffffff, 0.9);
  }

  // STEP 15: the next upgrade for this tower, or undefined if it is at the top level.
  // Lists count from 0, so a level 1 tower's next upgrade is number 0 in the list.
  nextUpgrade(tower) {
    return tower.info.upgrades[tower.level - 1];
  }

  // STEP 15: care points the player gets for selling this tower, rounded down
  refundFor(tower) {
    return Math.floor(tower.pointsPaid * REFUND_PERCENT / 100);
  }

  // STEP 15: the player tapped Upgrade
  tapUpgrade() {
    this.sellPending = false;
    const next = this.nextUpgrade(this.openTower);
    if (next) {
      // Split the upgrade into its cost and the rest (the new numbers)
      const { cost, ...changes } = next;
      if (!this.upgradeTower(this.openTower, cost, changes)) {
        this.showMessage('Not enough care points (this upgrade costs ' + cost + ')');
      }
    }
    this.refreshTargetMenu();
  }

  // STEP 15: the player tapped Sell. The first tap only asks; the second one sells.
  tapSell() {
    if (this.mode.noSelling) return;   // STEP 18
    if (!this.sellPending) {
      this.sellPending = true;
      this.refreshTargetMenu();
      return;
    }
    const refund = this.refundFor(this.openTower);
    if (this.removeTower(this.openTower)) {   // this closes the menu too
      this.carePoints += refund;
      this.updatePanel();
    }
  }

  // Show the numbers in the panel
  updatePanel() {
    this.careText.setText('Care points: ' + this.carePoints);
    this.edText.setText('ED capacity: ' + Math.max(0, this.edCapacity));
    let words = 'Wave ' + this.waveNumber + ' of ' + this.waves.length;
    if (this.waveFrom) words += ' from ' + this.waveFrom;   // PART B: which entrance
    if (this.waitingToStart) {
      words += ' is ready';   // STEP 18
    } else if (!this.waveStarted && this.spawnTimer > 0) {
      words += ' starts in ' + Math.ceil(this.spawnTimer);
    }
    this.waveText.setText(words);
    this.refreshMenu();   // grey out towers you can't afford
    if (this.startBox) this.refreshStartButton();   // STEP 18
    if (this.openTower) this.refreshTargetMenu();   // STEP 15: and an upgrade you can't afford
  }

  // ---------------------------------------------------------
  //  STEP 5: waves
  // ---------------------------------------------------------

  // Get the next wave ready. It starts after a short countdown.
  startNextWave() {
    this.waveNumber++;
    const wave = this.waves[this.waveNumber - 1];
    this.spawnQueue = [...wave.list];   // a copy of who is still to come
    this.spawnGap = wave.gap;
    // Countdown before the first one ("??" means "or, if that is missing, use...")
    this.spawnTimer = wave.countdown ?? SECONDS_BEFORE_WAVE;
    this.waveStarted = false;
    // STEP 18: in Remote Medic there is no countdown: the wave waits for the player
    this.waitingToStart = this.mode.placeBetweenWavesOnly === true;
    if (this.map.steps) this.waitingToStart = true;   // STEP 19: a tutorial's steps start the waves
    const cleared = this.mode.placeBetweenWavesOnly && this.waveNumber > 1 ? 'Wave cleared. ' : '';

    // PART B: on a map with two entrances, warn which way this wave is coming
    this.waveFrom = null;
    if (this.map.routes.length > 1) {
      // Keep the names of the entrances that somebody in this wave uses
      // (a plain name such as 'minor_cut' has no route, which means route 0)
      const used = this.map.entrances.filter((name, i) => wave.list.some(entry => (entry.route || 0) === i));
      this.waveFrom = used.join(' and ');
      this.showMessage(cleared + 'Next wave: from ' + this.waveFrom, true, 4000);
    } else if (cleared) {
      this.showMessage(cleared + 'You can deploy units again', true, 4000);
    }
  }

  // STEP 18: the player is ready, so the first casualty comes straight away
  startWaveNow() {
    this.waitingToStart = false;
    this.spawnTimer = 0;
    this.pendingTile = null;   // forget any half-finished phone tap
    this.previewCircle.setVisible(false);
    this.previewImage.setVisible(false);
    this.messageText.setVisible(false);   // such as "Tap again to deploy"
    this.updatePanel();
  }

  // STEP 18: is building allowed at the moment? (Remote Medic says no during a wave.)
  canPlaceNow() {
    return !this.mode.placeBetweenWavesOnly || this.waitingToStart;
  }

  // ---------------------------------------------------------
  //  STEP 10: changing the waves during play
  //
  //  Nothing in the game uses these three functions yet. They are here for later
  //  ideas, such as Major Incident mode.
  //
  //  "number" is the wave number the player sees, so the first wave is 1.
  //  Only waves after the current one can be changed. A wave becomes the current
  //  one as soon as its countdown starts.
  //  Each function gives back true if it worked, or false if it could not be done.
  // ---------------------------------------------------------

  // Is this the number of a wave that is still to come?
  isUpcomingWave(number) {
    return Number.isInteger(number) && number > this.waveNumber && number <= this.waves.length;
  }

  // Add an extra wave. It goes right after the current wave unless you give a number.
  // Later waves move back by one. Examples:
  //   this.addWave({ gap: 1.5, list: many('minor_cut', 6) });      // comes next
  //   this.addWave({ gap: 1.5, list: swim('minor_cut', 6) }, 5);   // becomes wave 5
  addWave(wave, number = this.waveNumber + 1) {
    // The new wave can also go at the very end, one place after the last wave
    const goodPlace = this.isUpcomingWave(number) || number === this.waves.length + 1;
    if (this.gameOver || !goodPlace || wave.list.length === 0) return false;
    // splice(where, how many to take out, what to put in). Lists count from 0,
    // so wave 5 is at place 4.
    this.waves.splice(number - 1, 0, copyWave(wave));
    return true;
  }

  // Change a wave that is still to come. Give only the parts you want to change:
  //   this.changeWave(4, { gap: 0.8 });          // casualties come closer together
  //   this.changeWave(4, { countdown: 15 });     // delay: a longer wait before it starts
  //   this.changeWave(4, { list: [...this.waves[3].list, 'stretcher_case'] });   // one more casualty
  changeWave(number, changes) {
    if (this.gameOver || !this.isUpcomingWave(number)) return false;
    // Start with the old wave, then put the changes on top
    const changed = copyWave({ ...this.waves[number - 1], ...changes });
    if (changed.list.length === 0) return false;   // to get rid of a wave, use removeWave()
    this.waves[number - 1] = changed;
    return true;
  }

  // Take out a wave that is still to come. Later waves move forward by one.
  removeWave(number) {
    if (this.gameOver || !this.isUpcomingWave(number)) return false;
    this.waves.splice(number - 1, 1);
    return true;
  }

  // ---------------------------------------------------------
  //  STEP 11: map-wide factors
  //
  //  There are two ways to use them. Nothing in the game does so yet.
  //  1. Until further notice, such as a staff motivation bonus:
  //       this.setFactor('healingPower', 1.2);    // 20% more healing from now on
  //       this.setFactor('healingPower', 1);      // back to normal
  //  2. For one wave only, such as fog or a tired team. Put it in the wave:
  //       this.addWave({ gap: 1.5, list: many('minor_cut', 6),
  //                      factors: { treatmentSpeed: 0.8, healingPower: 0.9 } });
  //     It begins with that wave's countdown and ends when the next wave's begins.
  //  If both are in use they multiply: a 1.2 bonus in a 0.5 wave gives 0.6.
  // ---------------------------------------------------------

  // Set a factor until it is changed again. Gives back true if it worked, or
  // false if there is no factor with that name or the number is not above 0.
  setFactor(name, value) {
    if (!Object.hasOwn(START_FACTORS, name) || !Number.isFinite(value) || value <= 0) return false;
    this.factors[name] = value;
    return true;
  }

  // The number to multiply by right now: the lasting factor times this wave's factor
  factor(name) {
    const wave = this.waves[this.waveNumber - 1];
    // "?." means "if there are any factors, look inside; if not, don't complain"
    const forThisWave = wave.factors?.[name] ?? 1;
    return this.factors[name] * forThisWave;
  }

  // Called every frame: send out the next casualty when it's time
  updateWave(seconds) {
    if (this.waitingToStart) {   // STEP 18: nobody comes until the player taps "Start wave"
      this.updatePanel();
      return;
    }
    this.spawnTimer -= seconds;
    if (this.spawnQueue.length > 0 && this.spawnTimer <= 0) {
      this.waveStarted = true;
      this.spawnCasualty(this.spawnQueue.shift());   // take the first one off the list
      this.spawnTimer = this.spawnGap;
    }

    // Wave over? (nobody left to come and nobody left walking)
    if (this.spawnQueue.length === 0 && this.casualties.length === 0) {
      if (this.waveNumber < this.waves.length) {
        this.startNextWave();
      } else {
        this.endGame(true);   // all waves cleared: you win!
      }
    }
    this.updatePanel();
  }

  // ---------------------------------------------------------
  //  STEP 22: levels
  // ---------------------------------------------------------

  // Somebody reached the ED and still needed treatment: flash the number in the side panel
  // and show how much was lost. The first time, explain it too.
  showLoss(lost) {
    const box = this.edText.getBounds();
    const flash = this.add.rectangle(box.centerX, box.centerY, box.width + 12, box.height + 6)
      .setStrokeStyle(4, 0xff5252).setDepth(36);
    this.tweens.add({ targets: flash, alpha: 0, duration: 250, yoyo: true, repeat: 2, onComplete: () => flash.destroy() });
    const door = tileCentre([this.map.hospital.col, this.map.hospital.row]);
    const minus = this.add.text(door.x, door.y - 40, '-' + lost, {
      fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#ffffff', stroke: '#b71c1c', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(36);
    this.tweens.add({ targets: minus, y: minus.y - 40, alpha: 0, delay: 500, duration: 900, onComplete: () => minus.destroy() });
    if (!this.lossExplained) this.showMessage(this.map.words.loss, true, 5000);
    this.lossExplained = true;
  }

  // How many stars has the player earned? Any win gets at least one.
  starsEarned() {
    return 1 + this.map.stars.filter(needed => this.edCapacity >= needed).length;
  }

  // The card after winning a level: the stars pop up one after another
  openStars() {
    const words = WORDS.levels;
    const earned = this.starsEarned();
    const card = openCard(this, 860, 480, () => {
      this.add.text(0, -186, words.won, { ...CARD_TITLE, fontSize: '46px' }).setOrigin(0.5);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 150, y = i === 1 ? -78 : -62;
        this.add.star(x, y, 5, 27, 62, 0x3a4a42).setStrokeStyle(3, 0x55665d);   // the empty place
        if (i < earned) this.popStar(this.add.star(x, y, 5, 27, 62, 0xffd54f).setStrokeStyle(4, 0xfff3c4), 300 + i * 450);
      }
      this.add.text(0, 38, words.capacityLeft + this.edCapacity, { ...CARD_WORDS, fontSize: '28px', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.add.text(0, 80, words.starsMean, { ...CARD_WORDS, fontSize: '23px' }).setOrigin(0.5);
      makeButton(this, -170, 172, 300, 76, words.playAgain, 1).on('pointerdown', () => this.playAgain(true));
      const next = makeButton(this, 170, 172, 300, 76, WORDS.next, 1).setFillStyle(0x2e7d4f);
      next.on('pointerdown', () => { card.destroy(); this.openUnlocked(); });
    });
    this.burstOfCrosses(card, earned);
  }

  // The "Unlocked!" card: a big picture, one line, and the ground it can use
  openUnlocked() {
    const words = this.map.words;
    const { picture, ground } = this.map.unlocks;
    openCard(this, 1000, 540, () => {
      this.add.text(0, -222, words.unlockedTitle, { ...CARD_TITLE, fontSize: '42px' }).setOrigin(0.5);
      [[-400, -60, 30], [-330, -150, 20], [-440, 40, 18], [400, -60, 30], [330, -150, 20], [440, 40, 18]].forEach(([x, y, size], i) =>
        this.popStar(this.add.star(x, y, 5, size * 0.45, size, 0xffd54f), 200 + i * 120));
      this.add.circle(-150, -70, 108, 0x2e7d4f).setStrokeStyle(5, 0xffd54f);
      this.popStar(this.add.image(-150, -70, picture).setDisplaySize(170, 170), 0);
      ground.forEach((name, i) => {
        const x = 90 + i * 150;
        this.add.image(x, -86, name).setDisplaySize(120, 120);
        this.add.rectangle(x, -86, 120, 120).setStrokeStyle(3, 0xffffff, 0.8);
        this.add.text(x, -8, words.unlockedGround[i], { ...CARD_WORDS, fontSize: '24px', fontStyle: 'bold' }).setOrigin(0.5, 0);
      });
      this.add.text(0, 92, words.unlockedWords, { ...CARD_WORDS, fontSize: '29px', align: 'center', wordWrap: { width: 900 } })
        .setOrigin(0.5);
      const levels = Object.keys(TUTORIALS);
      const nextKey = levels[levels.indexOf(this.mapKey) + 1];
      makeButton(this, 0, 200, 320, 80, WORDS.levels.tryItOut, 1).setFillStyle(0x2e7d4f)
        .on('pointerdown', () => this.scene.start('MapScene', { mapKey: nextKey }));
    });
  }

  // Make something pop up from nothing, after a wait in milliseconds
  popStar(thing, wait) {
    const { scaleX, scaleY } = thing;
    thing.setScale(0);
    this.tweens.add({ targets: thing, scaleX, scaleY, delay: wait, duration: 380, ease: 'Back.easeOut' });
  }

  // Small green crosses that fly out from the middle of the stars card
  burstOfCrosses(card, stars) {
    for (let i = 0; i < stars * 8; i++) {
      const angle = Math.random() * 2 * Math.PI, far = 180 + Math.random() * 260;
      const cross = this.add.text(0, -70, '+', { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#4cd07d' })
        .setOrigin(0.5).setAlpha(0);
      card.add(cross);
      this.tweens.add({
        targets: cross, x: Math.cos(angle) * far, y: -70 + Math.sin(angle) * far * 0.6,
        alpha: { from: 1, to: 0 }, delay: 300 + Math.floor(i / 8) * 450, duration: 1100, ease: 'Quad.easeOut',
        onComplete: () => cross.destroy(),
      });
    }
  }

  // Win or lose: freeze the game and show a big message with two buttons
  endGame(won) {
    this.gameOver = true;
    this.closeTargetMenu();
    this.previewCircle.setVisible(false);
    this.previewImage.setVisible(false);
    this.messageText.setVisible(false);
    const tutorial = this.map.steps !== undefined;   // STEP 19
    let words = won ? 'All waves cleared!' : 'ED overwhelmed';
    if (tutorial) {
      if (won) words = this.map.name + WORDS.tutorialDone;
      this.tutorialGlow.clear();
      for (const thing of [this.strip, this.stripWords, this.stripButton, this.stripLabel, this.stepLabel]) thing.setVisible(false);
    }
    const level = this.map.stars !== undefined;   // STEP 22
    if (level && won) {
      this.openStars();
      return;
    }
    const colour = won ? 0x1b5e20 : 0xb71c1c;
    const cx = this.mapWidth / 2, cy = this.mapHeight / 2;
    this.add.rectangle(cx, cy, tutorial ? 800 : 560, 280, colour, 0.95).setDepth(30).setInteractive();
    this.add.text(cx, cy - 95, words, {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(31);
    // STEP 18: a last word about the mode, if it has one
    const lastWords = won ? (tutorial ? this.map.words.done : this.mode.wonWords)
                         : (tutorial ? (level ? WORDS.levels.lost : WORDS.tutorialLost)
                                     : this.mode.lostWords);
    if (lastWords) {
      this.add.text(cx, cy - 22, lastWords, {
        fontFamily: FONT, fontSize: level ? '26px' : '20px', color: '#ffffff', align: 'center',
        wordWrap: { width: tutorial ? 760 : 540 },
      }).setOrigin(0.5).setDepth(31);
    }
    // STEP 19: after winning a tutorial, the first button goes on to the next one, if there is one
    const tutorials = Object.keys(TUTORIALS);
    const nextKey = tutorial && won ? tutorials[tutorials.indexOf(this.mapKey) + 1] : undefined;
    const again = makeButton(this, cx - 130, cy + 65, 230, 70,
      nextKey ? WORDS.nextTutorial : (level ? WORDS.tryAgain : 'Play again'), 32);
    const choose = makeButton(this, cx + 130, cy + 65, 230, 70, 'Choose map', 32);
    again.on('pointerdown', () => {
      if (nextKey) this.scene.start('MapScene', { mapKey: nextKey });
      else this.playAgain(level);   // a level skips its instructions the second time
    });
    choose.on('pointerdown', () => this.scene.start('ChooseMapScene'));
  }

  // ---------------------------------------------------------
  //  Casualties
  // ---------------------------------------------------------

  // Make one new casualty at the start of a route.
  // "entry" is a type like 'minor_cut' (land, route 0),
  // or { type, route } for someone from the water (see swim()).
  spawnCasualty(entry) {
    const type = typeof entry === 'string' ? entry : entry.type;
    const routeIndex = typeof entry === 'string' ? 0 : (entry.route || 0);   // no route means route 0
    const info = CASUALTY_TYPES[type];
    const route = this.map.routes[routeIndex];
    const start = tileCentre(route[0]);
    const casualty = this.add.image(start.x, start.y, type);
    casualty.type = type;
    casualty.route = route;
    casualty.routeLength = routeLength(route);
    casualty.speed = info.speed;
    casualty.maxHealthNeeded = info.healthNeeded;
    casualty.healthNeeded = info.healthNeeded;   // treatment still needed
    casualty.reward = info.reward;
    casualty.leak = info.leak;
    casualty.untreatedFor = 0;   // seconds since a tower last treated them
    casualty.nextPoint = 1;      // which corner they are heading for next
    casualty.age = 0;            // how long they have been walking (for the wobble)
    casualty.travelled = 0;      // how far along their route
    casualty.swimmer = this.map.routes.length > 1 && this.map.entrances[routeIndex] === 'WATER';   // PART B: gets a blue ring
    this.casualties.push(casualty);
  }

  // Move one casualty a little way along their route
  walk(casualty, seconds) {
    const target = tileCentre(casualty.route[casualty.nextPoint]);

    // How far is it to the next corner?
    const dx = target.x - casualty.x;
    const dy = target.y - casualty.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    // How far we can walk this frame (STEP 11: walkingSpeed is normally 1)
    const step = casualty.speed * this.factor('walkingSpeed') * seconds;

    if (distance <= step) {
      // Close enough: jump onto the corner and aim for the next one
      casualty.x = target.x;
      casualty.y = target.y;
      casualty.nextPoint++;
      if (casualty.nextPoint >= casualty.route.length) {
        casualty.reachedED = true;   // they made it to the ED
      }
    } else {
      // Walk a little way towards the corner
      casualty.x += (dx / distance) * step;
      casualty.y += (dy / distance) * step;
    }
    casualty.travelled += step;

    // A small wobble so it looks like walking
    casualty.age += seconds;
    casualty.angle = Math.sin(casualty.age * 10) * 6;

    // Leaking: serious cases get worse when nobody is treating them
    casualty.untreatedFor += seconds;
    if (casualty.leak > 0 && casualty.untreatedFor >= SECONDS_BEFORE_LEAK) {
      casualty.healthNeeded = Math.min(
        casualty.maxHealthNeeded,                          // never worse than when they arrived
        casualty.healthNeeded + casualty.leak * seconds
      );
    }
  }

  // ---------------------------------------------------------
  //  Building towers
  // ---------------------------------------------------------

  // Can the picked tower go on this tile? Gives back a reason if not.
  whyNotBuild(col, row) {
    if (!this.canPlaceNow()) return 'No deploying units during a wave';   // STEP 18
    const notYet = this.step && this.whyNotInTutorial(col, row);   // STEP 19
    if (notYet) return notYet;
    const info = TOWER_TYPES[this.selectedTower];
    const letter = this.grid[row][col];
    if (!info.canBuildOn.includes(letter)) {
      return info.name + ' cannot go on ' + GROUND_NAMES[letter];
    }
    if (this.towerAt(col, row)) {
      return 'There is already a unit here';
    }
    if (this.carePoints < info.cost) {
      return 'Not enough care points (' + info.name + ' costs ' + info.cost + ')';
    }
    return null;   // null means "no problem"
  }

  // The tower on this square, or undefined if there isn't one
  towerAt(col, row) {
    return this.towers.find(t => t.col === col && t.row === row);
  }

  // Which map square is under the pointer? (null if it's off the map)
  squareUnder(pointer) {
    const col = Math.floor(pointer.worldX / TILE);
    const row = Math.floor(pointer.worldY / TILE);
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return null;
    return { col, row };
  }

  // The preview follows the pointer: green if you can build there, red if not
  updatePreview(pointer, overUI) {
    const square = this.squareUnder(pointer);
    // STEP 8: no preview while choosing a targeting mode, or over a placed tower
    if (this.gameOver || this.introOpen || this.pauseCard || !square || overUI.length > 0 ||
        (this.step && !this.step.build) ||   // STEP 19: a tutorial step that isn't about building
        this.openTower || this.towerAt(square.col, square.row)) {
      this.previewCircle.setVisible(false);
      this.previewImage.setVisible(false);
      return;
    }
    const info = TOWER_TYPES[this.selectedTower];
    const pos = tileCentre([square.col, square.row]);
    const colour = this.whyNotBuild(square.col, square.row) ? 0xe53935 : 0x43a047;   // red or green
    this.previewCircle.setPosition(pos.x, pos.y).setRadius(info.range)
      .setFillStyle(colour, 0.2).setStrokeStyle(3, colour, 0.9).setVisible(true);
    this.previewImage.setTexture(this.selectedTower).setPosition(pos.x, pos.y).setVisible(true);
  }

  // Show a message for 1.5 seconds
  // (isHint = true shows it in dark grey instead of red, for helpful tips)
  showMessage(words, isHint = false, milliseconds = 1500) {
    this.messageText.setText(words).setVisible(true);
    this.messageText.setBackgroundColor(isHint ? '#000000cc' : '#b71c1cdd');
    if (this.messageTimer) this.messageTimer.remove();
    this.messageTimer = this.time.delayedCall(milliseconds, () => this.messageText.setVisible(false));
  }

  // The player tapped somewhere
  handleTap(pointer, overUI) {
    // After winning or losing, only the two buttons do anything
    // (and while a mode's intro is open, only its button does)
    if (this.gameOver || this.introOpen || this.pauseCard) return;

    // Taps on the panel are not for building
    if (overUI.length > 0) return;

    const square = this.squareUnder(pointer);
    if (!square) return;
    const { col, row } = square;

    // STEP 8: tapping a placed tower opens its targeting menu.
    // If a menu is already open, tapping anywhere else on the map just closes it.
    const tapped = this.towerAt(col, row);
    if (tapped && tapped !== this.openTower && !(this.step && !this.step.tapTowers)) {
      this.openTargetMenu(tapped);
      return;
    }
    if (this.openTower) {
      this.closeTargetMenu();
      return;
    }

    // Can we build the picked tower here?
    const problem = this.whyNotBuild(col, row);

    // STEP 7: on a touch screen there is no hovering, so the first tap
    // on a square only shows the preview. A second tap on the same square builds.
    if (pointer.wasTouch) {
      const sameSquare = this.pendingTile && this.pendingTile.col === col && this.pendingTile.row === row;
      if (!sameSquare || problem) {
        this.pendingTile = problem ? null : { col, row };
        this.updatePreview(pointer, overUI);
        if (problem) this.showMessage(problem);
        else this.showMessage('Tap again to deploy', true);
        return;
      }
    }
    this.pendingTile = null;

    if (problem) {
      this.showMessage(problem);
      return;
    }

    // All good: build it
    this.messageText.setVisible(false);   // "Tap again to deploy" is out of date now
    this.buildTower(this.selectedTower, col, row);

    // Hide the preview now the tower is built, so only its white range circle shows.
    // (With a mouse, the preview comes back as soon as you move.)
    this.previewCircle.setVisible(false);
    this.previewImage.setVisible(false);
  }

  // STEP 12: pay for a tower and put it on the map. Gives back the new tower.
  // It does not check whether the tower is allowed there: whyNotBuild() does that first.
  buildTower(type, col, row) {
    // "{ ...a }" makes a copy. Each tower gets its own copy of the numbers, so
    // changing one tower later (an upgrade) won't change the others of its type.
    const info = { ...TOWER_TYPES[type] };
    this.carePoints -= info.cost;
    this.updatePanel();

    const pos = tileCentre([col, row]);
    // A faint circle showing how far this tower reaches
    const rangeCircle = this.add.circle(pos.x, pos.y, info.range, 0xffffff, 0.06)
      .setStrokeStyle(2, 0xffffff, 0.35).setVisible(this.showsRangeCircles());
    const tower = this.add.image(pos.x, pos.y, type);
    tower.towerType = type;       // which kind it is, such as 'tent_simple'
    tower.info = info;            // its own range, treatment and speed
    tower.pointsPaid = info.cost; // care points spent on it so far (for a refund later)
    tower.level = 1;              // STEP 14: goes up by 1 with each upgrade
    tower.rangeCircle = rangeCircle;
    tower.targetMode = START_TARGET_MODE;   // STEP 8: who it treats first
    tower.col = col;
    tower.row = row;
    tower.cooldown = 0;   // seconds until it can treat again
    tower.timeOnMap = 0;  // STEP 18: seconds since it was built (for tea breaks)
    tower.onBreak = false;
    this.towers.push(tower);
    return tower;
  }

  // STEP 19: the tutorials always show every tower's range circle. On the other maps
  // a circle only appears when its tower is tapped, which keeps the map clearer.
  showsRangeCircles() {
    return this.map.steps !== undefined;
  }

  // STEP 13: take a tower off the map. It does not give any care
  // points back: tapSell() does that.
  // Gives back true if it worked, or false if the tower is not on the map.
  removeTower(tower) {
    if (!this.towers.includes(tower)) return false;
    if (this.openTower === tower) this.closeTargetMenu();   // its menu can't stay open
    // Keep every tower except this one. Its square is then free to build on again.
    this.towers = this.towers.filter(t => t !== tower);
    // Stop drawing its treatment beam
    for (const casualty of this.casualties) {
      if (casualty.beamFrom === tower) casualty.beamTime = 0;
    }
    // destroy() takes a picture off the screen for good
    tower.rangeCircle.destroy();
    tower.destroy();
    return true;
  }

  // STEP 14: pay to make one tower better. The Upgrade button uses this.
  // Give the cost, and the new value of each number you want to change:
  //   this.upgradeTower(tower, 40, { range: 180 });
  //   this.upgradeTower(tower, 60, { healPerHit: 20, secondsPerHit: 0.4 });
  // Gives back true if it worked, or false (and changes nothing) if the tower is not
  // on the map, there are not enough care points, or a number is not a sensible one.
  upgradeTower(tower, cost, changes) {
    if (!this.towers.includes(tower)) return false;
    if (!Number.isFinite(cost) || cost < 0 || this.carePoints < cost) return false;
    const canChange = ['range', 'healPerHit', 'secondsPerHit'];
    const names = Object.keys(changes);
    const allGood = names.every(name =>
      canChange.includes(name) && Number.isFinite(changes[name]) && changes[name] > 0);
    if (names.length === 0 || !allGood) return false;

    this.carePoints -= cost;
    tower.pointsPaid += cost;
    tower.level++;
    Object.assign(tower.info, changes);             // copy the new numbers over the old ones
    tower.rangeCircle.setRadius(tower.info.range);  // the circle must match the new range
    this.updatePanel();
    return true;
  }

  // ---------------------------------------------------------
  //  STEP 18: tea breaks (Working Hours Directive)
  // ---------------------------------------------------------

  // Where a tower is in its round of work and rest: is it on a break, and what part
  // (from 1 down to 0) of its work or its break is left?
  breakState(tower) {
    const { work, rest } = this.mode.breaks;
    // "%" gives the remainder. With 20 s work and 5 s rest a round is 25 s, so
    // 47 s after it was built a tower is 47 % 25 = 22 s into a round: on its break.
    const intoRound = tower.timeOnMap % (work + rest);
    const onBreak = intoRound >= work;
    const left = onBreak ? (work + rest - intoRound) / rest : (work - intoRound) / work;
    return { onBreak, left };
  }

  // Move a tower's clock on. It runs all the time, whether or not the tower is busy.
  updateBreak(tower, seconds) {
    tower.timeOnMap += seconds;
    const { onBreak } = this.breakState(tower);
    if (onBreak === tower.onBreak) return;   // nothing has changed
    tower.onBreak = onBreak;
    tower.setAlpha(onBreak ? 0.45 : 1);      // fade it while the staff are away
    if (onBreak) this.inspectorSpeaks(tower);
  }

  // The inspector comments on the very first break, and then on breaks that
  // start while a cardiac arrest is in range
  inspectorSpeaks(tower) {
    if (this.remarkWait > 0 || this.messageText.visible) return;   // don't talk over other messages
    const emergency = this.casualties.some(c =>
      c.type === 'cardiac_arrest' && !c.healed && distanceToTower(tower, c) <= tower.info.range);
    let words;
    if (emergency) {
      words = INSPECTOR_REMARKS[this.remarkCount % INSPECTOR_REMARKS.length];
      this.remarkCount++;
    } else if (!this.firstBreakDone) {
      words = '“Tools down, please. Tea break!”';
    } else {
      return;
    }
    this.firstBreakDone = true;
    this.remarkWait = SECONDS_BETWEEN_REMARKS;
    this.showMessage('Inspector: ' + words, true, 3000);
  }

  // Draw each tower's dial, and a mug of tea on any tower that is on a break
  drawBreaks() {
    const g = this.overlay;
    for (const tower of this.towers) {
      const { onBreak, left } = this.breakState(tower);
      if (onBreak) this.drawMug(tower.x, tower.y);

      // The dial empties like a clock: white, then amber for the last quarter of the
      // work, and brown during the break
      const x = tower.x + 23, y = tower.y - 23;
      const colour = onBreak ? 0xa1662f : (left > 0.25 ? 0xffffff : 0xffb300);
      g.fillStyle(0x222222, 0.9).fillCircle(x, y, 10);
      g.fillStyle(colour, 1);
      // Angles are in radians. -PI / 2 is 12 o'clock, and a full turn is 2 * PI.
      const top = -Math.PI / 2;
      g.slice(x, y, 8, top - left * 2 * Math.PI, top).fillPath();
    }
  }

  drawMug(x, y) {
    const g = this.overlay;
    g.lineStyle(5, 0x222222, 1).strokeCircle(x + 14, y + 6, 7);      // handle
    g.fillStyle(0x222222, 1).fillRoundedRect(x - 16, y - 8, 30, 28, 5);
    g.fillStyle(0xffffff, 1).fillRoundedRect(x - 13, y - 5, 24, 22, 4);
    g.fillStyle(0xa1662f, 1).fillRect(x - 11, y - 3, 20, 5);         // the tea
    g.lineStyle(3, 0xffffff, 0.9);                                   // steam
    g.lineBetween(x - 7, y - 12, x - 4, y - 20);
    g.lineBetween(x + 3, y - 12, x + 6, y - 20);
  }

  // A tower picks someone in range and treats them
  updateTower(tower, seconds) {
    // STEP 11: treatmentSpeed is normally 1. At 2, the wait passes twice as quickly.
    tower.cooldown -= seconds * this.factor('treatmentSpeed');
    if (tower.cooldown > 0) return;   // still busy, try again next frame
    if (tower.onBreak) return;        // STEP 18: gone for tea

    // Find everyone within range who still needs treatment
    const inRange = this.casualties.filter(c =>
      !c.healed &&
      distanceToTower(tower, c) <= tower.info.range
    );
    if (inRange.length === 0) return;      // nobody to treat

    // STEP 8: the tower's targeting mode decides who is treated
    const patient = choosePatient(tower, inRange);
    patient.healthNeeded -= tower.info.healPerHit * this.factor('healingPower');   // STEP 11
    patient.untreatedFor = 0;   // the leak clock starts again
    tower.cooldown = tower.info.secondsPerHit;

    // Remember the beam for a moment so we can draw it
    patient.beamTime = 0.15;
    patient.beamFrom = tower;

    if (patient.healthNeeded <= 0) {
      patient.healed = true;
      this.carePoints += patient.reward;   // earn care points
      // A green "+" floats up where they were
      // (STEP 22: in a level it says how many care points they earned)
      const plus = this.add.text(patient.x, patient.y - 20, '+' + (this.map.stars ? patient.reward : ''), {
        fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#1a9e3a',
      }).setOrigin(0.5).setDepth(11);
      this.tweens.add({
        targets: plus, y: plus.y - 40, alpha: 0, duration: 700,
        onComplete: () => plus.destroy(),
      });
    }
  }

  // Draw health bars and treatment beams
  drawOverlay(seconds) {
    const g = this.overlay;
    g.clear();
    if (this.mode.breaks) this.drawBreaks();   // STEP 18
    for (const c of this.casualties) {
      // Green beam from the tower while being treated
      if (c.beamTime > 0) {
        c.beamTime -= seconds;
        g.lineStyle(4, 0x1a9e3a, 0.9);
        g.lineBetween(c.beamFrom.x, c.beamFrom.y, c.x, c.y);
      }
      // PART B: a blue ring round anyone who came in from the water
      if (c.swimmer) {
        g.lineStyle(3, 0x1e88e5, 0.9);
        g.strokeCircle(c.x, c.y, 26);
      }
      // Health bar: dark background, red part = treatment still needed
      const width = 40;
      const left = c.x - width / 2;
      const top = c.y - 34;
      g.fillStyle(0x222222, 0.8);
      g.fillRect(left, top, width, 6);
      g.fillStyle(0xe53935, 1);
      g.fillRect(left, top, width * (c.healthNeeded / c.maxHealthNeeded), 6);
    }
  }

  // ---------------------------------------------------------
  //  update(): Phaser runs this about 60 times a second.
  //  "delta" is how many milliseconds have passed since the last time.
  // ---------------------------------------------------------
  update(time, delta) {
    if (this.gameOver) return;   // everything stops when the game ends
    if (this.introOpen) return;  // STEP 18: nothing starts until the intro is closed
    if (this.pauseCard) return;  // STEP 19

    // STEP 19: a tutorial stands still while the player reads or builds
    if (this.step) {
      this.updateTutorial();
      if (!this.step.run) return;
    }
    const seconds = delta / 1000;

    // 1. Everyone walks
    for (const casualty of this.casualties) {
      this.walk(casualty, seconds);
    }

    // 2. Every tower gets a turn to treat someone
    this.remarkWait -= seconds;
    for (const tower of this.towers) {
      if (this.mode.breaks) this.updateBreak(tower, seconds);   // STEP 18
      this.updateTower(tower, seconds);
    }

    // 3. Anyone who reached the ED uses up ED capacity:
    //    as much as the treatment they still need
    for (const casualty of this.casualties) {
      if (casualty.reachedED) {
        const lost = Math.round(casualty.healthNeeded);   // whole numbers only
        this.edCapacity -= lost;
        if (this.map.stars && lost > 0) this.showLoss(lost);   // STEP 22
        this.cameras.main.shake(150, 0.004);   // a little shake so you notice
      }
    }

    // 4. Remove anyone who reached the ED or was fully treated
    for (const casualty of this.casualties) {
      if (casualty.reachedED || casualty.healed) casualty.destroy();
    }
    this.casualties = this.casualties.filter(c => !c.reachedED && !c.healed);

    // 5. Draw the bars and beams on top
    this.drawOverlay(seconds);

    // 6. Lost?
    if (this.edCapacity <= 0) {
      this.updatePanel();
      this.endGame(false);
      return;
    }

    // 7. Send out the next casualty, start the next wave, or win
    this.updateWave(seconds);
  }
}

// -------------------------------------------------------------
//  STEP 21: fit the game to the part of the page the player can really see
//
//  On an iPhone, Phaser measures the screen as if Safari's toolbars weren't there, so the
//  bottom of the game was hidden behind them. Instead we put the game in a box and set the
//  height of the box ourselves.
// -------------------------------------------------------------
const gameBox = document.createElement('div');
gameBox.style.width = '100%';
gameBox.style.overflow = 'hidden';
document.body.appendChild(gameBox);

// Browsers have several ways to give the height, and some are wrong at times, so take the smallest
function visibleHeight() {
  const heights = [window.innerHeight, document.documentElement.clientHeight];
  // visualViewport shrinks when the player zooms in, so multiply by the zoom to undo that
  if (window.visualViewport) heights.push(window.visualViewport.height * window.visualViewport.scale);
  return Math.floor(Math.min(...heights.filter(height => height > 0)));
}

function fitToScreen() {
  const height = visibleHeight() + 'px';
  if (gameBox.style.height === height) return;
  gameBox.style.height = height;
  window.scrollTo(0, 0);
  if (window.game) {
    window.game.scale.getParentBounds();   // Phaser measures the box again...
    window.game.scale.refresh();           // ...and resizes the game to fit it
  }
}
fitToScreen();
window.addEventListener('resize', fitToScreen);
if (window.visualViewport) window.visualViewport.addEventListener('resize', fitToScreen);
// iPhones can be slow to give the new height after turning or when a toolbar moves, so keep checking
setInterval(fitToScreen, 500);

// Just in case the game is ever still too tall: let a finger drag the page up and down.
// (Phaser switches off the browser's own scrolling, so we do it here.)
let lastTouchY = null;
window.addEventListener('touchstart', event => { lastTouchY = event.touches[0].clientY; }, { capture: true, passive: true });
window.addEventListener('touchmove', event => {
  const y = event.touches[0].clientY;
  const tooTall = document.documentElement.scrollHeight > visibleHeight() + 1;
  if (tooTall && event.touches.length === 1) window.scrollBy(0, lastTouchY - y);
  lastTouchY = y;
}, { capture: true, passive: true });

// The game settings
const config = {
  type: Phaser.AUTO,                  // let Phaser pick the best way to draw
  width: MENU_WIDTH,                  // each map then sets its own size
  height: MENU_HEIGHT,
  backgroundColor: '#000000',
  scale: {
    parent: gameBox,                      // STEP 21
    mode: Phaser.Scale.FIT,               // shrink or grow to fit the screen
    autoCenter: Phaser.Scale.CENTER_BOTH, // keep it in the middle
    fullscreenTarget: document.documentElement, // full screen shows the whole page
  },
  scene: [ChooseMapScene, MapScene],      // the first one listed starts first
};

// Start the game!
// (Saved as window.game so we can peek at it from the browser's developer tools.)
window.game = new Phaser.Game(config);

// In full screen, ask the phone to stay sideways. Computers and some phones
// refuse, which does no harm, so we ignore the refusal.
window.game.scale.on('enterfullscreen', () => {
  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('landscape').catch(() => {});
  }
});
