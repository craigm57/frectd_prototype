// Checks every map and level, and says PASS or FAIL. See README.md.
//
//   node check.js                 the beta test page
//   node check.js --folder ..     another copy of the game
const path = require('path');
const { chromium } = require('playwright');
const { openGame } = require('./open-game');

const at = process.argv.indexOf('--folder');
const folder = path.resolve(__dirname, at > 0 ? process.argv[at + 1] : '../beta-preview');

// A way to win each level: the units to deploy, in order, as [type, column, row].
// Each one is deployed as soon as there are enough care points for it.
const PLANS = {
  level1: [['tent_simple', 6, 2], ['tent_simple', 8, 4], ['tent_simple', 6, 4]],
  level2: [['cycle_responder', 8, 2], ['cycle_responder', 10, 5], ['cycle_responder', 4, 4],
           ['tent_simple', 12, 3], ['tent_simple', 11, 5]],
  level3: [['rrv_car', 8, 2], ['cycle_responder', 5, 2], ['rrv_car', 9, 5],
           ['tent_simple', 13, 3], ['tent_simple', 13, 5]],
  level4: [['ambulance', 8, 2], ['rrv_car', 7, 4], ['cycle_responder', 4, 6], ['tent_simple', 4, 4],
           ['ambulance', 11, 4], ['tent_simple', 12, 4]],
  level5: [['tent_marquee', 8, 5], ['ambulance', 6, 4], ['rrv_car', 11, 5], ['tent_simple', 12, 3],
           ['rrv_car', 1, 3], ['cycle_responder', 8, 7], ['tent_simple', 13, 5]],
  level6: [['ambulance', 6, 3], ['tent_simple', 10, 5], ['tent_marquee', 7, 3], ['rrv_car', 5, 4],
           ['cycle_responder', 9, 7], ['tent_simple', 12, 5], ['tent_simple', 3, 3],
           ['tent_simple', 6, 1], ['cycle_responder', 2, 7]],
};

// ---------------------------------------------------------------
//  Everything in this function runs inside the browser, next to the game
// ---------------------------------------------------------------
function installCheck() {
  const levels = typeof LEVELS === 'undefined' ? {} : LEVELS;
  const all = { ...MAPS, ...levels };

  // Is this map drawn properly? Gives back a list of problems.
  function checkMap(key) {
    const map = all[key], grid = map.grid, problems = [];
    const letter = (col, row) => (grid[row] || '')[col];

    grid.forEach((line, row) => {
      if (line.length !== grid[0].length) problems.push(`row ${row} has ${line.length} squares, but row 0 has ${grid[0].length}`);
      for (const l of line) if (!GROUND_NAMES[l]) problems.push(`row ${row} has an unknown letter "${l}"`);
    });

    // Walk along each route, one square at a time
    const walked = new Set();
    map.routes.forEach((route, r) => {
      const [firstCol, firstRow] = route[0];
      if (letter(firstCol, firstRow) !== undefined) problems.push(`route ${r} should start just off the map`);
      for (let i = 1; i < route.length; i++) {
        let [col, row] = route[i - 1];
        const [toCol, toRow] = route[i];
        if (col !== toCol && row !== toRow) { problems.push(`route ${r} goes diagonally to ${toCol},${toRow}`); continue; }
        while (col !== toCol || row !== toRow) {
          col += Math.sign(toCol - col);
          row += Math.sign(toRow - row);
          const atEnd = i === route.length - 1 && col === toCol && row === toRow;
          const wanted = atEnd ? 'PSH' : 'PS';   // the path, the swim lane, or the ED at the end
          if (!wanted.includes(letter(col, row) || '?')) problems.push(`route ${r} leaves the path at column ${col}, row ${row}`);
          walked.add(col + ',' + row);
        }
      }
      const [endCol, endRow] = route.at(-1);
      if (![[0, 0], [1, 0], [0, 1], [0, -1]].some(([c, w]) => letter(endCol + c, endRow + w) === 'H')) {
        problems.push(`route ${r} doesn't end at the ED`);
      }
    });
    grid.forEach((line, row) => [...line].forEach((l, col) => {
      if ('PS'.includes(l) && !walked.has(col + ',' + row)) problems.push(`nobody walks on the path at column ${col}, row ${row}`);
    }));

    if (letter(map.hospital.col, map.hospital.row) !== 'H') problems.push('the hospital picture is not on the H squares');
    if (map.routes.length > 1 && (map.entrances || []).length !== map.routes.length) problems.push('each route needs an entrance name');

    map.waves.forEach((wave, w) => {
      if (!wave.list.length) problems.push(`wave ${w + 1} is empty`);
      for (const entry of wave.list) {
        const type = entry.type || entry;
        if (!CASUALTY_TYPES[type]) problems.push(`wave ${w + 1} has an unknown casualty "${type}"`);
        if (!map.routes[entry.route || 0]) problems.push(`wave ${w + 1} uses route ${entry.route}, which doesn't exist`);
      }
    });
    return [...new Set(problems)];
  }

  // Do a level's steps, words and "try again" point fit together?
  function checkLevel(key) {
    const map = all[key], problems = [];
    const canGo = (type, col, row) => TOWER_TYPES[type] && TOWER_TYPES[type].canBuildOn.includes((map.grid[row] || '')[col]);

    if (/[^.]/.test(map.grid.at(-1))) problems.push('the bottom row must be empty, because messages go there');
    for (const type of map.towers) if (!TOWER_TYPES[type]) problems.push(`unknown unit "${type}"`);
    map.steps.forEach((step, s) => {
      for (const word of [step.say, step.label]) {
        if (word && !map.words[word]) problems.push(`step ${s} uses the words "${word}", which are missing from words.js`);
      }
      for (const [col, row] of step.squares || []) {
        if (step.build !== 'any' && !canGo(step.build, col, row)) problems.push(`step ${s} asks for a ${step.build} on column ${col}, row ${row}, where it can't go`);
      }
    });

    const again = map.tryAgain;
    if (typeof again.step !== 'string') {
      problems.push('tryAgain should give the name of a step, not a number');
    } else {
      const found = map.steps.filter(step => step.name === again.step);
      if (found.length !== 1) problems.push(`tryAgain starts from "${again.step}", but ${found.length} steps have that name`);
      else if (!found[0].startButton) problems.push(`tryAgain starts from "${again.step}", which has no "Start wave" button`);
    }
    if (!map.waves[again.wave - 1]) problems.push(`tryAgain starts from wave ${again.wave}, which doesn't exist`);
    for (const [type, col, row] of again.towers) {
      if (!canGo(type, col, row)) problems.push(`tryAgain puts a ${type} on column ${col}, row ${row}, where it can't go`);
    }
    return problems;
  }

  // Play a level by following its steps, as a player would. Gives back how it went.
  function playLevel(key, fromCheckpoint, wholePlan, doubleSpeed = false) {
    const scene = window.game.scene.getScene('MapScene');
    scene.tweens.killAll();
    scene.time.removeAllEvents();
    scene.sys.displayList.removeAll(true);
    scene.input.removeAllListeners();
    scene.init({ mapKey: key, modeKey: 'normal', skipIntro: true, fromCheckpoint });
    scene.create();
    let result = null;
    scene.endGame = won => { scene.gameOver = true; result = won; };   // no stars card needed

    const plan = wholePlan.filter(([, col, row]) => !scene.towerAt(col, row));
    const refused = new Set();
    let seconds = 0;
    while (!scene.gameOver && seconds < 600) {
      const step = scene.step, panel = step.point && step.point.panel;

      // Guided taps on the side panel and on a unit's menu
      if (/^tap/.test(step.label || '') && TOWER_TYPES[panel]) scene.selectedTower = panel;
      if (panel === 'frontUnit' && !scene.openTower) scene.openTargetMenu(scene.frontUnit());
      else if (panel === 'weakest' && scene.openTower) scene.openTower.targetMode = 'weakest';
      else if (panel === 'done' && scene.openTower) scene.closeTargetMenu();

      // Deploy the next unit in the plan, or the one on the flashing squares
      if (step.build) {
        const next = plan.findIndex(([type, col, row]) => !step.squares ||
          (step.build === type && step.squares.some(([c, r]) => c === col && r === row)));
        if (next >= 0) {
          const [type, col, row] = plan[next];
          scene.selectedTower = type;
          const problem = scene.whyNotBuild(col, row);
          if (!problem) {
            scene.buildTower(type, col, row);
            plan.splice(next, 1);
          } else if (scene.carePoints >= TOWER_TYPES[type].cost) {
            refused.add(`${type} on column ${col}, row ${row}: ${problem}`);
          }
        }
      }

      // Start the next wave once nothing else can be deployed
      const canBuyMore = plan.length > 0 && scene.carePoints >= TOWER_TYPES[plan[0][0]].cost;
      if (step.startButton && scene.waitingToStart && scene.towers.length && (!canBuyMore || refused.size)) scene.startWaveNow();

      // The game goes back to normal speed after each wave, so press the button again in the next one
      if (doubleSpeed && scene.waveStarted && !scene.doubleSpeed) scene.setDoubleSpeed(true);
      const wave = scene.waveNumber;
      scene.update(0, 1000 / 60);
      if (scene.waveNumber > wave && scene.doubleSpeed) return { problems: ['still at double speed after wave ' + wave] };
      seconds += 1 / 60;
    }
    delete scene.endGame;
    const problems = [...refused].map(text => 'could not deploy ' + text);
    if (result === null) problems.push(`got stuck at step ${scene.stepNumber}, wave ${scene.waveNumber}`);
    else if (!result) problems.push(`lost in wave ${scene.waveNumber} of ${scene.waves.length}`);
    return { problems, ed: scene.edCapacity };
  }

  // STEP 24 of the game: is every map in the playing order, exactly once?
  function checkOrder() {
    if (typeof PLAY_ORDER === 'undefined') return [];   // an older copy of the game
    const problems = [];
    for (const key of Object.keys(all)) {
      const times = PLAY_ORDER.filter(name => name === key).length;
      if (times !== 1) problems.push(`${key} is in the playing order ${times} times, instead of once`);
    }
    for (const key of PLAY_ORDER) if (!all[key]) problems.push(`the playing order has an unknown map "${key}"`);
    return problems;
  }

  window.CHECK = { maps: Object.keys(MAPS), levels: Object.keys(levels), checkMap, checkLevel, checkOrder, playLevel,
    version: typeof VERSION === 'string' ? VERSION : 'no version number' };
}

(async () => {
  const browser = await chromium.launch();
  let gameErrors = [];
  const page = await openGame(browser, folder, message => gameErrors.push(message));
  await page.evaluate(`(${installCheck})()`);
  const { maps, levels, version } = await page.evaluate(() => ({ maps: CHECK.maps, levels: CHECK.levels, version: CHECK.version }));
  console.log(`Checking ${path.basename(folder)}, ${version}\n`);

  let failures = 0;
  // Run one check inside the game, and report it on one line (or more, if there are problems)
  const run = async (title, name, ...inputs) => {
    let problems, note = '';
    try {
      const answer = await page.evaluate(([name, inputs]) => CHECK[name](...inputs), [name, inputs]);
      problems = answer.problems || answer;
      if (answer.ed !== undefined && !problems.length) note = ` (ED capacity left: ${answer.ed})`;
    } catch (error) {
      problems = ['the game crashed: ' + error.message.split('\n')[0]];
    }
    problems.push(...gameErrors.map(message => 'game error: ' + message));
    gameErrors = [];
    if (problems.length) failures++;
    console.log(`${problems.length ? 'FAIL' : 'pass'}  ${title}${note}`);
    for (const problem of problems) console.log('      - ' + problem);
  };

  await run('playing order', 'checkOrder');
  for (const key of [...maps, ...levels]) await run(`${key}: map`, 'checkMap', key);
  for (const key of levels) {
    await run(`${key}: steps and words`, 'checkLevel', key);
    if (!PLANS[key]) {
      failures++;
      console.log(`FAIL  ${key}: add a way to win it to PLANS in check.js`);
      continue;
    }
    await run(`${key}: won from the start`, 'playLevel', key, false, PLANS[key]);
    await run(`${key}: won from "try again"`, 'playLevel', key, true, PLANS[key]);
    await run(`${key}: won at double speed`, 'playLevel', key, false, PLANS[key], true);
  }
  await browser.close();
  console.log(failures ? `\nFAIL: ${failures} of the checks found a problem` : '\nPASS: everything is fine');
  process.exit(failures ? 1 : 0);
})().catch(error => { console.error('FAIL: the check could not run:', error.message); process.exit(1); });
