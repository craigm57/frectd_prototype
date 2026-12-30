# Testing tools

Set up, the first time only:

    cd tools
    npm install
    npx playwright install chromium   # the hidden browser

## Level check

    npm run check                 # the beta test page
    node check.js --folder ..     # the live game (maps only, as it has no levels)

Takes a few seconds and ends with PASS or FAIL. Run it after every change. It checks:

- every map and level is in the playing order once
- every map and level is drawn properly: rows of equal length, routes that stay on the
  path, the hospital in the right place, and only casualties that exist
- every level's steps, words and "try again" point fit together
- every level can be won, from the start, from its "try again" point and at double speed

It wins with the fixed plans in `PLANS` in `check.js`. If a level is changed on purpose
and its plan no longer works, change the plan. A pass means a level *can* be won, not
that it is a good level or the right difficulty.

## Game simulator

Plays `game.js` many times with simulated players, so that a change to the numbers
or a map can be checked in a few minutes.

    npm run simulate                  # every map, mode and player, 40 games each
    node simulate.js --games 10 --maps park --modes normal
    node simulate.js --fps 20 --uneven 10          # a slow phone, with uneven screen updates
    node simulate.js --double yes                  # with the speed button on in every wave
    node simulate.js --endless yes                 # compare ED capacity used, not wins

Use `--uneven 10` when comparing difficulty. Perfectly even updates never happen on a real
phone, and small rounding errors in them can make fast units look weaker than they are.

Players (see `PLAYERS` in `simulate.js`):

| Player   | What it does |
|----------|--------------|
| skilled  | Best value for money on the best squares; uses targeting |
| average  | A mix of units, somewhere beside the path; no targeting |
| beginner | Slow to react; whatever it can afford, almost anywhere |
| saver    | One tent, then holds out for ambulances |

Limits: simulated players don't think like people, so real playtests have the final
say. It doesn't play the levels. Selling and upgrading are not used.
