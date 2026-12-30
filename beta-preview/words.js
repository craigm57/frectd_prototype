// =============================================================
//  All the words for the intro, the instructions, the pause card and the levels.
//
//  To change something the player reads, change the text between the quote marks.
//  Leave the names on the left (such as "welcome:") alone: the game looks them up.
//  \n starts a new line. Write \' for an apostrophe.
//  Level messages have room for one line, or about 75 letters.
// =============================================================

const WORDS = {
  gameName: 'ED Defence',
  tagline: 'Protect your A&E Dept!',

  // The card shown when the game opens. The casualties' pictures go above the
  // first words and the units' pictures above the second (up to three lines each).
  intro: {
    title: 'A game with a hint of reality',
    casualties: 'People are getting hurt at festivals, fun runs and other events. And they\'re all heading ' +
                'straight to A&E - your local hospital\'s Emergency Department (ED)!',
    units: 'As a pre-hospital medical provider, you need to deploy your first aid units along the route ' +
           'and treat the casualties to stop your ED being overwhelmed!',
  },

  // The "How to play" card
  howToPlay: {
    title: 'How to play',
    // Two lines each: there is room for about 110 letters
    rules: [
      'Tap a unit in the side panel to select it, then tap a terrain square to see the unit\'s reach circle.',
      'Tap again to confirm and deploy the unit.',
      'Casualties walk along the path towards the ED. Their red bar shows how much treatment they still need.',
      'When passing within reach of a unit, the casualty can receive treatment.',
      'A fully treated casualty earns care points. Spend care points on more units.',
      'When a casualty reaches ED, the ED finishes treating them. This uses up ED capacity.',
      'When ED capacity reaches 0, the game is lost.',
    ],
    advancedTitle: 'Advanced:',   // in italics, before the last line
    advanced: 'Tap a deployed unit to display and change its treatment priority in the side panel.',

    // The three lists. Each line is a name, then a few words (two lines, about 45 letters).
    unitsTitle: 'Units',
    units: {
      tent_simple: ['Tent', 'Good all-rounder'],
      cycle_responder: ['CRU', 'Slowest, but fits on narrow ground'],
      rrv_car: ['RRV', 'Treats well, can use rough ground'],
      tent_marquee: ['Marquee', 'Treats twice as fast as a tent, shorter reach'],
      ambulance: ['Ambulance', 'Treats the fastest, reaches the furthest'],
    },
    casualtiesTitle: 'Casualty types',
    casualties: {
      minor_cut: 'Fast, needing only a little treatment',
      sprain_or_faint: 'Slower, but needs more treatment',
      walking_wounded: 'May look fine, but isn\'t',
      stretcher_case: 'Gets worse if nobody treats them',
      cardiac_arrest: 'Most serious, needs constant treatment',
    },
    groundTitle: 'Terrain types',
    ground: {
      grass: ['Grass', 'Any unit'],
      rough_earth: ['Rough', 'RRV and CRU'],
      narrow_earth_corners: ['Narrow', 'CRU only'],
      tree: ['Tree', 'No units'],
      building: ['Building', 'No units'],
    },
  },

  startScreen: {
    events: 'Events',
    waves: ' waves',                   // comes after a number
    level: 'Level ',                   // comes before the level's number
    startHere: 'Start here',           // on the big button, before "Level 1"...
    next: 'Next',                      // ...and later before the next level to play
    locked: 'Still locked. Win the one before it first.',
    saved: 'Your progress is saved on this phone only.',
    notSaved: 'This browser can\'t save your progress.',
    unlockEverything: 'Unlock everything',
    useLocks: 'Use the locks again',   // takes the place of "Unlock everything" once it has been tapped
    reset: 'Reset progress',
    resetTitle: 'Reset your progress?',
    resetWords: 'All your stars will be lost,\nand you start again from Level 1.',
    resetNo: 'Keep my stars',
    resetYes: 'Reset',
    modes: 'If Normal mode is too easy, select a hard mode before you choose your map.',
  },

  pause: {
    title: 'Paused',
    carryOn: 'Carry on',
    howToPlay: 'How to play',
    startAgain: 'Start again',
    leave: 'Leave this map',
  },

  // What a level says when the player taps something else
  nudges: {
    onlySquare: 'Tap the flashing square',        // when only one square is flashing
    flashingSquare: 'Tap one of the flashing squares',
    tapFlashing: 'Tap what\'s flashing first',
    pickFirst: 'Pick the flashing unit in the side panel first',
    messageRow: 'Keep this row clear for messages',
  },

  // The names of the casualty types
  casualties: {
    minor_cut: 'Minor cut',
    sprain_or_faint: 'Sprain or faint',
    walking_wounded: 'Walking wounded',
    stretcher_case: 'Stretcher case',
    cardiac_arrest: 'Cardiac arrest',
  },

  // Said at the end of every level, and after winning an event
  levels: {
    won: 'ED protected!',
    capacityLeft: 'ED capacity left: ',
    bestBefore: 'Best before: ',       // comes before the player's earlier best
    unlocked: 'Unlocked: ',            // comes before the next event's name
    starsMean: 'The more ED capacity left, the more stars',
    playAgain: 'Play again',
    tryItOut: 'Try it out',
    chooseMap: 'Choose a map',         // after the last level, and after an event
    newCasualty: 'New casualty: ',     // comes before the casualty's name
    lost: 'Try more units, or different squares.',
  },

  level1: {
    name: 'Level 1: School sports day',
    // The card before the level begins
    opening: {
      unlockedTitle: 'Unlocked: First Aid Tent!',
      unlockedWords: 'A good all-rounder, but needs open grass.',
      unlockedGround: ['Grass'],
      unlockedCasualty: 'Fast, but needs only a little treatment.',
    },
    welcome: 'People are getting hurt at sports day. Treat them before they reach the ED!',
    tapHere: 'Tap here',
    tapAgain: 'Tap again to deploy',
    deployMore: 'Each person treated earns care points.\nWhen you have enough, spend them on a tent, wherever you like.',
    carePoints: 'care points',   // after "+3", the first time somebody is fully treated
    bigGroup: 'Last wave: a big group!',
    loss: 'Untreated injuries use up ED capacity',   // the first time somebody gets past
    unlockedTitle: 'Unlocked: Cycle Response Unit!',
    unlockedWords: 'Fits where tents can\'t: narrow and rough ground.',
    unlockedGround: ['Narrow', 'Rough'],
    unlockedCasualty: 'Slower, but needs more treatment.',
    lost: 'Try more tents, or different squares.',
  },

  level2: {
    name: 'Level 2: Cross-country run',
    welcome: 'Tents need open grass, and there isn\'t much here.',
    tapCycle: 'Tap the cycle',
    chooseOne: 'Choose one',
    lastWave: 'Last wave: a bigger group!',
    unlockedTitle: 'Unlocked: Rapid Response Vehicle!',
    unlockedWords: 'Treats as quickly as a tent, and can use rough ground.',
    unlockedGround: ['Rough'],
    unlockedCasualty: 'May look fine, but isn\'t.',
  },

  level3: {
    name: 'Level 3: Cross-country hills',
    tapRrv: 'New! Tap the RRV',
    chooseRough: 'Rough ground: choose one',
    lastWave: 'Last wave: everyone at once!',
    unlockedTitle: 'Unlocked: Ambulance!',
    unlockedWords: 'A crew of three: treats fastest and reaches furthest.',
    unlockedGround: ['Grass'],
    unlockedCasualty: 'Gets worse if nobody treats them.',
  },

  level4: {
    name: 'Level 4: Town marathon',
    tapAmbulance: 'New! Tap the ambulance',
    treatTwice: 'Place it between two stretches of path, and casualties walk within its reach twice.',
    lastWave: 'Last wave: three stretcher cases!',
    unlockedTitle: 'Unlocked: Marquee!',
    unlockedWords: 'Treats twice as fast as a tent, but can\'t reach as far.',
    unlockedGround: ['Grass'],
  },

  level5: {
    name: 'Level 5: Marathon finish',
    welcome: 'Big crowds today! The marquee is best on a tight bend.',
    lastWave: 'Last wave: the biggest crowd yet!',
    unlockedTitle: 'Unlocked: setting treatment priorities!',
    unlockedWords: 'Have some units focus on those who need most treatment.',
  },

  level6: {
    name: 'Level 6: Obstacle race',
    welcome: 'Stretcher cases are coming, in a crowd of minor cuts. Deploy two units.',
    tapUnit: 'Tap this unit',
    weakestMeans: 'Treats whoever needs most treatment',
    staysOnFirst: 'On First: catches anyone who gets past',
    lastWave: 'Last wave: the biggest yet. Good luck!',
    lost: 'Try other units, squares or priorities.',
    unlockedTitle: 'Unlocked: the first event, Festival!',
    unlockedCasualty: 'The most serious of all, and needs constant treatment.',
  },

  tryAgain: 'Try again',
  next: 'Next',
  letsGo: 'Let\'s go',
  close: 'Close',
};
