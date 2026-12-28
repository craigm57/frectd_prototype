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

  // The two cards shown when the game opens
  intro: [
    {
      title: 'A game with a hint of reality',
      words: 'Whether it\'s at a festival, fun run, triathlon or another event, people are getting hurt.\n\n' +
             'All of the casualties are heading for the same place: the Emergency Department (ED) at your ' +
             'local hospital (the A&E).',
    },
    {
      title: 'Pre-hospital care',
      words: 'You\'re a pre-hospital provider, and the medical cover you put in place will make a crucial ' +
             'difference. If too many people reach A&E untreated, its capacity will be used up - ' +
             '"ED overwhelmed!"\n\n' +
             'Treat the casualties before they reach ED by deploying first aid tents, cycle responders, ' +
             'response vehicles and ambulances along the route.',
    },
  ],

  // The "How to play" card
  howToPlay: {
    title: 'How to play',
    rules: [
      'Pick a unit in the side panel, then tap a square to see its reach. Tap again to deploy it.',
      'Units treat anyone inside their circle. The red bar shows how much treatment a person still needs.',
      'Treating someone fully earns care points. Spend these on more units.',
      'Anyone who reaches the ED uses up capacity: the more treatment they still need, the more they use. When ED capacity reaches 0, you lose.',
      'Tap a unit you\'ve deployed to see its range circle and select its treatment priority.',
    ],
    casualtiesTitle: 'Casualty types in order of severity',
    casualtiesNote: 'The two most severe types get worse again when nobody is treating them.',
    groundTitle: 'Where units can go',
    grass: 'Grass: Any unit',
    rough: 'Rough ground: RRV and cycle only',
    narrow: 'Narrow ground (with boulders): Cycle only',
  },

  startScreen: {
    levels: 'Start here',
    maps: 'Event maps',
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
  },

  // The names of the casualty types
  casualties: {
    minor_cut: 'Minor cut',
    sprain_or_faint: 'Sprain or faint',
    walking_wounded: 'Walking wounded',
    stretcher_case: 'Stretcher case',
    cardiac_arrest: 'Cardiac arrest',
  },

  // Said at the end of every level
  levels: {
    won: 'ED protected!',
    capacityLeft: 'ED capacity left: ',
    starsMean: 'The more ED capacity left, the more stars',
    playAgain: 'Play again',
    tryItOut: 'Try it out',
    chooseMap: 'Choose a map',         // after the last level
    newCasualty: 'New casualty: ',     // comes before the casualty's name
    lost: 'Try more units, or different squares.',
  },

  level1: {
    name: 'Level 1: School sports day',
    welcome: 'People are getting hurt at sports day. Treat them before they reach the ED!',
    tapHere: 'Tap here',
    tapAgain: 'Tap again to deploy',
    deployMore: 'More people are coming. Deploy tents wherever you like.',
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
    unlockedWords: 'As fast as a tent, and can use rough ground.',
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
    treatTwice: 'Between two stretches of path, it can treat people twice.',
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
    unlockedTitle: 'Unlocked: all the event maps!',
    unlockedCasualty: 'The most serious of all, and needs constant treatment.',
  },

  tryAgain: 'Try again',
  next: 'Next',
  skip: 'Skip',
  letsGo: 'Let\'s go',
  close: 'Close',
};
