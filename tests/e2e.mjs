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
    await tap('#skirmishBtn');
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
    await tap('.upBtn >> nth=0');
    await tap('.upBtn >> nth=0');
    check(`${at}: the third tier offers two choices`, await page.locator('.upBtn.pick:visible').count() === 2 && await page.locator('.upBtn:not(.pick):visible').count() === 0);
    bad = await fits();
    check(`${at}: the two choices fit`, bad.length === 0, bad.join('; '));
    await shot('choice');
    await tap('.unitBtn.close');
    check(`${at}: closing the choices goes back to the four upgrades`, await page.locator('.upBtn:not(.pick):visible').count() === 4);
    await tap('.upBtn >> nth=0');
    await tap('.upBtn.pick >> nth=1');
    check(`${at}: one tap buys the choice`, await page.evaluate(() => window.__crown.world.factions.kingdom.choice.arrows === 'ballista') && await page.locator('.upBtn:not(.pick):visible').count() === 4);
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

// The Barracks by touch: training a soldier, swapping its mastery, and the mark on its button in battle.
async function barracks(page, { check }) {
  const tap = async (s) => { const b = await page.locator(s).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(120); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('crownsiege_v1')));
  // A Skirmish win opens all seven; 500 crowns to spend.
  await page.evaluate(() => { const k = 'crownsiege_v1', s = JSON.parse(localStorage.getItem(k)); s.record.easy.won = 1; s.crowns = 500; localStorage.setItem(k, JSON.stringify(s)); });
  await page.reload({ waitUntil: 'load' });
  for (const [width, height, side, bottom] of [[874, 402, 62, 21], [667, 375, 0, 0]]) {
    const at = `barracks ${width}x${height}`;
    await page.setViewportSize({ width, height });
    await page.evaluate(([s, b]) => { for (const [k, v] of [['--l', s], ['--r', s], ['--b', b]]) document.documentElement.style.setProperty(k, v + 'px'); }, [side, bottom]);
    await page.waitForTimeout(150);
    await tap('#barracksBtn');
    const bad = [];
    const soldiers = await page.locator('.soldier').count();
    if (soldiers !== 7) bad.push(`${soldiers} soldiers`);
    for (let i = 0; i < soldiers; i++) {
      await tap(`.soldier >> nth=${i}`);
      bad.push(...await page.evaluate(([s, b]) => {
        const out = [], p = document.querySelector('#barracks .panel');
        if (p.scrollHeight > p.clientHeight) out.push('panel scrolls');
        for (const e of document.querySelectorAll('#barracks button')) {
          const q = e.getBoundingClientRect(), n = e.getAttribute('aria-label') || e.textContent;
          if (q.width < 43.9 || q.height < 43.9) out.push('small: ' + n);
          if (q.left < s || q.right > innerWidth - s || q.bottom > innerHeight - b) out.push('outside: ' + n);
          if (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight) out.push('cut: ' + n);
          for (const c of e.querySelectorAll('b')) if (c.getBoundingClientRect().width > q.width) out.push('name too wide: ' + n);
        }
        return out;
      }, [side, bottom]));
    }
    check(`${at}: seven soldiers, each one's training fits`, bad.length === 0, [...new Set(bad)].join('; '));
    await tap('[data-key="melee"]');
    if (width === 874) {
      await page.screenshot({ path: fileURLToPath(new URL('../../e2e-kit/out/crown-siege/barracks-new.png', import.meta.url)) });
      await tap('[data-key="shield"]');
      check(`${at}: no mastery before full training`, (await saved()).barracks.melee.mastery === 'charge');
      const had = (await saved()).crowns;
      for (let i = 0; i < 3; i++) await tap('#drill .buy');
      const s = await saved();
      check(`${at}: three tiers cost 270 crowns`, s.barracks.melee.tier === 3 && had - s.crowns === 270, JSON.stringify([s.barracks.melee, had, s.crowns]));
      await tap('[data-key="shield"]');
      check(`${at}: one tap swaps the mastery`, (await saved()).barracks.melee.mastery === 'shield' && /In use/.test(await page.locator('[data-key="shield"]').textContent()));
    }
    await page.screenshot({ path: fileURLToPath(new URL(`../../e2e-kit/out/crown-siege/barracks-${width}.png`, import.meta.url)) });
    await tap('#barracks .back');
  }
  await tap('#skirmishBtn'); await tap('#playBtn');
  check('barracks: the mastery is used and marked in battle', await page.evaluate(() => window.__crown.world.factions.kingdom.units.melee.mastery === 'shield') && await page.locator('.unitBtn .mark:visible').count() === 1);
  await tap('#pauseBtn'); await tap('#quitBtn');
  await page.evaluate(() => document.documentElement.removeAttribute('style'));
  await page.setViewportSize({ width: 402, height: 874 });
}

// The campaign by touch: the map, a locked battle, the first battle's short bar, winning, and the next battle opening.
async function campaign(page, { check }) {
  const shot = (n) => page.screenshot({ path: fileURLToPath(new URL(`../../e2e-kit/out/crown-siege/campaign-${n}.png`, import.meta.url)) });
  const tap = async (s) => { const b = await page.locator(s).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); };
  const size = async (width, height, side, bottom) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(([s, b]) => { for (const [k, v] of [['--l', s], ['--r', s], ['--b', b]]) document.documentElement.style.setProperty(k, v + 'px'); window.dispatchEvent(new Event('resize')); }, [side, bottom]);
    await page.waitForTimeout(250);
  };
  const text = (s) => page.locator(s).textContent();
  await size(874, 402, 62, 21);
  await tap('#campaignBtn');
  const bad = await page.evaluate(() => {
    const out = [], strip = document.querySelector('#mapInfo').getBoundingClientRect();
    if (strip.left < 62 || strip.right > innerWidth - 62 || strip.bottom > innerHeight - 21) out.push('strip outside');
    const boxes = [...document.querySelectorAll('.mapNode')].map((e) => e.getBoundingClientRect());
    boxes.forEach((q, i) => {
      if (q.width < 43.9 || q.height < 43.9) out.push(`small: ${i + 1}`);
      if (q.left < 62 || q.right > innerWidth - 62 || q.bottom > strip.top) out.push(`outside: ${i + 1}`);
      if (i && q.left < boxes[i - 1].right - 0.5 && Math.abs(q.top - boxes[i - 1].top) < 44) out.push(`overlap: ${i}`);
    });
    if (boxes.length !== 12) out.push(`${boxes.length} battles`);
    const sc = document.querySelector('#mapScroll');
    if (sc.scrollWidth > sc.clientWidth) out.push('road scrolls');
    return out;
  });
  check('map 874x402: twelve battles on one screen, tappable, in the safe area', bad.length === 0, bad.join('; '));
  await shot('map-874');
  await tap('[data-battle="4"]');
  check('map: a locked battle says what it needs', /Needs 5 stars/.test(await text('#mapTwist')), await text('#mapTwist'));
  await tap('#fightBtn');
  check('map: a locked battle does not start', await page.locator('#map').isVisible());
  await tap('[data-battle="0"]');
  await tap('#fightBtn');
  await page.waitForTimeout(300);
  const bar = await page.evaluate(() => [...document.querySelectorAll('#hud .bottom button')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('aria-label') || e.textContent.trim()));
  check('battle 1: only miner, sell, footman, archer and the three orders', bar.length === 7, bar.join(', '));
  await page.keyboard.press('4');
  await page.keyboard.press('u');
  check('battle 1: locked units and keep upgrades refuse the keyboard too', await page.evaluate(() => window.__crown.world.factions.kingdom.queue.length === 0) && !(await page.locator('#keepBar').isVisible()));
  await shot('battle-1');
  await tap('#pauseBtn'); await tap('#quitBtn');
  check('quitting a campaign battle goes back to the map', await page.locator('#map').isVisible());
  await tap('#fightBtn');
  await page.evaluate(() => { window.__crown.world.buildings.horde.hp = 0; });
  await page.waitForSelector('#againBtn', { state: 'visible', timeout: 15000 });
  check('a quick clean win earns three stars', await page.locator('#endStars .star.on').count() === 3);
  await shot('won');
  await tap('#againBtn');
  check('then the map offers battle 2', await page.locator('#map').isVisible() && /Night Raid/.test(await text('#mapName')) && (await text('#fightBtn')) === 'Fight');
  await size(667, 375, 0, 0);
  const small = await page.evaluate(() => { const sc = document.querySelector('#mapScroll'), q = document.querySelector('.mapNode.next').getBoundingClientRect(); return { scrolls: sc.scrollWidth > sc.clientWidth, seen: q.left >= 0 && q.right <= innerWidth, px: q.width }; });
  check('map 667x375: the road scrolls, with the next battle in view', small.scrolls && small.seen && small.px >= 43.9, JSON.stringify(small));
  await shot('map-667');
  await tap('#mapBack');
  await page.evaluate(() => document.documentElement.removeAttribute('style'));
  await page.setViewportSize({ width: 402, height: 874 });
}

// A warlord's battle: his name and health show under the minimap, clear of the messages, and felling him pays.
const openBattle = async (page, i) => {
  await page.evaluate((n) => {
    const k = 'crownsiege_v1', s = JSON.parse(localStorage.getItem(k));
    const ids = ['old-road', 'night-raid', 'goblin-king', 'broken-mine', 'shield-wall', 'iron-warlord', 'witchlights', 'ash-rain', 'high-shaman', 'boulder-pass', 'last-light'];
    s.campaign.stars = Object.fromEntries(ids.slice(0, n).map((id) => [id, 7]));
    localStorage.setItem(k, JSON.stringify(s));
  }, i);
  await page.reload({ waitUntil: 'load' });
  await page.click('#campaignBtn');
  await page.click('#fightBtn');
  await page.locator('#bossBar').waitFor();
};
async function bosses(page, { check }) {
  const before = await page.evaluate(() => localStorage.getItem('crownsiege_v1'));
  for (const [width, height, side, bottom] of [[874, 402, 62, 21], [667, 375, 0, 0]]) {
    await page.setViewportSize({ width, height });
    for (const [i, name] of [[2, 'The Goblin King'], [5, 'The Iron Warlord'], [8, 'The High Shaman'], [11, 'The Troll King']]) {
      const at = `boss ${i + 1} ${width}x${height}`;
      await openBattle(page, i);
      await page.evaluate(([s, b]) => { for (const [k, v] of [['--l', s], ['--r', s], ['--b', b]]) document.documentElement.style.setProperty(k, v + 'px'); }, [side, bottom]);
      await page.evaluate(() => {
        const { world: w, cam } = window.__crown, boss = w.units.find((u) => u.boss);
        boss.x = 1500; boss.powerT = 99; boss.hp *= 0.7;
        w.units.filter((u) => u.faction === 'horde' && u.type !== 'worker').forEach((u, k) => { u.x = 1500 + k * 22; });
        w.factions.horde.stance = 'attack';
        cam.x = 1180;
      });
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => {
        const r = (q) => document.querySelector(q).getBoundingClientRect();
        const bar = r('#bossBar'), news = r('#news'), map = r('#minimap');
        return { name: document.querySelector('#bossBar b').textContent, under: bar.top - map.bottom, clear: news.top - bar.bottom, newsIn: news.left >= 0 && news.right <= innerWidth };
      });
      check(`${at}: named, clear of the minimap and the message`, m.name === name && m.under >= 0 && m.clear >= 0 && m.newsIn, JSON.stringify(m));
      await page.screenshot({ path: fileURLToPath(new URL(`../../e2e-kit/out/crown-siege/boss-${i + 1}-${width}.png`, import.meta.url)) });
      if (i !== 2) continue;
      await page.evaluate(() => { const w = window.__crown.world; w.units.find((u) => u.boss).hp = 1; w.pendingSpells.push({ spell: 'lightning', faction: 'kingdom', x: w.units.find((u) => u.boss).x, t: 0 }); });
      await page.waitForTimeout(400);
      check(`${at}: felled, the bar goes and the message says so`, !(await page.locator('#bossBar').isVisible()) && /The Goblin King falls/.test(await page.locator('#news').textContent()));
    }
  }
  await page.evaluate((s) => { localStorage.setItem('crownsiege_v1', s); document.documentElement.removeAttribute('style'); }, before);
  await page.reload({ waitUntil: 'load' });
  await page.setViewportSize({ width: 402, height: 874 });
}

// Without a network: the stars are still there, and the next battle starts.
async function offlineCampaign(page, { check }) {
  await page.setViewportSize({ width: 874, height: 402 });
  await page.waitForTimeout(250);
  await page.locator('#barracksBtn').click();
  await page.locator('[data-key="worker"]').click();
  await page.locator('#drill .buy').click();
  check('offline: training a soldier works and is saved', await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('crownsiege_v1')).barracks; return b.worker.tier === 1 && b.melee.mastery === 'shield'; }));
  await page.locator('#barracks .back').click();
  await page.locator('#campaignBtn').click();
  check('offline: the stars are kept', (await page.locator('#mapStars').textContent()) === '3/36');
  await page.locator('#fightBtn').click();
  await page.waitForTimeout(400);
  check('offline: the next battle starts', await page.evaluate(() => window.__crown.world.t > 0 && document.querySelector('#news').textContent.includes('Night Raid')));
}

// Every screen, for the kit's island, home bar and hidden-button checks.
const battle = async (page) => { await page.click('#skirmishBtn'); await page.click('#playBtn'); await page.locator('#train').waitFor(); };
const ended = (loser) => async (page) => {
  await battle(page);
  await page.evaluate((id) => { window.__crown.world.buildings[id].hp = 0; }, loser);
  await page.locator('#againBtn').waitFor({ timeout: 15000 });
};
const SCREENS = [
  { name: 'battle', open: battle },
  { name: 'boss', open: (page) => openBattle(page, 2) },
  { name: 'paused', open: async (page) => { await battle(page); await page.click('#pauseBtn'); }, overlay: '#pause' },
  { name: 'won', open: ended('horde'), overlay: '#end' },
  { name: 'lost', open: ended('kingdom'), overlay: '#end' },
  { name: 'map', open: (page) => page.click('#campaignBtn') },
  { name: 'skirmish', open: (page) => page.click('#skirmishBtn') },
  { name: 'quests', open: (page) => page.click('#questsBtn') },
  { name: 'shop', open: (page) => page.click('#shopBtn') },
  { name: 'barracks', open: (page) => page.click('#barracksBtn') },
  { name: 'help', open: (page) => page.click('#helpBtn') },
];

await runPhoneCheck({
  name: 'crown-siege',
  appDir: fileURLToPath(new URL('..', import.meta.url)),
  port: 9131,
  orientations: ['landscape'], // upright it only asks you to turn the phone
  screens: SCREENS,
  flow: async (page, ctx) => {
    await baseFlash(page, ctx);
    await titleBattle(page, ctx);
    await titleLandscape(page, ctx);
    await battleBar(page, ctx);
    await campaign(page, ctx);
    await bosses(page, ctx);
    await barracks(page, ctx);
  },
  offline: offlineCampaign,
});
