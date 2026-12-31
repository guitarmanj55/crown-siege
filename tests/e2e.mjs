// Phone + offline check on an iPhone 16 Pro viewport. Run: node tests/e2e.mjs
// The runner lives in the shared ../e2e-kit (Playwright + installed Edge); this app stays dependency-free.
// Port = dev port + 1000, so it never collides with a running dev server.
import { runPhoneCheck } from '../../e2e-kit/run.mjs';
import { fileURLToPath } from 'node:url';

// The title panel, sideways, with the iPhone's landscape insets faked through the CSS variables
// (browsers can't emulate env(safe-area-inset-*)).
async function titleLandscape(page, { check }) {
  const root = (vars) => page.evaluate((v) => {
    for (const [k, val] of Object.entries(v)) document.documentElement.style.setProperty(k, val);
  }, vars);
  for (const [width, height, side, bottom] of [[874, 402, 62, 21], [844, 390, 47, 21], [667, 375, 0, 0]]) {
    await page.setViewportSize({ width, height });
    await root({ '--l': `${side}px`, '--r': `${side}px`, '--b': `${bottom}px` });
    await page.waitForTimeout(200);
    const m = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const p = box('.titlePanel'), panel = document.querySelector('.titlePanel');
      return {
        dx: p.left + p.width / 2 - innerWidth / 2,
        dy: p.top + p.height / 2 - innerHeight / 2,
        feet: box('#shopBtn').bottom - box('#helpBtn').bottom,
        left: p.left, right: innerWidth - p.right,
        cut: panel.scrollHeight - panel.clientHeight,
      };
    });
    const at = `title ${width}x${height}`;
    check(`${at}: panel centred`, Math.abs(m.dx) <= 1 && Math.abs(m.dy) <= 1, `off by ${m.dx.toFixed(1)}, ${m.dy.toFixed(1)}px`);
    check(`${at}: columns end level`, Math.abs(m.feet) <= 1, `${m.feet.toFixed(1)}px apart`);
    check(`${at}: inside the safe area, nothing cut off`, m.left >= side && m.right >= side && m.cut <= 0, JSON.stringify(m));
    await page.screenshot({ path: fileURLToPath(new URL(`../../e2e-kit/out/crown-siege/title-${width}.png`, import.meta.url)) });
  }
  await page.evaluate(() => document.documentElement.removeAttribute('style'));
  await page.setViewportSize({ width: 402, height: 874 });
}

// The menu's battle is under way, below the panel, from the first moment.
async function titleBattle(page, { check }) {
  await page.setViewportSize({ width: 874, height: 402 });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(600);
  const m = await page.evaluate(() => {
    const { world, cam } = window.__crown;
    const seen = world.units.filter((u) => u.type !== 'worker' && u.state !== 'dead' && !u.inside && u.x > cam.x && u.x < cam.x + cam.viewW);
    return { kingdom: seen.filter((u) => u.faction === 'kingdom').length, horde: seen.filter((u) => u.faction === 'horde').length,
      clear: cam.groundY - document.querySelector('.titlePanel').getBoundingClientRect().bottom };
  });
  check('title: both armies on screen at once', m.kingdom > 0 && m.horde > 0, JSON.stringify(m));
  check('title: soldiers show below the panel', m.clear >= 50, `${m.clear}px`);
  await page.screenshot({ path: fileURLToPath(new URL('../../e2e-kit/out/crown-siege/title-battle.png', import.meta.url)) });
}

// A hit base flashes in its own shape: walls brighten, the air beside them does not.
async function baseFlash(page, { check }) {
  const m = await page.evaluate(async () => {
    const { drawScene } = await import('/src/render/draw.js');
    const { createCamera, resizeCamera, centerOn } = await import('/src/render/camera.js');
    const { createWorld } = await import('/src/sim/world.js');
    const spots = { horde: { wall: [0, -110], air: [[-53, -120], [53, -120], [-52, -146], [52, -146]] }, kingdom: { wall: [0, -60], air: [[-44, -138], [-84, -100], [84, -100], [0, -170]] } };
    const out = {};
    for (const [id, s] of Object.entries(spots)) {
      const world = createWorld({ workers: 0 }), b = world.buildings[id], cam = createCamera();
      resizeCamera(cam, 874, 402); centerOn(cam, b.x, world.width);
      const shot = (hitT) => {
        b.hitT = hitT;
        const c = Object.assign(document.createElement('canvas'), { width: 874, height: 402 });
        const ctx = c.getContext('2d'); drawScene(ctx, world, cam, 1, null);
        return ([x, y]) => [...ctx.getImageData(Math.round((b.x + x - cam.x) * cam.scale), Math.round(cam.groundY + y * cam.scale), 1, 1).data].join();
      };
      const calm = shot(0), hit = shot(0.2);
      out[id] = { wall: calm(s.wall) !== hit(s.wall), air: s.air.filter((p) => calm(p) !== hit(p)) };
    }
    return out;
  });
  for (const id of ['kingdom', 'horde']) {
    check(`${id} base: walls flash when hit`, m[id].wall);
    check(`${id} base: no box around it when hit`, m[id].air.length === 0, `air lit at ${JSON.stringify(m[id].air)}`);
  }
}

// A battle by touch: the warband's name, the keep's upgrades in the bar, and the sell switch.
async function battleBar(page, { check }) {
  for (const [width, height, side, bottom] of [[874, 402, 62, 21], [667, 375, 0, 0]]) {
    const at = `battle ${width}x${height}`;
    const shot = (n) => page.screenshot({ path: fileURLToPath(new URL(`../../e2e-kit/out/crown-siege/battle-${n}-${width}.png`, import.meta.url)) });
    const tap = async (s) => { const b = await page.locator(s).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(120); };
    // Buttons big enough, inside the safe area, and the two groups apart.
    const fits = () => page.evaluate(([s, b]) => {
      const bad = [];
      const btns = [...document.querySelectorAll('#hud .bottom button')].filter((e) => e.getClientRects().length);
      for (const e of btns) {
        const q = e.getBoundingClientRect(), n = e.getAttribute('aria-label') || e.textContent;
        if (q.width < 43.9 || q.height < 43.9) bad.push('small: ' + n);
        if (q.left < s || q.right > innerWidth - s || q.bottom > innerHeight - b) bad.push('outside: ' + n);
        if (e.classList.contains('upBtn')) for (const c of e.querySelectorAll('b, .desc')) if (c.scrollWidth > e.clientWidth - 12) bad.push('cut: ' + c.textContent);
      }
      const left = btns.filter((e) => !e.closest('#cmds')).map((e) => e.getBoundingClientRect().right);
      const right = btns.filter((e) => e.closest('#cmds')).map((e) => e.getBoundingClientRect().left);
      if (Math.max(...left) > Math.min(...right)) bad.push('groups overlap');
      return bad;
    }, [side, bottom]);
    await page.setViewportSize({ width, height });
    await page.evaluate(([s, b]) => { for (const [k, v] of [['--l', s], ['--r', s], ['--b', b]]) document.documentElement.style.setProperty(k, v + 'px'); }, [side, bottom]);
    await page.waitForTimeout(150);
    await tap('#playBtn');
    await page.waitForTimeout(400);
    check(`${at}: the warband is named`, /Goblin Swarm|Iron Brutes|Shaman Circle|Troll Host/.test(await page.locator('#news').innerText()));
    let bad = await fits();
    check(`${at}: training buttons fit`, bad.length === 0, bad.join('; '));
    await shot('train');
    const keepAt = await page.evaluate(() => { const { world: w, cam } = window.__crown; w.factions.kingdom.gold = 1000; return [(w.buildings.kingdom.x - cam.x) * cam.scale, cam.groundY - 90 * cam.scale]; });
    await page.touchscreen.tap(...keepAt);
    await page.waitForTimeout(150);
    check(`${at}: a tap on the keep opens the upgrades`, await page.locator('#keepBar').isVisible() && !(await page.locator('#train').isVisible()));
    await tap('.upBtn >> nth=0');
    check(`${at}: buying an upgrade works`, await page.evaluate(() => window.__crown.world.factions.kingdom.keep.arrows === 1));
    bad = await fits();
    check(`${at}: upgrade buttons fit`, bad.length === 0, bad.join('; '));
    await shot('keep');
    await tap('.unitBtn.close');
    check(`${at}: closing brings the units back`, await page.locator('#train').isVisible());
    await tap('.unitBtn.sell');
    const miners = () => page.evaluate(() => window.__crown.world.units.filter((u) => u.faction === 'kingdom' && u.type === 'worker' && !u.leaving).length);
    const before = await miners();
    await tap('#train .unitBtn >> nth=0');
    check(`${at}: selling sends a miner home`, (await miners()) === before - 1);
    await shot('sell');
    await tap('.unitBtn.sell');
    await tap('#train .unitBtn >> nth=0');
    check(`${at}: then training works again`, await page.evaluate(() => window.__crown.world.factions.kingdom.queue.length === 1));
    await tap('#pauseBtn'); await tap('#quitBtn');
  }
  await page.evaluate(() => document.documentElement.removeAttribute('style'));
  await page.setViewportSize({ width: 402, height: 874 });
}

await runPhoneCheck({
  name: 'crown-siege',
  appDir: fileURLToPath(new URL('..', import.meta.url)),
  port: 9131,
  flow: async (page, ctx) => {
    await baseFlash(page, ctx);
    await titleBattle(page, ctx);
    await titleLandscape(page, ctx);
    await battleBar(page, ctx);
  },
});
