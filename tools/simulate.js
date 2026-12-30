// Plays the game many times with simulated players and reports how they got on.
// It runs the real game.js in a hidden browser, so the rules are the game's own.
//
//   node simulate.js                  every map, mode and player, 40 games each
//   node simulate.js --games 10       quicker
//   node simulate.js --folder ..      test the live game (default: ../beta-preview)
//   node simulate.js --maps park,festival --modes normal --players skilled
//   node simulate.js --fps 20         a slow phone: 20 screen updates a second (default 60)
//   node simulate.js --uneven 10      each update up to 10% early or late, as on a real phone
//   node simulate.js --double yes     with the speed button on in every wave. The players still think at
//                                     their usual pace, so they have less time to react.
//   node simulate.js --endless yes    the ED never fills up, so every game reaches the end.
//                                     Compare averageEdUsed: it shows small differences
//                                     in difficulty better than counting wins.
//
// To add a new style of player, add an entry to PLAYERS below.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { openGame } = require('./open-game');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
const folder = path.resolve(__dirname, args.folder || '../beta-preview');
const games = Number(args.games || 40);
const timing = { fps: Number(args.fps || 60), uneven: Number(args.uneven || 0) / 100, endless: args.endless === 'yes',
  double: args.double === 'yes' };
const wanted = (name, all) => (args[name] ? args[name].split(',') : all);

// ---------------------------------------------------------------
//  Everything in this function runs inside the browser, next to the game
// ---------------------------------------------------------------
function installSimulator() {
  // A random number generator with a "seed": the same seed gives the same game
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (random, list) => list[Math.floor(random() * list.length)];

  // Points every few pixels along every path, to measure how much path a unit can reach
  function pathPoints(map) {
    const points = [];
    for (const route of map.routes) {
      for (let i = 1; i < route.length; i++) {
        const a = tileCentre(route[i - 1]), b = tileCentre(route[i]);
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8);
        for (let s = 0; s < steps; s++) {
          points.push({ x: a.x + (b.x - a.x) * s / steps, y: a.y + (b.y - a.y) * s / steps });
        }
      }
    }
    return points;
  }

  // How many path points can this type of unit reach from this square?
  function coverage(scene, points, type, square) {
    const centre = tileCentre([square.col, square.row]);
    const range = TOWER_TYPES[type].range;
    return points.filter(p => Math.hypot(p.x - centre.x, p.y - centre.y) <= range).length;
  }

  // Every empty square this type of unit is allowed on
  function freeSquares(scene, type) {
    const squares = [];
    for (let row = 0; row < scene.rows; row++) {
      for (let col = 0; col < scene.cols; col++) {
        if (TOWER_TYPES[type].canBuildOn.includes(scene.grid[row][col]) && !scene.towerAt(col, row)) {
          squares.push({ col, row });
        }
      }
    }
    return squares;
  }

  const TYPES = Object.keys(TOWER_TYPES);
  const healingPerSecond = type => TOWER_TYPES[type].healPerHit / TOWER_TYPES[type].secondsPerHit;
  const affordable = scene => TYPES.filter(type => TOWER_TYPES[type].cost <= scene.carePoints);

  // One of the best three squares for this type
  function goodSquare(scene, player, type) {
    const ranked = freeSquares(scene, type)
      .map(square => ({ square, reach: coverage(scene, player.points, type, square) }))
      .sort((a, b) => b.reach - a.reach);
    return ranked.length ? pick(player.random, ranked.slice(0, 3)) : null;
  }

  // ---------------------------------------------------------------
  //  THE PLAYERS. "think" is how often (in seconds) they look at the game.
  //  "choose" gives back one unit to deploy { type, square, target }, or null to wait.
  // ---------------------------------------------------------------
  const PLAYERS = {
    // Best value for money, on the best squares, and uses targeting
    skilled: {
      think: 0.5,
      choose(scene, player) {
        let best = null;
        for (const type of TYPES) {   // may decide to wait for a unit it can't afford yet
          const spot = goodSquare(scene, player, type);
          if (!spot) continue;
          const value = spot.reach * healingPerSecond(type) / TOWER_TYPES[type].cost;
          if (!best || value > best.value) best = { type, square: spot.square, value };
        }
        if (!best || TOWER_TYPES[best.type].cost > scene.carePoints) return null;
        // Strong units look after the worst cases, once somebody else is taking the leaders
        const strong = best.type === 'ambulance' || best.type === 'tent_marquee';
        best.target = strong && scene.towers.length > 0 ? 'weakest' : 'first';
        return best;
      },
    },

    // Puts units somewhere beside the path, with a mix of types, and leaves targeting alone
    average: {
      think: 1.5,
      choose(scene, player) {
        if (!player.next) player.next = pick(player.random,
          ['tent_simple', 'tent_simple', 'cycle_responder', 'rrv_car', 'tent_marquee', 'ambulance']);
        let type = player.next;
        // Nothing on the map yet and can't afford the one they fancy: start with a tent
        if (!scene.towers.length && TOWER_TYPES[type].cost > scene.carePoints) type = 'tent_simple';
        if (TOWER_TYPES[type].cost > scene.carePoints) return null;
        const beside = freeSquares(scene, type).filter(square => {
          const c = tileCentre([square.col, square.row]);
          return player.points.some(p => Math.hypot(p.x - c.x, p.y - c.y) <= TILE * 1.5);
        });
        player.next = null;
        return beside.length ? { type, square: pick(player.random, beside) } : null;
      },
    },

    // Slow to react, deploys whatever they can afford almost anywhere
    beginner: {
      think: 3,
      choose(scene, player) {
        const types = affordable(scene);
        if (!types.length) return null;
        const type = pick(player.random, types);
        const squares = freeSquares(scene, type);
        return squares.length ? { type, square: pick(player.random, squares) } : null;
      },
    },

    // Starts with one tent, then holds out for ambulances
    saver: {
      think: 0.5,
      choose(scene, player) {
        const type = scene.towers.length === 0 ? 'tent_simple' : 'ambulance';
        if (TOWER_TYPES[type].cost > scene.carePoints) return null;
        const spot = goodSquare(scene, player, type);
        return spot && { type, square: spot.square };
      },
    },
  };

  window.SIM = {
    maps: Object.keys(MAPS),
    modes: Object.keys(MODES),
    players: Object.keys(PLAYERS),

    play(mapKey, modeKey, playerName, seed, { fps, uneven, endless, double }) {
      const scene = window.game.scene.getScene('MapScene');
      // Start the game afresh
      scene.sys.displayList.removeAll(true);
      scene.input.removeAllListeners();
      scene.init({ mapKey, modeKey, skipIntro: true });
      scene.create();
      const startEd = endless ? 1000000 : scene.edCapacity;
      scene.edCapacity = startEd;

      // Switch off everything that is only for looking at, so games run fast
      scene.updatePanel = () => {};
      scene.showMessage = () => {};
      scene.drawOverlay = () => {};
      scene.tweens.add = () => {};
      scene.cameras.main.shake = () => {};
      scene.add.text = () => {
        const nothing = new Proxy({}, { get: (_, key) => () => nothing });
        return nothing;
      };
      let won = false;
      scene.endGame = result => { scene.gameOver = true; won = result; };
      // "add.text" must work again for the next game
      const restore = () => { delete scene.add.text; };

      const style = PLAYERS[playerName];
      const player = { random: seeded(seed), points: pathPoints(scene.map), next: null };
      const act = () => {
        if (!scene.canPlaceNow()) return;
        for (let n = 0; n < 10; n++) {   // deploy everything they want to right now
          const choice = style.choose(scene, player);
          if (!choice) break;
          scene.selectedTower = choice.type;
          if (scene.whyNotBuild(choice.square.col, choice.square.row)) break;
          const tower = scene.buildTower(choice.type, choice.square.col, choice.square.row);
          if (choice.target) tower.targetMode = choice.target;
          if (playerName === 'beginner') break;   // one at a time
        }
      };

      const clock = seeded(seed + 1000);   // its own random numbers, so the player's stay the same
      let step = 1 / fps;
      let thinkIn = 0, seconds = 0;
      while (!scene.gameOver && seconds < 1800) {
        if (uneven) step = (1 + uneven * (2 * clock() - 1)) / fps;
        thinkIn -= step;
        if (scene.waitingToStart) {   // Remote Medic: deploy, then start the wave
          act();
          if (scene.towers.length) scene.startWaveNow();
          else act();
        } else if (thinkIn <= 0) {
          act();
          thinkIn = style.think;
        }
        // The game goes back to normal speed after each wave, so press the button again
        if (double && scene.waveStarted && !scene.doubleSpeed) scene.setDoubleSpeed(true);
        scene.update(0, step * 1000);
        seconds += step;
      }
      restore();
      return { won, ed: won ? scene.edCapacity : 0, used: startEd - scene.edCapacity, wave: scene.waveNumber, stuck: !scene.gameOver,
               units: scene.towers.map(t => t.towerType) };
    },
  };
}

// ---------------------------------------------------------------
//  Open the game in a hidden browser and play all the games
// ---------------------------------------------------------------
async function openSimulator(browser) {
  const page = await openGame(browser, folder, message => {
    console.error('Game error:', message);
    process.exit(1);
  });
  await page.evaluate(`(${installSimulator})()`);
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const first = await openSimulator(browser);
  const lists = await first.evaluate(() => ({ maps: SIM.maps, modes: SIM.modes, players: SIM.players,
    version: typeof VERSION === 'string' ? VERSION : 'unknown' }));
  const jobs = [];
  for (const map of wanted('maps', lists.maps))
    for (const mode of wanted('modes', lists.modes))
      for (const player of wanted('players', lists.players)) jobs.push({ map, mode, player });

  const pages = [first];
  while (pages.length < Math.max(1, os.cpus().length)) pages.push(await openSimulator(browser));
  const results = [];
  let next = 0;
  await Promise.all(pages.map(async page => {
    while (next < jobs.length) {
      const index = next++;
      const job = jobs[index];
      const played = await page.evaluate(({ job, games, timing }) =>
        Array.from({ length: games }, (_, i) => SIM.play(job.map, job.mode, job.player, i + 1, timing)), { job, games, timing });
      const wins = played.filter(g => g.won);
      const units = {};   // average number of each unit deployed per game
      for (const game of played) for (const u of game.units) units[u] = (units[u] || 0) + 1 / games;
      for (const u in units) units[u] = +units[u].toFixed(1);
      results[index] = {
        units,
        ...job, games, wins: wins.length,
        averageEdUsed: Math.round(played.reduce((t, g) => t + g.used, 0) / games),
        averageEdLeftWhenWon: wins.length && !timing.endless ? Math.round(wins.reduce((t, g) => t + g.ed, 0) / wins.length) : null,
        averageWaveReached: +(played.reduce((t, g) => t + g.wave, 0) / games).toFixed(1),
        unfinished: played.filter(g => g.stuck).length,
      };
      console.log(`${job.map} | ${job.mode} | ${job.player}: ${wins.length}/${games} wins`);
    }
  }));
  await browser.close();
  console.log(`\nVersion tested: ${lists.version}, ${timing.fps} updates a second${timing.double ? ', double speed' : ''}`);
  console.table(results.map(({ units, ...row }) => row));
  if (args.out) fs.writeFileSync(args.out, JSON.stringify({ version: lists.version, results }, null, 1));
})();
