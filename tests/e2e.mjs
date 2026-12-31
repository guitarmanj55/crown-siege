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

await runPhoneCheck({
  name: 'crown-siege',
  appDir: fileURLToPath(new URL('..', import.meta.url)),
  port: 9131,
  flow: async (page, ctx) => {
    await baseFlash(page, ctx);
    await titleBattle(page, ctx);
    await titleLandscape(page, ctx);
  },
});
