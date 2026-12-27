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
    tutorials: 'Learn to play',
    maps: 'Choose a map',
    modes: 'If Normal mode is too easy, select a hard mode before you choose your map.',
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
    onlySquare: 'Tap the flashing square',        // when only one square is flashing
    flashingSquare: 'Tap one of the flashing squares',
    tapFlashing: 'Tap what\'s flashing first',
    pickFirst: 'Pick the flashing unit in the side panel first',
  },

  basic: {
    name: 'Basic Tutorial',
    place: 'School sports day',
    welcome: 'Welcome to the school sports day! Anyone who gets hurt walks along this path to the ' +
             'ED. Your job is to treat them on the way.',
    edCapacity: 'This is the ED\'s capacity. When a casualty arrives, the amount of treatment they ' +
                'still need is deducted from this. If it reaches 0, you lose.',
    nobody: 'There are no units yet, so nobody gets treated. Watch the ED\'s capacity in the side ' +
            'panel.',
    openingLost: 'Even minor cuts can overwhelm the ED when nobody treats them. Let\'s try again!',
    tapSquare: 'You\'ll need a first aid tent. Tap the flashing square to see how far a tent can ' +
               'reach.',
    tapAgain: 'The circle shows its reach. Tap the same square again to deploy the tent.',
    carePoints: 'That tent cost 50 care points. This is how many you have left.',
    firstWave: 'Here come three people with minor cuts. The red bars show how much treatment they ' +
               'need. Your tent treats them by itself.',
    earned: 'Well done! Everyone you fully treat earns you care points. People who had worse ' +
            'injuries earn you more.',
    keepWatching: 'Two more to go.',
    secondTent: 'Here comes the wave that overwhelmed the ED. Deploy a second tent here, to treat ' +
                'anyone the first one misses.',
    lastWave: 'Now watch your two tents work together.',
    done: 'You know how to deploy units, earn care points, and protect your ED!',
  },

  intermediate: {
    name: 'Intermediate Tutorial',
    place: 'Cross-country run',
    welcome: 'Today you\'re covering a cross-country run in the woods. A first aid tent needs open ' +
             'grass, and there isn\'t much of it here.',
    pickCycle: 'A cycle responder could wait on open grass but crucially it can also go many places ' +
               'where a tent can\'t. Tap it to select.',
    narrow: 'The boulders mark narrow ground, where only a cycle fits. Deploy your cycle responder ' +
            'on the flashing square, with two taps.',
    firstWave: 'Cycle responders are cheap, but each one works alone. That makes them slower than a ' +
               'tent.',
    pickRrv: 'Next, a Rapid Response Vehicle (RRV). This unit works as fast as a tent, but can go ' +
             'on rough ground too. Tap it to select.',
    rough: 'This is rough ground. At a corner location, the path bends round a unit, so people ' +
           'stay in reach for longer. Deploy your RRV on a flashing square.',
    secondWave: 'The walking wounded have orange discs. They\'re on their feet, but need more ' +
                'treatment than the casualties with minor cuts.',
    ownChoice: 'Now it\'s your turn to choose. Select any unit you can afford and deploy it. Green ' +
               'means it can go there, red means it can\'t. A unit near the ED can help anyone the ' +
               'others miss.',
    ready: 'The last wave brings a new type of casualty, with yellow discs: people with a sprain or who have fainted. ' +
           'They walk slowly. Deploy more units if you like, then start the wave.',
    lastWave: 'This is the biggest wave yet. Remember: You can continue to deploy units ' +
              'during a wave as you earn more care points.',
    done: 'You know which units can go where. Bends are often the best places.',
  },

  advanced: {
    name: 'Advanced Tutorial',
    place: 'Town marathon',
    welcome: 'It\'s the day of a marathon, and you have all five units available for your response. ' +
             'You also have more care points than usual.',
    pickAmbulance: 'An ambulance costs the most, but it has a crew of three, treats fast and ' +
                   'reaches furthest. Tap to select it.',
    buildAmbulance: 'Placed between two sections of the path, it can reach people twice. Deploy it ' +
                    'on the flashing square.',
    firstWave: 'Look out for the stretcher case, with a red rectangle background. They move more ' +
               'slowly, need much more treatment, and get worse when nobody is treating them.',
    pickTent: 'You\'ve earned enough for a tent. Tap it to pick it.',
    buildTent: 'Deploy it further along the path, to treat anyone the ambulance misses.',
    tapTower: 'By default, both units are prioritising whoever is first: the casualty nearest the ' +
              'ED. But different units might do better with different jobs. Tap your ambulance.',
    chooseWeakest: 'Now, in the side bar, select Weakest. The treatment priority for this ambulance ' +
                   'is now the casualty within its reach who needs the most treatment.',
    tapDone: 'Tap Done to go back to the units. Leave the tent on First: as the last unit before ' +
             'the ED, it finishes treating whoever is nearly there.',
    secondWave: 'Two stretcher cases are coming in a crowd of more minor casualties. The ambulance ' +
                'goes to them first, and the tent treats the others.',
    tradeOff: 'If you can\'t treat everyone, letting a minor cut through uses up much less of the ' +
              'ED\'s capacity than letting a stretcher case through.',
    ownChoice: 'Now deploy another unit to help. You can tap it afterwards to choose who it treats ' +
               'first.',
    ready: 'Deploy more units or change who your units treat first. When you\'re ready, start the last ' +
           'wave.',
    lastWave: 'This is the last group. You can still deploy units while they walk past.',
    done: 'You\'re familiar with all the resources you have and how to set their priorities. You\'re ' +
          'ready to play a full map. But watch out for the most severe casualty - the cardiac ' +
          'arrest.',
  },

  tutorialDone: ' complete!',      // comes after the tutorial's name
  tutorialLost: 'Never mind. Have another go.',
  nextTutorial: 'Next tutorial',
  tryAgain: 'Try again',
  startLastWave: 'Start wave',
  next: 'Next',
  skip: 'Skip',
  letsGo: 'Let\'s go',
  close: 'Close',
};
