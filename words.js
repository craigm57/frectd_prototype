// =============================================================
//  All the words for the intro, the instructions, the pause card and the tutorials.
//
//  To change something the player reads, change the text between the quote marks.
//  Leave the names on the left (such as "welcome:") alone: the game looks them up.
//  \n starts a new line. Write \' for an apostrophe.
//  Tutorial messages have room for about three lines, or 210 letters.
// =============================================================

const WORDS = {
  gameName: 'ED Defence',
  tagline: 'Protect your A&E Dept!',

  // The two cards shown when the game opens
  intro: [
    {
      title: 'A busy weekend',
      words: 'There\'s a festival, a fun run and a triathlon in town, and people are getting ' +
             'hurt at all of them.\n\n' +
             'They\'re all heading for the same place: the Emergency Department (ED) at your ' +
             'local hospital. You may know it as A&E.',
    },
    {
      title: 'Your job',
      words: 'You\'re in charge of the medical cover. Place first aid tents, cycle responders, ' +
             'cars and ambulances along the route, and treat people before they reach the ED.\n\n' +
             'If too many arrive untreated, the ED will be overwhelmed.',
    },
  ],

  // The "How to play" card
  howToPlay: {
    title: 'How to play',
    rules: [
      'Pick a tower in the side panel, then tap a square to see its reach. Tap again to build it.',
      'Towers treat anyone inside their circle. The red bar shows how much treatment a person still needs.',
      'Treating someone fully earns care points. Spend them on more towers.',
      'Anyone who reaches the ED uses up capacity: the more treatment they still need, the more they use. At 0, you lose.',
      'Tap a tower you\'ve built to see its circle and choose who it treats first.',
    ],
    casualtiesTitle: 'Least to most treatment needed',
    casualtiesNote: 'The last two get worse again when nobody is treating them.',
    groundTitle: 'Where towers can go',
    grass: 'Grass: every tower',
    rough: 'Rough ground: RRV and cycle',
    narrow: 'Narrow ground, with boulders: cycle only',
  },

  startScreen: {
    tutorials: 'Learn to play',
    maps: 'Choose an event',
    modes: 'Normal too easy? Pick a hard mode first, then an event.',
  },

  pause: {
    title: 'Paused',
    carryOn: 'Carry on',
    howToPlay: 'How to play',
    startAgain: 'Start again',
    leave: 'Leave this map',
  },

  // What the tutorials say when the player taps something else
  tutorialNudges: {
    readFirst: 'Read the message first, then tap its button',
    watch: 'Just watch for now',
    flashingSquare: 'Tap a flashing square',
    tapFlashing: 'Tap what\'s flashing first',
    pickFirst: 'Pick the flashing tower in the side panel first',
  },

  basic: {
    name: 'Basic Tutorial',
    place: 'School sports day',
    welcome: 'Welcome to the school sports day! Anyone who gets hurt walks along this path to the ED. ' +
             'Your job is to treat them on the way.',
    tapSquare: 'You\'ll need a first aid tent. Tap the flashing square to see how far a tent can reach.',
    tapAgain: 'The circle shows its reach. Tap the same square again to build the tent.',
    carePoints: 'The tent cost 50 care points. This is how many you have left.',
    firstWave: 'Here come three people with minor cuts. The red bars show how much treatment they need. ' +
               'Your tent treats them by itself.',
    earned: 'Well done! Everyone you treat earns you care points. People with worse injuries earn you more.',
    keepWatching: 'Two more to go.',
    edCapacity: 'This is the ED\'s capacity. Anyone who arrives still needing treatment uses some of it up. ' +
                'If it reaches 0, you lose.',
    secondTent: 'The next group is bigger. Build a second tent here, to treat anyone the first one misses.',
    lastWave: 'Now watch your two tents work together.',
    done: 'You can build towers, earn care points and protect the ED.',
  },

  intermediate: {
    name: 'Intermediate Tutorial',
    place: 'Woodland walk',
    welcome: 'Today you\'re covering a walk in the woods. A tent needs open grass, and there isn\'t much of it here.',
    pickCycle: 'A cycle responder can go anywhere a tent can, and many places it can\'t. Tap it to pick it.',
    narrow: 'The boulders mark narrow ground, where only a cycle fits. Build one on each flashing square, with two taps.',
    firstWave: 'Cycle responders are cheap, but each one works alone. That makes them slower than a tent.',
    pickRrv: 'Next, a Rapid Response Vehicle (RRV). It works as fast as a tent, but can go on rough ground too. Tap it to pick it.',
    rough: 'This is rough ground. The path bends round it, so people stay in reach for longer. ' +
           'Build your RRV on a flashing square.',
    secondWave: 'The walking wounded have orange discs. They\'re on their feet, but need more treatment than you might think.',
    ownChoice: 'Now it\'s your turn to choose. Pick any tower you can afford and build it. ' +
               'Green means it can go there, red means it can\'t.',
    ready: 'Build more if you like. When you\'re ready, start the last wave.',
    lastWave: 'This is the biggest group yet. You can still build while they walk.',
    done: 'You know which towers can go where. Bends are often the best places.',
  },

  advanced: {
    name: 'Advanced Tutorial',
    place: 'Town marathon',
    welcome: 'It\'s marathon day, and you have all five towers. You also have more care points than usual.',
    pickAmbulance: 'An ambulance costs the most, but it has a crew of three, treats fast and reaches furthest. Tap it to pick it.',
    buildAmbulance: 'Between two parts of the path, it can reach people twice. Build it on the flashing square.',
    firstWave: 'Look out for the stretcher case, on the red rectangle. It needs five times as much treatment as a ' +
               'minor cut, and gets worse when nobody is treating it.',
    pickTent: 'You\'ve earned enough for a tent. Tap it to pick it.',
    buildTent: 'Build it further along the path, to treat anyone the ambulance misses.',
    tapTower: 'At the moment, both towers start with whoever is nearest the ED. They\'ll do better with different jobs. ' +
              'Tap your ambulance.',
    chooseWeakest: 'Now tap Weakest, so the ambulance starts with whoever needs the most treatment.',
    tapDone: 'Tap Done to go back to the towers. The tent can stay on First.',
    secondWave: 'Two stretcher cases are coming in a crowd. The ambulance goes to them first, and the tent treats the others.',
    tradeOff: 'If you can\'t treat everyone, letting a minor cut through uses up much less of the ED\'s capacity ' +
              'than letting a stretcher case through.',
    ownChoice: 'Now build another tower to help. You can tap it afterwards to choose who it treats first.',
    ready: 'Build more or change who your towers treat first. When you\'re ready, start the last wave.',
    lastWave: 'This is the last group. You can still build while they walk.',
    done: 'You\'re ready for a real event. Watch out for cardiac arrests: they need more treatment than anyone.',
  },

  tutorialDone: ' complete!',      // comes after the tutorial's name
  tutorialLost: 'Never mind. Have another go.',
  nextTutorial: 'Next tutorial',
  startLastWave: 'Start wave',
  next: 'Next',
  skip: 'Skip',
  letsGo: 'Let\'s go',
  close: 'Close',
};
