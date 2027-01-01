// Campaign rules: stars, gates, unlocks, crowns and saving.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLES, REGIONS, UNLOCK_NAMES, WIN, TIME, KEEP, starsFor, countStars, battleStars, totalStars, battleBlock, nextBattle, lockedFor,
  battleOptions, recordBattle, cleanCampaign,
} from '../src/campaign.js';
import { defaultProgress, applyGame } from '../src/progress.js';
import { createWorld, step } from '../src/sim/world.js';
import { loadSave } from '../src/ui/store.js';

const result = (o = {}) => ({ won: true, difficulty: 'easy', seconds: 60, kills: 0, gold: 0, byType: {}, spellKills: 0, keepPct: 1, ...o });
const saveWith = (...masks) => {
  const s = { record: { easy: { won: 0 }, normal: { won: 0, best: null }, hard: { won: 0 } }, ...defaultProgress() };
  masks.forEach((m, i) => { if (m) s.campaign.stars[BATTLES[i].id] = m; });
  return s;
};
const load = (raw) => {
  globalThis.localStorage = { getItem: () => JSON.stringify(raw), setItem() {} };
  try { return loadSave(); } finally { delete globalThis.localStorage; }
};

test('stars: win, in time, keep at half health or more; a loss earns none', () => {
  const par = BATTLES[0].par;
  assert.equal(starsFor(0, result({ seconds: par, keepPct: 0.5 })), WIN | TIME | KEEP);
  assert.equal(starsFor(0, result({ seconds: par + 1, keepPct: 0.49 })), WIN);
  assert.equal(starsFor(0, result({ won: false })), 0);
  assert.deepEqual([0, 1, 3, 5, 7].map(countStars), [0, 1, 2, 2, 3]);
});

test('a new save opens only the first battle, with footmen and archers', () => {
  const s = saveWith();
  assert.equal(battleBlock(s, 0), '');
  assert.equal(battleBlock(s, 1), 'Win The Old Road first');
  assert.equal(nextBattle(s), 0);
  assert.deepEqual(lockedFor(s), ['tank', 'lightning', 'keep', 'mage', 'giant', 'healer']);
});

test('gates ask for stars as well as the last battle', () => {
  const nine = saveWith(7, 1, 1, 3, 1, 1); // 3+1+1+2+1+1 = 9
  assert.equal(totalStars(nine), 9);
  assert.equal(battleBlock(nine, 6), 'Needs 10 stars, you have 9');
  assert.equal(nextBattle(nine), 6);
  nine.campaign.stars[BATTLES[1].id] = 3;
  assert.equal(battleBlock(nine, 6), '');
  assert.equal(battleBlock(nine, 7), 'Win Witchlights first');
  assert.deepEqual(REGIONS.map((r) => r.need), [0, 5, 10, 15]);
});

test('two stars a battle is always enough to walk through every gate', () => {
  const s = saveWith();
  BATTLES.forEach((b, i) => { assert.equal(battleBlock(s, i), '', b.name); s.campaign.stars[b.id] = WIN | KEEP; });
});

test('stars add up over attempts, are never lost, and pay once', () => {
  const s = saveWith();
  const slow = recordBattle(s, 0, result({ seconds: 999 }));
  assert.deepEqual([slow.mask, slow.fresh, slow.lines[0].crowns, slow.unlocked], [WIN | KEEP, WIN | KEEP, 20, 'Shield Knight']);
  const quick = recordBattle(s, 0, result({ keepPct: 0.1 }));
  assert.deepEqual([quick.fresh, quick.lines[0].crowns, quick.unlocked], [TIME, 10, '']);
  assert.equal(battleStars(s, 0), 7);
  assert.deepEqual(recordBattle(s, 0, result({ seconds: 999, keepPct: 0.1 })).lines, [], 'a worse replay pays nothing');
  assert.equal(recordBattle(s, 0, result({ won: false })).lines[0].crowns, 3);
  assert.equal(battleStars(s, 0), 7);
});

test('all the stars pay 630 crowns', () => {
  const s = saveWith();
  let sum = 0;
  BATTLES.forEach((_, i) => { for (const l of recordBattle(s, i, result()).lines) sum += l.crowns; });
  assert.equal(sum, 630);
  assert.equal(totalStars(s), 36);
  assert.deepEqual(lockedFor(s), []);
  assert.equal(nextBattle(s), 11);
});

test('campaign crowns go through the usual payout: bonus and quests, but not the Skirmish reward', () => {
  const s = saveWith();
  const lines = applyGame(s, result(), new Date(2026, 11, 31, 12), recordBattle(s, 0, result()).lines);
  assert.equal(lines[0].text, '3 new stars');
  assert.ok(!lines.some((l) => l.text === 'Victory'));
  assert.ok(lines.some((l) => l.text === 'Daily bonus'));
  assert.equal(s.crowns, lines.reduce((n, l) => n + l.crowns, 0));
  assert.equal(s.totals.wins, 1);
});

test('the unit that beats a warband is unlocked by the second battle of its region', () => {
  const after = (n) => lockedFor(saveWith(...Array(n).fill(1)));
  assert.ok(!after(1).includes('tank'));
  assert.ok(!after(4).includes('mage'));
  assert.ok(!after(7).includes('giant'));
  for (const b of BATTLES) if (b.unlock) assert.ok(UNLOCK_NAMES[b.unlock]);
});

test('every battle builds a world with its warband and tower, and runs', () => {
  const s = saveWith();
  BATTLES.forEach((b, i) => {
    const w = createWorld({ ...battleOptions(s, i), seed: 5 });
    assert.equal(w.warband, REGIONS[Math.floor(i / 3)].warband);
    assert.equal(w.buildings.horde.maxHp, Math.round(2400 * b.tower));
    for (let k = 0; k < 600; k++) step(w);
    assert.ok(!w.over, b.name);
  });
});

test('older saves gain an empty campaign and keep the rest; damaged stars are dropped', () => {
  const old = load({ schema: 2, crowns: 77, upgrades: { walls: 2 }, record: { easy: { won: 4, lost: 0, best: 100 } } });
  assert.equal(old.schema, 4);
  assert.deepEqual([old.crowns, old.upgrades.walls, old.record.easy.won], [77, 2, 4]);
  assert.deepEqual(old.campaign, { stars: {} });
  assert.equal(load({ schema: 3, campaign: { stars: { 'old-road': 7 } } }).campaign.stars['old-road'], 7);
  for (const bad of [null, 5, 'x', { stars: null }, { stars: { nope: 7, 'old-road': 99, 'night-raid': 2, 'ash-rain': '7' } }]) {
    assert.deepEqual(cleanCampaign(bad), { stars: {} });
  }
});
