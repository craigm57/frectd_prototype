# Game simulator

Plays `game.js` many times with simulated players, so that a change to the numbers
or a map can be checked in a few minutes.

    cd tools
    npm install            # first time only
    npx playwright install chromium   # first time only, to get the hidden browser
    npm run simulate                  # every map, mode and player, 40 games each
    node simulate.js --games 10 --maps park --modes normal

Players (see `PLAYERS` in `simulate.js`):

| Player   | What it does |
|----------|--------------|
| skilled  | Best value for money on the best squares; uses targeting |
| average  | A mix of units, somewhere beside the path; no targeting |
| beginner | Slow to react; whatever it can afford, almost anywhere |
| saver    | One tent, then holds out for ambulances |

Limits: simulated players don't think like people, so real playtests have the final
say. Tutorials and levels are not tested. Selling and upgrading are not used.
