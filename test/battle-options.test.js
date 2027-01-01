// The options a campaign battle passes to the sim: locks, starting forces, raids, siege time and AI tuning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, countUnits, STEP } from '../src/sim/world.js';
import { train, trainBlock } from '../src/sim/economy.js';
import { castSpell, spellBlock } from '../src/sim/spells.js';
import { buyKeepUpgrade, upgradeBlock } from '../src/sim/upgrades.js';
import { siegeMul, SIEGE_START } from '../src/sim/combat.js';
import { DIFFICULTY } from '../src/sim/ai.js';

function run(world, seconds, each) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n && !world.over; i++) { step(world); if (each) each(world); }
}

test('locked units, lightning and keep upgrades are refused and cost nothing', () => {
  const w = createWorld({ gold: 2000, mana: 200, locked: { kingdom: ['tank', 'lightning', 'keep'] } });
  const k = w.factions.kingdom;
  assert.equal(trainBlock(w, 'kingdom', 'tank'), 'locked');
  assert.equal(train(w, 'kingdom', 'tank'), false);
  assert.equal(spellBlock(w, 'kingdom', 'lightning'), 'locked');
  assert.equal(castSpell(w, 'kingdom', 'lightning', 1000), false);
  assert.equal(upgradeBlock(w, 'kingdom', 'arrows'), 'locked');
  assert.equal(buyKeepUpgrade(w, 'kingdom', 'arrows'), false);
  assert.deepEqual([k.gold, k.mana, k.queue.length], [2000, 200, 0]);
  assert.ok(train(w, 'kingdom', 'melee'), 'the rest still trains');
  assert.equal(trainBlock(w, 'horde', 'tank'), '', 'the other side is not locked');
});

test('start sets one side\'s gold, mana, miners, army and keep upgrades', () => {
  const w = createWorld({
    boons: { kingdom: { startGold: 40 } },
    start: { kingdom: { gold: 90, workers: 1 }, horde: { mana: 200, army: { melee: 4, giant: 1 }, keep: { armour: 1 } } },
  });
  assert.equal(w.factions.kingdom.gold, 130, 'the shop bonus still counts');
  assert.equal(countUnits(w, 'kingdom', 'worker'), 1);
  assert.equal(countUnits(w, 'horde', 'worker'), 3);
  assert.equal(w.factions.horde.mana, 200);
  assert.equal(countUnits(w, 'horde', 'melee'), 4);
  assert.equal(countUnits(w, 'horde', 'giant'), 1);
  assert.deepEqual(w.factions.horde.keep, { arrows: 0, drill: 0, armour: 1, mines: 0 });
  for (const u of w.units) if (u.faction === 'horde' && u.type !== 'worker') assert.ok(Math.abs(u.x - w.factions.horde.defendX) < 200, 'on its own line');
});

test('a battle can set its own raids, or none', () => {
  const raids = [{ t: 10, n: 1 }, { t: 20, n: 2 }, { t: 30, n: 1 }];
  const seen = [];
  const w = createWorld({ seed: 3, ai: { horde: 'normal' }, raids });
  run(w, 35, (x) => { for (const e of x.events) if (e.type === 'raid') seen.push(Math.round(x.t)); });
  assert.equal(seen.length, 3);
  seen.forEach((t, i) => assert.ok(Math.abs(t - raids[i].t) <= 1, `raid ${i} at ${t}`));
  const calm = createWorld({ seed: 3, ai: { horde: 'normal' }, raids: [] });
  run(calm, 60, (x) => assert.ok(!x.events.some((e) => e.type === 'raid')));
});

test('a battle can crack the walls sooner and tune the Horde without changing the difficulty itself', () => {
  const w = createWorld({ ai: { horde: 'easy' }, siegeStart: 180, tune: { firstAttack: 60 } });
  w.t = 179; assert.equal(siegeMul(w), 1);
  w.t = 300; assert.equal(siegeMul(w), 2);
  assert.equal(w.factions.horde.ai.d.firstAttack, 60);
  assert.equal(DIFFICULTY.easy.firstAttack, 210);
  assert.equal(createWorld().siegeStart, SIEGE_START);
});

test('empty options replay exactly the same battle as none', () => {
  const play = (extra) => {
    const w = createWorld({ seed: 11, ai: { horde: 'hard', kingdom: 'normal' }, ...extra });
    run(w, 120);
    return JSON.stringify(w.units.map((u) => [u.id, u.type, u.x, u.hp]));
  };
  assert.equal(play({ locked: {}, start: {}, tune: {} }), play({}));
});
