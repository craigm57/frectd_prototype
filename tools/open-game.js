// Opens the real game in a hidden browser, with the clock stopped, so that a test can
// move time on by itself. Used by simulate.js and check.js.
const fs = require('fs');
const path = require('path');

// folder:  which copy of the game to open
// onError: what to do with a mistake in the game's own code
async function openGame(browser, folder, onError) {
  const page = await browser.newPage();
  page.on('pageerror', error => onError(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.host === 'cdn.jsdelivr.net') {
      return route.fulfill({ path: require.resolve('phaser/dist/phaser.min.js') });
    }
    const file = path.join(folder, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://game.test/');
  await page.waitForFunction(() => window.game && window.game.scene.isActive('ChooseMapScene'));
  await page.evaluate(() => window.game.scene.start('MapScene', { mapKey: 'park', modeKey: 'normal', skipIntro: true }));
  await page.waitForFunction(() => window.game.scene.isActive('MapScene'));
  await page.evaluate(() => { window.game.loop.sleep(); });   // we move time on ourselves
  return page;
}

module.exports = { openGame };
