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

await runPhoneCheck({
  name: 'crown-siege',
  appDir: fileURLToPath(new URL('..', import.meta.url)),
  port: 9131,
  flow: titleLandscape,
});
