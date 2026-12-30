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
//  STEP 19: a pause button, an intro, a "How to play" card and some tutorials.
//           Their words are in words.js, which index.html loads before this file.
//  STEP 22: Level 1 replaces the Basic Tutorial. The player chooses where most of the
//           tents go, and the level ends with stars and an "Unlocked!" card.
//  STEP 23: Levels 2 to 6 replace the other two tutorials
//  STEP 24: saved progress: the best result for each map, its stars, and locked maps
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

// The switch for the hard modes on the start screen. They are hidden in this test version,
// to keep the screen calm. To bring them back, change false to true.
const HARD_MODES_ON = false;

// STEP 19: shown on the start screen and the pause card, so feedback can be matched to a version
const VERSION = 'v0.4';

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
      '..BBB...P.BB....',
      '........P.BB..HH',
      'BB......PPPPPPHH',
      'BB............HH',
    ],
    routes: [[[-1, 1], [8, 1], [8, 7], [14, 7]]],
    hospital: { image: 'hospital_tall', col: 14, row: 6 },
    blocks: [
      [11, 0, 3, 2, 'building'],
      [6, 2, 2, 2, 'building'],   // the building by the first corner
      [2, 4, 3, 2, 'building'],   // town centre
      [10, 5, 2, 2, 'building'],   // leaves two squares free on the inside of the second corner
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
    name: 'Stadium',   // was called "Two gates (bigger)"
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

// Colours for the big blocked things.
//   roof: the four sides of a sloping roof: top, left, right, bottom (leave it out for no roof)
const BLOCK_COLOURS = {
  stage:    { fill: 0x5b4a8b, edge: 0x2c2350, roof: [0x9a86d1, 0x8571bd, 0x66539c, 0x524183] },
  stall:    { fill: 0xe08c45, edge: 0x5a3415 },
  // slate, so it can't be mistaken for rough earth
  building: { fill: 0x5f7389, edge: 0x1f2933, roof: [0x8fa3b8, 0x7b8fa5, 0x5f7389, 0x4d5f73] },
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
//   slow   (1.0 s): cycle responder (one person on their own)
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
    name: 'Cycle responder', cost: 30, range: 130, healPerHit: 14, secondsPerHit: 1.0,   // slow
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
//  The levels. They are maps like the ones above, with a few extras:
//   words:       which part of words.js holds this level's messages
//   startPoints: care points at the start
//   towers:      which towers are in the side panel
//   startTower:  which one is picked at first
//   steps:       what happens, one step at a time
//   newCasualty: a casualty type that gets a name tag the first time it appears
//   unlocks:     what the "Unlocked!" card shows after a win. Any of these:
//                picture (the new unit), ground (pictures of the squares it opens up),
//                casualty (the next casualty type), choices: true (who to treat first),
//                maps: true (the event maps, with only the first one open)
//   opening:     the same kind of card, shown before the level begins. Its words are in the
//                "opening" part of the level's words.
//   tryAgain:    where a new try begins, so that nobody repeats the instructions:
//                { step, wave, points, towers }. "step" is the name of one of the steps.
//
//  The bottom row of a level is left empty, because the messages go there.
//
//  Each step can have:
//   name:      only needed if tryAgain starts from this step
//   say:       the message to show (its name in words.js). Leave it out for no message.
//   label:     a few words beside whatever is flashing (their name in words.js)
//   startButton: true = show the "Start wave" button, so the player decides when to go on
//   until:     a check that ends the step by itself, as soon as it gives back true
//   startWave: true = send in the next wave when this step begins
//   run:       true = casualties walk during this step. Otherwise the game stands still.
//   point:     what flashes: { squares } or { panel } (see stepTargets).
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

// STEP 23: the part of a level where the player is on their own. Before each wave the game
// waits for "Start wave". The words before the last wave are always called "lastWave".
//   always: extras for every step, such as { tapTowers: true }
//   first:  extras for the first step only, such as a message
// The first step is named 'threeWaves', so that tryAgain can start from it.
function playThreeWaves(always = {}, first = {}) {
  const wait = { build: 'any', startButton: true, until: waveStarted, ...always };
  const play = { build: 'any', run: true, ...always };
  return [
    { name: 'threeWaves', ...wait, ...first },
    { ...play, until: waveCleared(1) },
    wait,
    { ...play, until: waveCleared(2) },
    { ...wait, say: 'lastWave' },
    play,   // no "until": the game ends when the last wave is over
  ];
}

// For Level 6: each stretcher case has three people with minor cuts behind them, who soon overtake
function stretcherCrowd(count) {
  return Array(count).fill(['stretcher_case', ...many('minor_cut', 3)]).flat();
}

const LEVELS = {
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
    opening: { picture: 'tent_simple', ground: ['grass'], casualty: 'minor_cut' },
    newCasualty: 'minor_cut',
    unlocks: { picture: 'cycle_responder', ground: ['narrow_earth_corners', 'rough_earth'], casualty: 'sprain_or_faint' },
    tryAgain: { step: 'secondWave', wave: 2, points: 84, towers: [['tent_simple', 6, 2]] },
    steps: [
      { say: 'welcome', label: 'tapHere', build: 'tent_simple', squares: [[6, 2]], point: { squares: [[6, 2]] },
        until: game => game.pendingTile || game.towers.length > 0 },
      { label: 'tapAgain', build: 'tent_simple', squares: [[6, 2]], point: { squares: [[6, 2]] }, until: towersBuilt(1) },
      { startWave: true, run: true, build: 'any', until: waveCleared(1) },
      { name: 'secondWave', say: 'deployMore', build: 'any', startButton: true, point: { panel: 'tent_simple' }, pointUntil: towersBuilt(2),
        until: waveStarted },
      { run: true, build: 'any', until: waveCleared(2) },
      { say: 'bigGroup', build: 'any', startButton: true, until: waveStarted },
      { run: true, build: 'any' },
    ],
  },

  level2: {
    name: WORDS.level2.name,
    words: WORDS.level2,
    startPoints: 120,
    towers: ['cycle_responder', 'tent_simple'],
    startTower: 'tent_simple',
    grid: [
      'BBBBBBBBBBBBBBBB',
      'PPPPBPPPPPBBBBBB',
      'BBBPBPBBNPBBB..B',
      'BBBPBPBBBPBR..HH',
      'BBBPNPBBBPPPPPHH',
      'BBBPPPBBBBN...HH',
      'BBBBBBBBBBBB...B',
      'BBBBBBBBBBBBBBBB',
      '................',
    ],
    routes: [[[-1, 1], [3, 1], [3, 5], [5, 5], [5, 1], [9, 1], [9, 4], [14, 4]]],
    hospital: { image: 'hospital_tall', col: 14, row: 3 },
    blocks: [],
    waves: [
      { gap: 2.8, list: many('minor_cut', 3) },
      { gap: 2.2, list: [...many('sprain_or_faint', 2), ...many('minor_cut', 4)] },
      { gap: 1.4, list: [...many('sprain_or_faint', 4), ...many('minor_cut', 10)] },
    ],
    newCasualty: 'sprain_or_faint',
    unlocks: { picture: 'rrv_car', ground: ['rough_earth'], casualty: 'walking_wounded' },
    tryAgain: { step: 'threeWaves', wave: 1, points: 120, towers: [] },
    steps: [
      { say: 'welcome', label: 'tapCycle', point: { panel: 'cycle_responder' }, until: towerPicked('cycle_responder') },
      { label: 'chooseOne', build: 'cycle_responder', squares: [[4, 4], [8, 2], [10, 5]],
        point: { squares: [[4, 4], [8, 2], [10, 5]] }, until: towersBuilt(1) },
      ...playThreeWaves(),
    ],
  },

  level3: {
    name: WORDS.level3.name,
    words: WORDS.level3,
    startPoints: 135,
    towers: ['cycle_responder', 'tent_simple', 'rrv_car'],
    startTower: 'tent_simple',
    grid: [
      'BBBBBBBBBBBBBBBB',
      'BBPPPPPPBBBBBB.B',
      'BBPRBNBPRBBBB..B',
      'PPPBBBBPBBBBB.HH',
      'BBBBBBBPPPPPPPHH',
      'BBBBBBBBBRBBB.HH',
      'BBBBBBBBBBBB...B',
      'BBBBBBBBBBBBBBBB',
      '................',
    ],
    routes: [[[-1, 3], [2, 3], [2, 1], [7, 1], [7, 4], [14, 4]]],
    hospital: { image: 'hospital_tall', col: 14, row: 3 },
    blocks: [],
    waves: [
      { gap: 2.4, list: many('sprain_or_faint', 3) },
      { gap: 2.3, list: [...many('minor_cut', 3), ...many('walking_wounded', 5)] },
      { gap: 1.6, list: [...many('minor_cut', 6), ...many('sprain_or_faint', 4), ...many('walking_wounded', 8)] },
    ],
    newCasualty: 'walking_wounded',
    unlocks: { picture: 'ambulance', ground: ['grass'], casualty: 'stretcher_case' },
    tryAgain: { step: 'threeWaves', wave: 1, points: 135, towers: [] },
    steps: [
      { label: 'tapRrv', point: { panel: 'rrv_car' }, until: towerPicked('rrv_car') },
      { label: 'chooseRough', build: 'rrv_car', squares: [[9, 5], [8, 2], [3, 2]],
        point: { squares: [[9, 5], [8, 2], [3, 2]] }, until: towersBuilt(1) },
      ...playThreeWaves(),
    ],
  },

  level4: {
    name: WORDS.level4.name,
    words: WORDS.level4,
    startPoints: 210,
    towers: ['cycle_responder', 'tent_simple', 'rrv_car', 'ambulance'],
    startTower: 'tent_simple',
    grid: [
      'BBBBBBBBBBBBBBBB',
      'PPPPPPPPPPPBBBBB',
      'BBBBBBBB.BPBB...',
      'BBBPPPPPPPPBBB..',
      'BBBP.BBRBBB...HH',
      'BBBPPPPPPPPPPPHH',
      'BBBBNBBBBBBBB.HH',
      'BBBBBBBBBBBBBBBB',
      '................',
    ],
    routes: [[[-1, 1], [10, 1], [10, 3], [3, 3], [3, 5], [14, 5]]],
    hospital: { image: 'hospital_tall', col: 14, row: 4 },
    blocks: [
      [0, 0, 16, 1, 'building'],
      [11, 1, 5, 1, 'building'],
      [0, 2, 3, 5, 'building'],
      [3, 2, 5, 1, 'building'],
      [11, 2, 2, 2, 'building'],
      [5, 4, 2, 1, 'building'],
      [8, 4, 3, 1, 'building'],
      [5, 6, 8, 1, 'building'],
      [0, 7, 16, 1, 'building'],
    ],
    waves: [
      { gap: 1.8, list: [...many('minor_cut', 4), 'stretcher_case', ...many('minor_cut', 3)] },
      { gap: 1.5, list: [...many('walking_wounded', 5), 'stretcher_case', ...many('sprain_or_faint', 4)] },
      { gap: 1.2, list: [...many('minor_cut', 8), 'stretcher_case', ...many('walking_wounded', 8),
                         ...many('stretcher_case', 2), ...many('sprain_or_faint', 5)] },
    ],
    newCasualty: 'stretcher_case',
    unlocks: { picture: 'tent_marquee', ground: ['grass'] },
    tryAgain: { step: 'threeWaves', wave: 1, points: 210, towers: [] },
    steps: [
      { label: 'tapAmbulance', point: { panel: 'ambulance' }, until: towerPicked('ambulance') },
      // The two grass squares with path on both sides
      { say: 'treatTwice', build: 'ambulance', squares: [[8, 2], [4, 4]],
        point: { squares: [[8, 2], [4, 4]] }, until: towersBuilt(1) },
      ...playThreeWaves(),
    ],
  },

  level5: {
    name: WORDS.level5.name,
    words: WORDS.level5,
    startPoints: 260,
    towers: Object.keys(TOWER_TYPES),
    startTower: 'tent_simple',
    grid: [
      'BBBBBBBBBBBBBBBB',
      'BB.BB.BBBBBBBBBB',
      'PPPPPPPPBBBBBBBB',
      'BRBB.BBPBBBB..HH',
      'BBBBBB.PBPPPPPHH',
      'BBBBBBBP.PBR..HH',
      'BBBBBBBPPPBBBB.B',
      'BBBBBBBBNBBBBBBB',
      '................',
    ],
    routes: [[[-1, 2], [7, 2], [7, 6], [9, 6], [9, 4], [14, 4]]],
    hospital: { image: 'hospital_tall', col: 14, row: 3 },
    blocks: [
      [8, 0, 8, 3, 'stage'],
      [0, 4, 6, 3, 'building'],
      [0, 7, 8, 1, 'building'],
      [9, 7, 7, 1, 'stall'],
    ],
    waves: [
      { gap: 1, list: many('minor_cut', 14) },
      { gap: 1.1, list: [...many('minor_cut', 6), 'stretcher_case', ...many('walking_wounded', 5), 'stretcher_case',
                         ...many('minor_cut', 4)] },
      { gap: 0.9, list: [...many('walking_wounded', 5), 'stretcher_case', ...many('minor_cut', 10),
                         ...many('stretcher_case', 2), ...many('sprain_or_faint', 5), ...many('walking_wounded', 7)] },
    ],
    unlocks: { picture: 'ambulance', choices: true },
    tryAgain: { step: 'threeWaves', wave: 1, points: 260, towers: [] },
    steps: [
      ...playThreeWaves({}, {
        say: 'welcome', point: { panel: 'tent_marquee' },
        pointUntil: game => game.towers.some(tower => tower.towerType === 'tent_marquee'),
      }),
    ],
  },

  level6: {
    name: WORDS.level6.name,
    words: WORDS.level6,
    startPoints: 270,
    towers: Object.keys(TOWER_TYPES),
    startTower: 'tent_simple',
    grid: [
      'BBBBBBBBBBBBBBBB',
      'BBBBBB.BBBBBBBBB',
      'BBBBPPPPPPBBBBBB',
      'BBB.PB..BPBBBBBB',
      'BBBBPRBBBPBBBB.B',
      'BBBBPBBBBP.B.BHH',
      'PPPPPBBBBPPPPPHH',
      'BB.BBBBBBNBBBBHH',
      '................',
    ],
    routes: [[[-1, 6], [4, 6], [4, 2], [9, 2], [9, 6], [14, 6]]],
    hospital: { image: 'hospital_tall', col: 14, row: 5 },
    blocks: [],
    waves: [
      { gap: 0.9, list: stretcherCrowd(3) },
      { gap: 0.8, list: stretcherCrowd(6) },
      { gap: 0.65, list: stretcherCrowd(12) },
    ],
    bigFinish: true,   // twice as many green crosses on the stars card
    unlocks: { maps: true, casualty: 'cardiac_arrest' },
    tryAgain: { step: 'threeWaves', wave: 1, points: 270, towers: [] },
    steps: [
      { say: 'welcome', build: 'any', until: towersBuilt(2) },
      // "Weakest" only works as part of a plan, so one unit gets the choice and the other covers for it
      { label: 'tapUnit', tapTowers: true, point: { panel: 'frontUnit' }, until: game => game.openTower === game.frontUnit() },
      { label: 'weakestMeans', tapTowers: true, point: { panel: 'weakest' },
        until: game => game.openTower === null || game.frontUnit().targetMode !== START_TARGET_MODE },
      { tapTowers: true, point: { panel: 'done' }, until: game => game.openTower === null },
      ...playThreeWaves({ tapTowers: true }, {
        label: 'staysOnFirst', point: { panel: 'backUnit' },
        pointUntil: game => game.checkpoint || game.secondsInStep() > 8 ||
                            game.backUnit().targetMode !== START_TARGET_MODE,
      }),
    ],
  },
};

// Every map the game can open, levels included
const ALL_MAPS = { ...MAPS, ...LEVELS };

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

// The ED capacity that must be left for two and for three stars. Any win gets one star.
// A map can have limits of its own: give it, for example,  stars: [300, 500],
const STARS = [300, 450];

// STEP 24: the order the maps are played in. Winning one unlocks the next.
// The levels come first, then the events, from easier to harder.
const EVENT_ORDER = ['festival', 'park', 'triathlon', 'two_gates', 'fun_run'];
const PLAY_ORDER = [...Object.keys(LEVELS), ...EVENT_ORDER];

// -------------------------------------------------------------
//  STEP 24: saved progress. It is kept by the browser ("localStorage"), so it stays
//  on this phone and is still there after the game is closed.
//  We save the best ED capacity left on each map, not the number of stars. If the
//  limits in STARS change one day, everybody's stars are then still right.
// -------------------------------------------------------------
const progress = {
  storageName: 'ed-defence-friends-beta-progress',   // different from the test page's name. Don't change it, or players lose their stars
  best: {},              // for each map that has been won: the most ED capacity left
  everythingOpen: false, // has the player tapped "Unlock everything"?
  canSave: true,         // some browsers don't allow saving, for example in private windows

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageName)) || {};
      for (const key of PLAY_ORDER) {
        const best = saved.best && saved.best[key];
        if (Number.isFinite(best)) this.best[key] = best;
      }
      this.everythingOpen = saved.everythingOpen === true;
    } catch (error) {
      // Nothing we can read, so start afresh. save() finds out whether saving works.
    }
    this.save();
  },

  save() {
    try {
      localStorage.setItem(this.storageName, JSON.stringify({ best: this.best, everythingOpen: this.everythingOpen }));
      this.canSave = true;
    } catch (error) {
      this.canSave = false;   // the game still works, but forgets everything when it is closed
    }
  },

  // A map was won. A weaker result never replaces a better one.
  recordWin(key, edCapacity) {
    this.best[key] = Math.max(edCapacity, this.best[key] ?? 0);
    this.save();
  },

  setEverythingOpen(open) {
    this.everythingOpen = open;
    this.save();
  },

  reset() {
    this.best = {};
    this.everythingOpen = false;
    this.save();
  },

  isWon(key) {
    return this.best[key] !== undefined;
  },

  hasWins() {
    return Object.keys(this.best).length > 0;
  },

  // Open: the first map, any map already won, and the one after a map that was won
  isOpen(key) {
    const before = PLAY_ORDER[PLAY_ORDER.indexOf(key) - 1];
    return this.everythingOpen || !before || this.isWon(key) || this.isWon(before);
  },

  stars(key) {
    return this.isWon(key) ? starsFor(key, this.best[key]) : 0;
  },
};

// How many stars is a win worth, with this much ED capacity left?
function starsFor(key, edCapacity) {
  const limits = ALL_MAPS[key].stars || STARS;
  return 1 + limits.filter(needed => edCapacity >= needed).length;
}

progress.load();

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

// STEP 24: a row of three small stars, with the earned ones in gold
function drawStarRow(scene, x, y, earned) {
  for (let i = 0; i < 3; i++) {
    const gold = i < earned;
    scene.add.star(x + (i - 1) * 32, y, 5, 6.5, 14, gold ? 0xffd54f : 0x3a4a42)
      .setStrokeStyle(2, gold ? 0xfff3c4 : 0x8ea79a);
  }
}

// STEP 24: a small padlock
function drawPadlock(scene, x, y, colour) {
  const lock = scene.add.graphics({ x, y });
  lock.lineStyle(2.5, colour, 1);
  lock.beginPath().arc(0, -3, 4.5, Math.PI, 0).strokePath();
  lock.lineBetween(-4.5, -3, -4.5, 1).lineBetween(4.5, -3, 4.5, 1);
  lock.fillStyle(colour, 1).fillRoundedRect(-7, 0, 14, 10, 2);
}

// STEP 24: a small padlock on a pale triangle, for the top right corner of a locked map.
// The rest of it stays bright, so the name is easy to read.
function drawCornerLock(scene, right, top) {
  scene.add.graphics().fillStyle(0xe8f1ec, 1).fillTriangle(right - 44, top, right, top, right, top + 44);
  drawPadlock(scene, right - 13, top + 11, 0x1b3a2a);
}

// STEP 24: words that can be tapped, for things that shouldn't look like a big button.
// The area you can tap is larger than the words, to suit a finger.
function makeLink(scene, x, y, words) {
  const text = scene.add.text(x, y, words, { fontFamily: FONT, fontSize: '21px', color: '#ffffff' }).setOrigin(0.5);
  scene.add.rectangle(x, y + 13, text.width, 1, 0xffffff);
  return scene.add.rectangle(x, y, text.width + 40, 38, 0xffffff, 0.001).setInteractive();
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

// STEP 19: the "How to play" card, opened from the start screen or the pause card.
// Three columns (the rules, the units and the casualties), then the terrain in a row.
function openHowToPlay(scene) {
  const words = WORDS.howToPlay;
  // The three lists. Each entry is [picture, name, a few words].
  const lists = {
    units: Object.entries(words.units).map(([type, text]) => [type, ...text]),
    casualties: Object.entries(words.casualties).map(([type, text]) => [type, WORDS.casualties[type], text]),
    ground: Object.entries(words.ground).map(([type, text]) => [type, ...text]),
  };
  const card = openCard(scene, MENU_WIDTH - 8, MENU_HEIGHT - 8, () => {
    scene.add.text(-588, -274, words.title, CARD_TITLE);
    drawRules(scene, words, -586, -220, 510);

    const list = (left, title, entries) => {
      drawPanel(scene, left, -276, 318, 448, title);
      entries.forEach((entry, i) => drawEntry(scene, left + 40, -203 + i * 83, entry, 58, 230));
    };
    list(-50, words.unitsTitle, lists.units);
    list(278, words.casualtiesTitle, lists.casualties);

    drawPanel(scene, -596, 182, 1010, 94, words.groundTitle);
    lists.ground.forEach((entry, i) => drawEntry(scene, -554 + i * 200, 242, entry, 52, 130));
    makeButton(scene, 509, 229, 170, 80, WORDS.close, 1, 26).on('pointerdown', () => card.destroy());
  });
  return card;
}

// The rules as bullet points, one under the other
function drawRules(scene, words, left, top, width) {
  const style = { ...CARD_WORDS, fontSize: '19px', lineSpacing: 2, wordWrap: { width: width - 20 } };
  let y = top;
  for (const rule of words.rules) {
    scene.add.text(left, y, '•', style);
    y += scene.add.text(left + 20, y, rule, style).height + 8;
  }
  // The last one starts with a word in italics. Phaser can't mix styles in one text, so
  // the italic word goes on top of a gap: spaces that are just wide enough for it.
  scene.add.text(left, y, '•', style);
  const first = scene.add.text(left + 20, y, words.advancedTitle, style).setFontStyle('italic');
  const space = scene.add.text(0, 0, '\u00a0'.repeat(10), style);
  const spaces = '\u00a0'.repeat(Math.ceil(first.width / (space.width / 10)) + 1);
  space.destroy();
  scene.add.text(left + 20, y, spaces + words.advanced, style);
}

// A lighter panel with a heading, for a list to go on
function drawPanel(scene, left, top, width, height, title) {
  scene.add.rectangle(left, top, width, height, 0x2b3a32).setOrigin(0, 0);
  scene.add.text(left + 12, top + 5, title, { ...CARD_WORDS, fontSize: '19px', fontStyle: 'bold', color: '#ffd54f' });
}

// One entry in a list: a picture with its middle at (x, y), then a name above a few words
function drawEntry(scene, x, y, [picture, name, text], size, width) {
  if (picture === 'tree') scene.add.image(x, y, 'grass').setDisplaySize(size, size);   // trees stand on grass
  if (picture === 'building') {
    const colours = BLOCK_COLOURS.building;
    scene.add.rectangle(x, y, size - 2, size - 2, colours.fill).setStrokeStyle(2, colours.edge);
    drawRoof(scene, x - size / 2 + 2, y - size / 2 + 2, size - 4, size - 4, colours.roof);
  } else {
    scene.add.image(x, y, picture).setDisplaySize(size, size);
  }
  // Draw the words, then move both up so that they are level with the middle of the picture
  const left = x + size / 2 + 12;
  const style = { ...CARD_WORDS, lineSpacing: 0, wordWrap: { width } };
  const top = scene.add.text(left, y, name, { ...style, fontSize: '19px', fontStyle: 'bold' });
  const below = scene.add.text(left, y, text, { ...style, fontSize: '18px' });
  top.y = y - (top.height + below.height) / 2;
  below.y = top.y + top.height;
}

// A sloping roof seen from above: four sides that meet at a ridge along the middle
function drawRoof(scene, x, y, width, height, [top, left, right, bottom]) {
  const inset = Math.min(width, height) / 2;
  const wide = width >= height;
  // The two ends of the ridge
  const a = wide ? [x + inset, y + height / 2] : [x + width / 2, y + inset];
  const b = wide ? [x + width - inset, y + height / 2] : [x + width / 2, y + height - inset];
  const topLeft = [x, y], topRight = [x + width, y];
  const bottomLeft = [x, y + height], bottomRight = [x + width, y + height];
  const roof = scene.add.graphics();
  const side = (colour, ...corners) => {
    const points = corners.map(([px, py]) => ({ x: px, y: py }));
    roof.fillStyle(colour, 1).fillPoints(points, true);
    roof.lineStyle(3, 0x1f2933, 0.7).strokePoints(points, true);
  };
  // Lighter towards the top left, as if the sun shines from there
  side(top, topLeft, topRight, ...(wide ? [b, a] : [a]));
  side(left, topLeft, bottomLeft, ...(wide ? [a] : [b, a]));
  side(right, topRight, bottomRight, ...(wide ? [b] : [b, a]));
  side(bottom, bottomLeft, bottomRight, ...(wide ? [b, a] : [b]));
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

    // Without the hard modes there is room to spread the rows out
    const levelsTop = HARD_MODES_ON ? 88 : 116;
    const eventsTop = HARD_MODES_ON ? 222 : 316;
    let modeKey = HARD_MODES_ON ? this.registry.get('modeKey') || 'normal' : 'normal';

    // STEP 24: the first map that is not won yet is the one to play next
    const next = PLAY_ORDER.find(key => !progress.isWon(key));
    const levels = Object.keys(LEVELS);

    // STEP 23: the levels. The next one to play has a big button that invites the player in,
    // and the others are small. Once they are all won, they are all the same size.
    // The levels always use the normal mode.
    const nextIsLevel = levels.includes(next);
    let left = 36;
    levels.forEach((key, i) => {
      const big = key === next;
      const width = big ? 556 : nextIsLevel ? 108 : 180;
      const number = String(i + 1);
      const name = !big ? number
        : (i === 0 ? WORDS.startScreen.startHere : WORDS.startScreen.next) + ': ' + WORDS.startScreen.level + number;
      this.addMapButton(key, { name, left, top: levelsTop, width, colour: 0x1565c0 },
        () => this.scene.start('MapScene', { mapKey: key }));
      left += width + (nextIsLevel ? 12.8 : 16);
    });

    // One button per event, side by side
    heading(eventsTop - 32, WORDS.startScreen.events);
    EVENT_ORDER.forEach((key, i) => {
      const name = MAPS[key].name, waves = MAPS[key].waves.length + WORDS.startScreen.waves;
      this.addMapButton(key, { name, waves, left: 38 + i * 234, top: eventsTop, width: 220, colour: 0x1b3a2a,
                               highlight: key === next }, () => this.scene.start('MapScene', { mapKey: key, modeKey }));
    });

    // STEP 18: one button per mode. The registry is Phaser's shared notebook: it keeps
    // the chosen mode while we go to a map and back.
    if (HARD_MODES_ON) {
      heading(328, WORDS.startScreen.modes);
      const modeButtons = {};
      const summary = this.add.text(width / 2, 438, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff' })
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
        modeButtons[key] = makeButton(this, x, 392, 376, 58, MODES[key].name, 1, 24);
        modeButtons[key].on('pointerdown', () => pickMode(key));
      });
      pickMode(modeKey);
    }

    makeButton(this, width / 2 - 392, 518, 376, 72, WORDS.howToPlay.title, 1)
      .on('pointerdown', () => openHowToPlay(this));
    makeFullScreenButton(this, width / 2 + 392, 518, 376, 72, 1, true);
    this.addProgressLinks(width / 2);

    // STEP 19: the intro, only the first time this screen appears.
    // STEP 24: somebody who has already won a map doesn't need it.
    if (!this.registry.get('introSeen') && !progress.hasWins()) this.openIntro();
  }

  // STEP 24: the button for one map. Under its name go its stars, once it has been won, or else
  // the number of waves. A locked map looks the same, with a small padlock in the corner.
  addMapButton(key, { name, waves, left, top, width, colour, highlight = false }, start) {
    const height = 84, x = left + width / 2, open = progress.isOpen(key);
    const box = this.add.rectangle(x, top + height / 2, width, height, colour, 0.95)
      .setStrokeStyle(highlight ? 6 : 3, highlight ? 0xffd54f : 0xffffff, highlight ? 1 : 0.8).setInteractive();
    const below = progress.isWon(key) || waves;   // is there anything under the name?
    this.add.text(x, top + (below ? 28 : height / 2), name,
      { fontFamily: FONT, fontSize: waves ? '22px' : '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    if (progress.isWon(key)) drawStarRow(this, x, top + 59, progress.stars(key));
    else if (waves) this.add.text(x, top + 56, waves, { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
    if (!open) drawCornerLock(this, left + width - 1, top + 1);

    box.on('pointerdown', () => {
      if (open) start();
      else this.savedText.setText(WORDS.startScreen.locked).setColor('#ffd54f');
    });
  }

  // STEP 24: "Unlock everything", "Reset progress", and a line that says what is saved
  addProgressLinks(x) {
    const words = WORDS.startScreen;
    makeLink(this, x, 499, progress.everythingOpen ? words.useLocks : words.unlockEverything).on('pointerdown', () => {
      progress.setEverythingOpen(!progress.everythingOpen);
      this.scene.restart();
    });
    if (progress.hasWins()) makeLink(this, x, 538, words.reset).on('pointerdown', () => this.askReset());
    this.savedText = this.add.text(x, HARD_MODES_ON ? 464 : 440, progress.canSave ? words.saved : words.notSaved,
      { fontFamily: FONT, fontSize: '18px', color: '#cfe3d6' }).setOrigin(0.5);
  }

  // Resetting can't be undone, so ask first
  askReset() {
    const words = WORDS.startScreen;
    const card = openCard(this, 760, 320, () => {
      this.add.text(0, -104, words.resetTitle, CARD_TITLE).setOrigin(0.5);
      this.add.text(0, -34, words.resetWords, { ...CARD_WORDS, fontSize: '24px', align: 'center' }).setOrigin(0.5);
      makeButton(this, -170, 82, 300, 76, words.resetNo, 1).on('pointerdown', () => card.destroy());
      makeButton(this, 170, 82, 300, 76, words.resetYes, 1).setFillStyle(0xb71c1c).on('pointerdown', () => {
        progress.reset();
        this.scene.restart();
      });
    });
  }

  // STEP 19: show the intro card: the casualties, then the units that treat them
  openIntro() {
    this.registry.set('introSeen', true);
    const intro = WORDS.intro;
    // The card fills the whole screen, so the words are easy to read on a phone
    const card = openCard(this, MENU_WIDTH - 8, MENU_HEIGHT - 8, () => {
      this.add.text(0, -256, WORDS.gameName + ': ' + WORDS.tagline, { ...CARD_WORDS, fontSize: '26px', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.add.text(0, -212, intro.title, { ...CARD_TITLE, fontSize: '40px' }).setOrigin(0.5);

      // A row of five pictures, with its words underneath
      const addPart = (pictures, words, y) => {
        pictures.forEach((picture, i) => this.add.image((i - 2) * 124, y, picture).setDisplaySize(84, 84));
        this.add.text(0, y + 48, words, { ...CARD_WORDS, fontSize: '28px', align: 'center', wordWrap: { width: 1140 } })
          .setOrigin(0.5, 0);
      };
      addPart(['minor_cut', 'sprain_or_faint', 'walking_wounded', 'stretcher_case', 'cardiac_arrest'], intro.casualties, -142);
      addPart(['cycle_responder', 'tent_simple', 'rrv_car', 'tent_marquee', 'ambulance'], intro.units, 48);

      // Full screen on the left (where the phone allows it), Let's go on the right
      makeFullScreenButton(this, -392, 238, 376, 72, 1, true);
      makeButton(this, 392, 238, 336, 72, WORDS.letsGo, 1).on('pointerdown', () => card.destroy());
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
    this.carePoints = this.map.startPoints ?? START_CARE_POINTS;   // STEP 19: levels can set their own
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
    if (this.map.opening && !this.skipIntro) this.openOpening();

    this.nameTag = null;   // STEP 23: the tag beside the first casualty of a new type
    this.nameTagShown = false;

    // STEP 19: begin the steps, if this map is a level
    this.step = null;
    this.levelTitle = null;
    this.stepNumber = -1;
    this.lossExplained = false;   // STEP 22: has the player been told what using up capacity means?
    this.pointsExplained = this.checkpoint !== null;   // ...and how care points are earned?
    if (this.checkpoint) {
      for (const [type, col, row] of this.checkpoint.towers) this.buildTower(type, col, row);
      this.carePoints = this.checkpoint.points;
      const start = this.map.steps.findIndex(step => step.name === this.checkpoint.step);
      this.stepNumber = start - 1;   // nextStep() adds 1
      this.updatePanel();
    }
    if (this.map.steps) this.startSteps();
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
  //  STEP 19: the steps of a level (see LEVELS for what a step can have)
  // ---------------------------------------------------------
  startSteps() {
    // A drawing layer for the flashing outlines
    this.stepGlow = this.add.graphics().setDepth(36);

    // The message strip, along the bottom row of the map
    const width = this.mapWidth - 16, height = TILE - 6;
    const x = this.mapWidth / 2, y = this.mapHeight - TILE / 2;
    this.strip = this.add.rectangle(x, y, width, height, 0x1e2a24, 0.96)
      .setStrokeStyle(3, 0xffd54f, 0.9).setDepth(30).setInteractive();
    this.stripWords = this.add.text(x - width / 2 + 20, y, '', { ...CARD_WORDS, fontSize: '23px', lineSpacing: 4 })
      .setOrigin(0, 0.5).setDepth(31);

    // STEP 22: a level's title, at the top until the first unit is deployed
    this.levelTitle = !this.checkpoint
      ? this.add.text(this.mapWidth / 2, TILE / 2, this.map.name, {
        fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#ffffff', stroke: '#1e2a24', strokeThickness: 7,
      }).setOrigin(0.5).setDepth(20)
      : null;

    // The few words beside whatever is flashing
    this.stepLabel = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#1e2a24',
      backgroundColor: '#ffd54f', padding: { x: 12, y: 8 },
      wordWrap: { width: 370 },
    }).setOrigin(1, 0.5).setDepth(36).setVisible(false);

    this.nextStep();
  }

  // Move on to the next step and show its message
  nextStep() {
    this.stepNumber++;
    this.step = this.map.steps[this.stepNumber];
    const step = this.step;
    this.messageText.setVisible(false);   // such as "Tap again to deploy"
    this.strip.setVisible(step.say !== undefined);
    this.stripWords.setText(step.say ? this.map.words[step.say] : '');
    this.stripWords.setFontSize(this.stripWords.text.includes('\n') ? 20 : 23);   // two lines need smaller words
    if (this.levelTitle && this.towers.length > 0) this.levelTitle.setVisible(false);
    this.stepLabel.setText(step.label ? this.map.words[step.label] : '');
    this.stepStarted = this.time.now;
    this.refreshStartButtonVisible();
    if (step.startWave) this.startWaveNow();
  }

  // How long this step has been going on
  secondsInStep() {
    return (this.time.now - this.stepStarted) / 1000;
  }

  // STEP 23: the placed towers in the order that casualties walk past them
  towersAlongRoute() {
    // How far along the route is the point nearest to this tower?
    const place = tower => {
      let nearest = Infinity, far = 0, walked = 0;
      const route = this.map.routes[0].map(tileCentre);
      for (let i = 1; i < route.length; i++) {
        const line = new Phaser.Geom.Line(route[i - 1].x, route[i - 1].y, route[i].x, route[i].y);
        for (const point of line.getPoints(0, TILE / 2)) {
          const distance = Phaser.Math.Distance.BetweenPoints(point, tower);
          if (distance < nearest) {
            nearest = distance;
            far = walked + Phaser.Math.Distance.BetweenPoints(point, route[i - 1]);
          }
        }
        walked += Phaser.Geom.Line.Length(line);
      }
      return far;
    };
    return [...this.towers].sort((a, b) => place(a) - place(b));
  }

  frontUnit() { return this.towersAlongRoute()[0]; }        // nearest the entrance
  backUnit()  { return this.towersAlongRoute().at(-1); }    // nearest the ED

  // Called every frame: has the player done what this step asks for?
  updateSteps() {
    if (this.step.until && this.step.until(this)) this.nextStep();

    // Flash whatever the step points to, by going from bright to faint and back
    const g = this.stepGlow;
    g.clear();
    const swing = (Math.sin(this.time.now / 180) + 1) / 2;   // between 0 and 1
    const targets = this.stepTargets();
    this.placeStepLabel(targets[0]);
    for (const box of targets) {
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

  // Has the player picked a different unit from the one this step is about?
  wrongUnitPicked() {
    const type = this.step.build;
    return type !== undefined && type !== 'any' && this.selectedTower !== type;
  }

  // Put the step's few words to the left of what is flashing, or to the right if there is no room
  placeStepLabel(box) {
    const label = this.stepLabel;
    label.setVisible(this.step.label !== undefined && box !== undefined && !this.wrongUnitPicked());
    if (!label.visible) return;
    const inPanel = box.x >= this.mapWidth;       // leave room for the arrow beside the panel
    const gap = inPanel ? 42 : 14;
    const fitsOnLeft = box.x - gap - label.width > 4;
    label.setOrigin(fitsOnLeft ? 1 : 0, 0.5)
      .setPosition(fitsOnLeft ? box.x - gap : box.x + box.width + gap, box.y + box.height / 2);
  }

  // The boxes to flash for this step, as a list of { x, y, width, height }
  stepTargets() {
    const point = this.step.point;
    if (this.wrongUnitPicked()) return [this.menuButtons.find(b => b.type === this.step.build).box.getBounds()];
    if (!point || (this.step.pointUntil && this.step.pointUntil(this))) return [];
    // Squares on the map: [column, row], or [column, row, width, height] for a bigger area
    if (point.squares) {
      // (a square stops flashing once it has a tower)
      return point.squares.filter(([col, row]) => !this.towerAt(col, row)).map(([col, row, w = 1, h = 1]) =>
        ({ x: col * TILE, y: row * TILE, width: w * TILE, height: h * TILE }));
    }
    // Something else, by name. getBounds() gives back the box it covers on the screen.
    const name = point.panel;
    if (name === 'backUnit') return [this.backUnit().getBounds()];
    if (name === 'done') return [this.doneBox.getBounds()];
    const mode = this.targetButtons.find(b => b.mode === name);
    // If the player opened another unit's menu, point to the right unit again
    if (name === 'frontUnit' || (mode && this.openTower !== this.frontUnit())) return [this.frontUnit().getBounds()];
    if (mode) return [mode.box.getBounds()];
    return [this.menuButtons.find(b => b.type === name).box.getBounds()];
  }

  // Why this step won't let the player build here yet, or null if it will
  whyNotInStep(col, row) {
    const step = this.step;
    const words = WORDS.nudges;
    if (!step.build) return words.tapFlashing;
    if (this.wrongUnitPicked()) return words.pickFirst;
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
      if (colours.roof) drawRoof(this, col * TILE + 6, row * TILE + 6, w * TILE - 12, h * TILE - 12, colours.roof);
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

    // STEP 19: Pause, then the speed button (STEP 24), then the full-screen button. Phones
    // that can't do full screen (such as iPhones) get wider buttons instead.
    const canFillScreen = this.scale.fullscreen.available;
    const pauseWidth = canFillScreen ? 80 : 110;
    const speedWidth = canFillScreen ? 52 : 80;
    makeButton(this, left + 6 + pauseWidth / 2, 28, pauseWidth, 44, 'Pause', 20, 20)
      .on('pointerdown', () => this.openPause());
    this.createSpeedButton(left + 6 + pauseWidth + 6 + speedWidth / 2, 28, speedWidth, 44);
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

  // STEP 24: the speed button, with two arrows on it. A tap switches between normal
  // and double speed. It is lit up in yellow while the game runs at double speed.
  // startNextWave() switches it off, so the break between waves is always at normal speed.
  createSpeedButton(x, y, width, height) {
    const box = this.add.rectangle(x, y, width, height).setDepth(20).setInteractive();
    const arrows = this.add.graphics({ x, y }).setDepth(21);
    this.setDoubleSpeed = on => {
      this.doubleSpeed = on;
      box.setFillStyle(on ? 0xffd54f : 0x1b3a2a, on ? 1 : 0.95).setStrokeStyle(2, 0xffffff, 0.8);
      arrows.clear().fillStyle(on ? 0x1e2a24 : 0xffffff, 1);
      for (const start of [-14, 1]) arrows.fillTriangle(start, -11, start, 11, start + 13, 0);
    };
    this.setDoubleSpeed(false);
    box.on('pointerdown', () => this.setDoubleSpeed(!this.doubleSpeed));
  }

  // One button per tower, stacked in the panel, cheapest first
  createTowerMenu(left, top) {
    this.menuButtons = [];
    // STEP 18: slightly shorter buttons if the "Start wave" button has to fit below them
    const short = this.hasStartButton();
    const width = PANEL_WIDTH - 12, height = short ? 65 : 80, gap = 6;
    const types = [...(this.map.towers || Object.keys(TOWER_TYPES))];   // STEP 19: levels offer fewer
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
    return this.mode.placeBetweenWavesOnly === true || this.map.steps !== undefined;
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

  // The "Start wave" button hides behind a placed tower's menu, and in a level's steps that don't use it
  refreshStartButtonVisible() {
    if (!this.startBox) return;
    const wanted = !this.map.steps || (this.step && this.step.startButton === true);
    this.startBox.setVisible(wanted && !this.openTower);
    this.startLabel.setVisible(this.startBox.visible);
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
    this.refreshStartButtonVisible();   // STEP 18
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
    this.setDoubleSpeed(false);   // STEP 24
    this.waveNumber++;
    const wave = this.waves[this.waveNumber - 1];
    this.spawnQueue = [...wave.list];   // a copy of who is still to come
    this.spawnGap = wave.gap;
    // Countdown before the first one ("??" means "or, if that is missing, use...")
    this.spawnTimer = wave.countdown ?? SECONDS_BEFORE_WAVE;
    this.waveStarted = false;
    // STEP 18: in Remote Medic there is no countdown: the wave waits for the player
    this.waitingToStart = this.mode.placeBetweenWavesOnly === true;
    if (this.map.steps) this.waitingToStart = true;   // STEP 19: a level's steps start the waves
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
      this.spawnTimer += this.spawnGap;   // "+=" for the same reason as in updateTower()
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

  // Flash a frame around one of the numbers in the side panel
  flashNumber(text, colour) {
    const box = text.getBounds();
    const flash = this.add.rectangle(box.centerX, box.centerY, box.width + 12, box.height + 6)
      .setStrokeStyle(4, colour).setDepth(36);
    this.tweens.add({ targets: flash, alpha: 0, duration: 250, yoyo: true, repeat: 2, onComplete: () => flash.destroy() });
  }

  // Somebody was fully treated: a green "+" floats up where they were.
  // (STEP 22: in a level it says how many care points they earned, and the first time
  // in Level 1 it says so in words, for longer, and flashes the number in the side panel)
  showReward(patient) {
    const explain = this.map.words && this.map.words.carePoints && !this.pointsExplained;
    const plus = this.add.text(patient.x, patient.y - 20, '+' + (this.map.steps ? patient.reward : ''), {
      fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#1a9e3a',
    }).setOrigin(0.5).setDepth(11);
    if (explain) {
      this.pointsExplained = true;
      plus.setText('+' + patient.reward + ' ' + this.map.words.carePoints).setColor('#ffffff').setStroke('#14682a', 8);
      this.flashNumber(this.careText, 0xffd54f);
    }
    this.tweens.add({
      targets: plus, y: plus.y - 40, alpha: 0, delay: explain ? 1500 : 0, duration: 700,
      onComplete: () => plus.destroy(),
    });
  }

  // Somebody reached the ED and still needed treatment: flash the number in the side panel
  // and show how much was lost. The first time, explain it too.
  showLoss(lost) {
    this.flashNumber(this.edText, 0xff5252);
    const door = tileCentre([this.map.hospital.col, this.map.hospital.row]);
    const minus = this.add.text(door.x, door.y - 40, '-' + lost, {
      fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#ffffff', stroke: '#b71c1c', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(36);
    this.tweens.add({ targets: minus, y: minus.y - 40, alpha: 0, delay: 500, duration: 900, onComplete: () => minus.destroy() });
    if (!this.lossExplained && this.map.words.loss) this.showMessage(this.map.words.loss, true, 5000);
    this.lossExplained = true;
  }

  // The card after a win: the stars pop up one after another.
  // STEP 24: the events have it too, and the result is saved.
  openStars() {
    const words = WORDS.levels;
    const earned = starsFor(this.mapKey, this.edCapacity);
    const bestBefore = progress.best[this.mapKey];   // undefined if this is the first win
    const nextMap = PLAY_ORDER[PLAY_ORDER.indexOf(this.mapKey) + 1];
    const nextWasOpen = !nextMap || progress.isOpen(nextMap);
    progress.recordWin(this.mapKey, this.edCapacity);

    const card = openCard(this, 860, 480, () => {
      this.add.text(0, -186, words.won, { ...CARD_TITLE, fontSize: '46px' }).setOrigin(0.5);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 150, y = i === 1 ? -78 : -62;
        this.add.star(x, y, 5, 27, 62, 0x3a4a42).setStrokeStyle(3, 0x55665d);   // the empty place
        if (i < earned) this.popStar(this.add.star(x, y, 5, 27, 62, 0xffd54f).setStrokeStyle(4, 0xfff3c4), 300 + i * 450);
      }
      const best = bestBefore === undefined ? '' : '   •   ' + words.bestBefore + bestBefore;
      this.add.text(0, 34, words.capacityLeft + this.edCapacity + best, { ...CARD_WORDS, fontSize: '28px', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.add.text(0, 72, words.starsMean, { ...CARD_WORDS, fontSize: '23px' }).setOrigin(0.5);
      // A level has a whole card for what it unlocks. An event only needs a line.
      const level = this.map.steps !== undefined;
      if (!level && !nextWasOpen) {
        this.add.text(0, 108, words.unlocked + ALL_MAPS[nextMap].name + '!', { ...CARD_TITLE, fontSize: '26px' }).setOrigin(0.5);
      }
      makeButton(this, -170, 178, 300, 76, words.playAgain, 1).on('pointerdown', () => this.playAgain(level));
      const next = makeButton(this, 170, 178, 300, 76, level ? WORDS.next : words.chooseMap, 1).setFillStyle(0x2e7d4f);
      next.on('pointerdown', () => {
        if (!level) { this.scene.start('ChooseMapScene'); return; }
        card.destroy();
        this.openUnlocked();
      });
    });
    this.burstOfCrosses(card, earned);
  }

  // The "Unlocked!" card (see "unlocks" in LEVELS for what it can show)
  openUnlocked() {
    const levels = Object.keys(LEVELS);
    const nextKey = levels[levels.indexOf(this.mapKey) + 1];
    this.openUnlockCard(this.map.words, this.map.unlocks, nextKey ? WORDS.levels.tryItOut : WORDS.levels.chooseMap, () => {
      if (nextKey) this.scene.start('MapScene', { mapKey: nextKey });
      else this.scene.start('ChooseMapScene');
    });
  }

  // The card before the first level: the first unit and the first casualty type.
  // The game waits until it is closed, as it does for a mode's intro.
  openOpening() {
    this.introOpen = true;
    this.introCard = this.openUnlockCard(this.map.words.opening, this.map.opening, WORDS.levels.tryItOut,
      () => this.closeIntro());
  }

  // Draw an "Unlocked!" card. "unlocks" says what is on it (see LEVELS), and
  // "whenTapped" is what its button does.
  openUnlockCard(words, unlocks, buttonWords, whenTapped) {
    const { picture, ground = [], casualty, choices, maps } = unlocks;
    return openCard(this, 1000, 560, () => {
      this.add.text(0, -236, words.unlockedTitle, { ...CARD_TITLE, fontSize: '42px' }).setOrigin(0.5);
      if (maps) {
        // The five event maps, side by side. Any that are still locked have a corner padlock.
        EVENT_ORDER.forEach((key, i) => {
          const map = MAPS[key], x = (i - 2) * 190;
          this.drawSmallMap(map, x - 84, -186, 168);
          if (!progress.isOpen(key)) drawCornerLock(this, x + 84, -186);
          this.add.text(x, -72, map.name, { ...CARD_WORDS, fontSize: '20px', fontStyle: 'bold' }).setOrigin(0.5);
        });
      } else {
        [[-420, -110, 30], [-350, -180, 20], [-450, -30, 18], [420, -110, 30], [350, -180, 20], [450, -30, 18]]
          .forEach(([x, y, size], i) =>
            this.popStar(this.add.star(x, y, 5, size * 0.45, size, 0xffd54f), 200 + i * 120));
      }
      if (picture) {
        this.add.circle(-170, -108, 88, 0x2e7d4f).setStrokeStyle(5, 0xffd54f);
        this.popStar(this.add.image(-170, -108, picture).setDisplaySize(140, 140), 0);
      }
      ground.forEach((name, i) => {
        const x = 40 + i * 140;
        this.add.image(x, -122, name).setDisplaySize(110, 110);
        this.add.rectangle(x, -122, 110, 110).setStrokeStyle(3, 0xffffff, 0.8);
        this.add.text(x, -58, words.unlockedGround[i], { ...CARD_WORDS, fontSize: '22px', fontStyle: 'bold' }).setOrigin(0.5, 0);
      });
      if (choices) {
        // The five answers to "who does it treat first?"
        Object.keys(TARGET_MODES).forEach((mode, i) => {
          const y = -186 + i * 39;
          this.add.rectangle(60, y, 220, 34, 0x0f1512)
            .setStrokeStyle(mode === 'weakest' ? 4 : 1, mode === 'weakest' ? 0xffd54f : 0xffffff, 0.9);
          this.add.text(60, y, TARGET_MODES[mode].name, { ...CARD_WORDS, fontSize: '20px', fontStyle: 'bold' }).setOrigin(0.5);
        });
      }
      if (words.unlockedWords) {
        this.add.text(0, casualty ? 14 : 58, words.unlockedWords, {
          ...CARD_WORDS, fontSize: '29px', align: 'center', wordWrap: { width: 900 },
        }).setOrigin(0.5);
      }
      if (casualty) {
        // The next casualty type: its disc, its name and a few words, in a strip of its own
        const y = maps ? 30 : 100;
        this.add.rectangle(0, y, 900, 92, 0x0f1512).setStrokeStyle(2, 0xffffff, 0.5);
        this.popStar(this.add.image(-394, y, casualty).setDisplaySize(72, 72), 900);
        this.add.text(-340, y, WORDS.levels.newCasualty + WORDS.casualties[casualty] + '\n' + words.unlockedCasualty, {
          ...CARD_WORDS, fontSize: '24px', lineSpacing: 6, wordWrap: { width: 770 },
        }).setOrigin(0, 0.5);
      }
      makeButton(this, 0, 216, 320, 76, buttonWords, 1).setFillStyle(0x2e7d4f).on('pointerdown', whenTapped);
    });
  }

  // A small drawing of a map: one coloured square for each of its letters.
  drawSmallMap(map, left, top, width) {
    const colours = { P: 0x8aa2a8, S: 0xa8dcf5, W: 0x4aa8d8, H: 0xffffff, B: 0x1e7a46,
                      R: 0xb97a3d, N: 0xb97a3d, r: 0xe2cf9a, n: 0xe2cf9a };
    const size = width / map.grid[0].length;
    const picture = this.add.graphics();
    map.grid.forEach((line, row) => [...line].forEach((letter, col) => {
      picture.fillStyle(colours[letter] ?? 0x2ecc71, 1).fillRect(left + col * size, top + row * size, size + 0.5, size + 0.5);
    }));
    picture.lineStyle(3, 0xffffff, 0.8).strokeRect(left, top, width, map.grid.length * size);
  }

  // Make something pop up from nothing, after a wait in milliseconds
  popStar(thing, wait) {
    const { scaleX, scaleY } = thing;
    thing.setScale(0);
    this.tweens.add({ targets: thing, scaleX, scaleY, delay: wait, duration: 380, ease: 'Back.easeOut' });
  }

  // Small green crosses that fly out from the middle of the stars card
  burstOfCrosses(card, stars) {
    for (let i = 0; i < stars * (this.map.bigFinish ? 16 : 8); i++) {
      const angle = Math.random() * 2 * Math.PI, far = 180 + Math.random() * 260;
      const cross = this.add.text(0, -70, '+', { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#4cd07d' })
        .setOrigin(0.5).setAlpha(0);
      card.add(cross);
      this.tweens.add({
        targets: cross, x: Math.cos(angle) * far, y: -70 + Math.sin(angle) * far * 0.6,
        alpha: { from: 1, to: 0 }, delay: 300 + (i % stars) * 450, duration: 1100, ease: 'Quad.easeOut',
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
    const level = this.map.steps !== undefined;   // STEP 22
    if (level) {
      this.stepGlow.clear();
      for (const thing of [this.strip, this.stripWords, this.stepLabel]) thing.setVisible(false);
    }
    // STEP 24: stars and unlocking belong to the normal mode. The hard modes keep their own last words.
    if (won && this.modeKey === 'normal') {
      this.openStars();
      return;
    }
    const colour = won ? 0x1b5e20 : 0xb71c1c;
    const cx = this.mapWidth / 2, cy = this.mapHeight / 2;
    this.add.rectangle(cx, cy, 560, 280, colour, 0.95).setDepth(30).setInteractive();
    this.add.text(cx, cy - 95, won ? 'All waves cleared!' : 'ED overwhelmed', {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(31);
    // STEP 18: a last word about the mode, if it has one. A level has a hint for the next try.
    const lastWords = level ? this.map.words.lost || WORDS.levels.lost
                            : (won ? this.mode.wonWords : this.mode.lostWords);
    if (lastWords) {
      this.add.text(cx, cy - 22, lastWords, {
        fontFamily: FONT, fontSize: level ? '26px' : '20px', color: '#ffffff', align: 'center',
        wordWrap: { width: 540 },
      }).setOrigin(0.5).setDepth(31);
    }
    const again = makeButton(this, cx - 130, cy + 65, 230, 70, level ? WORDS.tryAgain : 'Play again', 32);
    const choose = makeButton(this, cx + 130, cy + 65, 230, 70, 'Choose map', 32);
    again.on('pointerdown', () => this.playAgain(level));   // a level skips its instructions the second time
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

    // STEP 23: the first one of a new type gets a name tag for a few seconds
    if (type === this.map.newCasualty && !this.nameTagShown) {
      this.nameTagShown = true;
      const tag = this.add.text(0, 0, WORDS.casualties[type], {
        fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#1e2a24',
        backgroundColor: '#ffd54f', padding: { x: 10, y: 5 },
      }).setOrigin(0.5, 0).setDepth(12);
      this.nameTag = { tag, casualty, secondsLeft: 7 };
    }
  }

  // Keep the name tag just below its casualty, and take it away when its time is up
  updateNameTag(seconds) {
    if (!this.nameTag) return;
    const { tag, casualty } = this.nameTag;
    this.nameTag.secondsLeft -= seconds;
    if (this.nameTag.secondsLeft <= 0 || casualty.healed || casualty.reachedED) {
      tag.destroy();
      this.nameTag = null;
      return;
    }
    tag.setPosition(Math.max(casualty.x, tag.width / 2 + 6), casualty.y + 32);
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
    const notYet = this.step && this.whyNotInStep(col, row);   // STEP 19
    if (notYet) return notYet;
    // In a level, the bottom row is where the messages go
    if (this.map.steps && row === this.rows - 1) return WORDS.nudges.messageRow;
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
        (this.step && !this.step.build) ||   // STEP 19: a step that isn't about building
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
    if (this.levelTitle) this.levelTitle.setVisible(false);   // STEP 23: the message goes in the same place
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

  // STEP 19: the levels always show every tower's range circle. On the other maps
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
    // Ready, but on a tea break (STEP 18) or with nobody to treat: the unit just waits.
    // Setting the clock to 0 stops it from saving up time for a burst of treatments later.
    if (tower.onBreak) {
      tower.cooldown = 0;
      return;
    }

    // Find everyone within range who still needs treatment
    // (someone who has just reached the ED is the hospital's patient now)
    const inRange = this.casualties.filter(c =>
      !c.healed && !c.reachedED &&
      distanceToTower(tower, c) <= tower.info.range
    );
    if (inRange.length === 0) {
      tower.cooldown = 0;
      return;
    }

    // STEP 8: the tower's targeting mode decides who is treated
    const patient = choosePatient(tower, inRange);
    patient.healthNeeded -= tower.info.healPerHit * this.factor('healingPower');   // STEP 11
    patient.untreatedFor = 0;   // the leak clock starts again
    // "+=" carries over the moment since the unit was ready. With "=" that time would be
    // lost, and slow phones lose more of it, so their units would treat people less often.
    tower.cooldown += tower.info.secondsPerHit;

    // Remember the beam for a moment so we can draw it
    patient.beamTime = 0.15;
    patient.beamFrom = tower;

    if (patient.healthNeeded <= 0) {
      patient.healed = true;
      this.carePoints += patient.reward;   // earn care points
      this.showReward(patient);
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
    // STEP 24: at double speed we play the same moment's worth twice. Doubling "delta"
    // instead would make everyone move in bigger jumps, and could change who gets treated.
    this.playOn(delta / 1000);
    if (this.doubleSpeed) this.playOn(delta / 1000);
  }

  // Move the whole game on by this many seconds
  playOn(seconds) {
    if (this.gameOver) return;   // everything stops when the game ends
    if (this.introOpen) return;  // STEP 18: nothing starts until the intro is closed
    if (this.pauseCard) return;  // STEP 19

    // STEP 19: a level stands still while the player reads or builds
    if (this.step) {
      this.updateSteps();
      if (!this.step.run) return;
    }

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
        if (this.map.steps && lost > 0) this.showLoss(lost);   // STEP 22
        this.cameras.main.shake(150, 0.004);   // a little shake so you notice
      }
    }

    this.updateNameTag(seconds);   // STEP 23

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
