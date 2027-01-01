// Release 6 rules: selling units, Horde warbands, the early raid and keep upgrades.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, countUnits, STEP } from '../src/sim/world.js';
import { train, popUsed, spawnUnit, sellUnit, sellableCount } from '../src/sim/economy.js';
import { setStance } from '../src/sim/orders.js';
import { damageUnit, KEEP_DAMAGE } from '../src/sim/combat.js';
import { STATS } from '../src/sim/factions.js';
import { DIFFICULTY } from '../src/sim/ai.js';
import { WARBANDS } from '../src/sim/warbands.js';
import { KEEP_UPGRADES, buyKeepUpgrade, upgradeBlock } from '../src/sim/upgrades.js';

function run(world, seconds, each) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n && !world.over; i++) { step(world); if (each) each(world); }
}
const coins = (w, list) => { for (const e of w.events) if (e.type === 'coin' && e.faction === 'kingdom') list.push(e.amount); };

test('selling cancels a queued unit of that type first, for a full refund', () => {
  const w = createWorld({ workers: 0, gold: 500, mana: 100 });
  const k = w.factions.kingdom;
  train(w, 'kingdom', 'melee');
  train(w, 'kingdom', 'tank');
  spawnUnit(w, 'kingdom', 'tank', 900);
  assert.ok(sellUnit(w, 'kingdom', 'tank'));
  assert.deepEqual(k.queue.map((q) => q.type), ['melee']);
  assert.equal(k.gold, 500 - STATS.melee.cost.gold);
  assert.equal(k.mana, 100);
  assert.equal(sellableCount(w, 'kingdom', 'tank'), 1);
  assert.equal(sellUnit(w, 'kingdom', 'mage'), false, 'none to sell');
});

test('the most wounded soldier goes home, frees its place at once and is paid for by its health on arrival', () => {
  const w = createWorld({ workers: 0 });
  const fit = spawnUnit(w, 'kingdom', 'giant', 500);
  const hurt = spawnUnit(w, 'kingdom', 'giant', 900);
  hurt.hp = hurt.maxHp / 2;
  assert.ok(sellUnit(w, 'kingdom', 'giant'));
  assert.ok(hurt.leaving && !fit.leaving);
  assert.equal(popUsed(w, 'kingdom'), STATS.giant.pop);
  const paid = [];
  run(w, 1, (x) => coins(x, paid));
  assert.deepEqual(paid, [], 'nothing until it is home');
  run(w, 30, (x) => coins(x, paid));
  assert.deepEqual(paid, [Math.round(STATS.giant.cost.gold * 0.5 * 0.5)], 'paid once');
  assert.equal(countUnits(w, 'kingdom', 'giant'), 1);
});

test('a sold soldier leaves whatever the order, and pays nothing if it dies on the way', () => {
  for (const stance of ['garrison', 'defend', 'attack']) {
    const w = createWorld({ workers: 0 });
    spawnUnit(w, 'kingdom', 'melee', 700);
    spawnUnit(w, 'horde', 'giant', 740); // a fight it would otherwise join
    setStance(w, 'kingdom', stance);
    setStance(w, 'horde', 'garrison');
    run(w, stance === 'garrison' ? 12 : 0.3);
    assert.ok(sellUnit(w, 'kingdom', 'melee'));
    run(w, 14);
    assert.equal(countUnits(w, 'kingdom', 'melee'), 0, stance);
  }
  const w = createWorld({ workers: 0 });
  const u = spawnUnit(w, 'kingdom', 'melee', 900);
  sellUnit(w, 'kingdom', 'melee');
  damageUnit(w, u, 999, 'horde');
  const paid = [];
  run(w, 20, (x) => coins(x, paid));
  assert.deepEqual(paid, []);
});

test('every warband turns up, the same seed brings the same one, and each trains to its own mix', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const a = createWorld({ ai: { horde: 'normal' }, seed }).warband;
    assert.equal(a, createWorld({ ai: { horde: 'normal' }, seed }).warband);
    seen.add(a);
  }
  assert.deepEqual([...seen].sort(), Object.keys(WARBANDS).sort());
  assert.equal(createWorld({}).warband, null);
  const made = {};
  for (const id of Object.keys(WARBANDS)) {
    const mix = WARBANDS[id].mix;
    assert.ok(Math.abs(Object.values(mix).reduce((a, b) => a + b, 0) - 1) < 1e-9, `${id} adds up to 1`);
    const w = createWorld({ ai: { horde: 'normal' }, seed: 5, warband: id });
    run(w, 300);
    made[id] = w.factions.horde.stats.byType;
  }
  const most = (type) => Object.keys(made).sort((a, b) => (made[b][type] || 0) - (made[a][type] || 0))[0];
  assert.equal(most('tank'), 'brutes');
  assert.equal(most('mage'), 'shamans');
  assert.equal(most('giant'), 'trolls');
});

test('an early raid goes for the miners past a defending army, then falls in with its own', () => {
  for (const diff of ['easy', 'normal', 'hard']) {
    const { t, n } = DIFFICULTY[diff].raid;
    const w = createWorld({ ai: { horde: diff }, seed: 2 });
    let at = null;
    run(w, t + 2, (x) => { if (x.events.some((e) => e.type === 'raid')) at = x.t; });
    assert.ok(Math.abs(at - t) < 2, `${diff}: raid at ${at}`);
    assert.equal(w.units.filter((u) => u.raid).length, n);
  }
  const w = createWorld({ ai: { horde: 'normal' }, seed: 2 });
  run(w, 110);
  assert.equal(w.factions.horde.stance, 'defend');
  assert.ok(countUnits(w, 'kingdom', 'worker') < 3, 'undefended miners are lost');
  for (const u of w.units) if (u.faction === 'kingdom') u.gone = true;
  run(w, 1);
  assert.equal(w.units.filter((u) => u.raid).length, 0, 'no miners left: back to the army');
  const both = createWorld({ ai: { horde: 'normal', kingdom: 'normal' }, seed: 2 });
  run(both, 90);
  assert.equal(both.units.filter((u) => u.raid).length, 0, 'no raids in the menu battle');
});

test('two footmen see off the normal raid', () => {
  const w = createWorld({ ai: { horde: 'normal' }, seed: 2 });
  spawnUnit(w, 'kingdom', 'melee');
  spawnUnit(w, 'kingdom', 'melee');
  run(w, 110);
  assert.ok(countUnits(w, 'kingdom', 'worker') >= 2, 'miners survive');
  assert.equal(w.units.filter((u) => u.raid && u.state !== 'dead').length, 0);
});

test('keep upgrades cost gold, stop at the top tier, and refuse when short', () => {
  const w = createWorld({ workers: 0, gold: 0 });
  const k = w.factions.kingdom;
  for (const [id, up] of Object.entries(KEEP_UPGRADES)) {
    k.gold = 0;
    assert.equal(upgradeBlock(w, 'kingdom', id), 'gold');
    assert.equal(buyKeepUpgrade(w, 'kingdom', id), false);
    assert.equal(k.keep[id], 0);
    for (const cost of up.costs) {
      k.gold = cost;
      assert.ok(buyKeepUpgrade(w, 'kingdom', id, up.choices[0].id)); // the third tier needs a choice
      assert.equal(k.gold, k.keep[id] === 3 ? up.choices[0].gold || 0 : 0);
    }
    k.gold = 9999;
    assert.equal(upgradeBlock(w, 'kingdom', id), 'max');
    assert.equal(buyKeepUpgrade(w, 'kingdom', id), false);
    assert.equal(k.gold, 9999);
  }
  assert.equal(buyKeepUpgrade(w, 'kingdom', 'nonsense'), false);
});

test('keep upgrades do what they say', () => {
  // Drill: training is faster.
  const w = createWorld({ workers: 0, gold: 5000 });
  buyKeepUpgrade(w, 'kingdom', 'drill');
  train(w, 'kingdom', 'melee');
  run(w, STATS.melee.trainTime / 1.25 + 0.05);
  assert.equal(countUnits(w, 'kingdom', 'melee'), 1);
  // Armour: soldiers take 1 less a tier, miners do not.
  buyKeepUpgrade(w, 'kingdom', 'armour');
  const s = spawnUnit(w, 'kingdom', 'melee', 900), m = spawnUnit(w, 'kingdom', 'worker', 900);
  damageUnit(w, s, 14, 'horde');
  damageUnit(w, m, 14, 'horde');
  assert.equal(s.maxHp - s.hp, 14 - STATS.melee.armor - 1);
  assert.equal(m.maxHp - m.hp, 14);
  // Arrows: the keep hits harder.
  const hit = (tiers) => {
    const v = createWorld({ workers: 0, gold: 5000 });
    for (let i = 0; i < tiers; i++) buyKeepUpgrade(v, 'kingdom', 'arrows');
    const foe = spawnUnit(v, 'horde', 'giant', 500);
    foe.leaving = false;
    run(v, 1);
    return foe.maxHp - foe.hp;
  };
  assert.equal(hit(0), KEEP_DAMAGE - STATS.giant.armor);
  assert.equal(hit(2), KEEP_DAMAGE * 2 - STATS.giant.armor);
});

test('the Horde spends spare gold on its tower', () => {
  const w = createWorld({ ai: { horde: 'normal' }, seed: 4 });
  w.factions.horde.gold = 3000;
  run(w, 20);
  assert.ok(Object.values(w.factions.horde.keep).some((t) => t > 0));
});
