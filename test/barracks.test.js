// The Barracks' rules: prices, masteries, who can be trained, the on/off switch and saving.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAIN_PRICES, trainingPrice, buyTraining, chooseMastery, boonsFor } from '../src/progress.js';
import { trainable, battleOptions, BATTLES } from '../src/campaign.js';
import { createWorld } from '../src/sim/world.js';
import { STATS, UNIT_TYPES } from '../src/sim/factions.js';
import { BARRACKS } from '../src/sim/barracks.js';
import { loadSave } from '../src/ui/store.js';

function load(stored = null) {
  globalThis.localStorage = { getItem: () => (stored ? JSON.stringify(stored) : null), setItem() {} };
  return loadSave();
}

test('training costs 40, 80 and 150 crowns, then the unit is a master; all seven cost 1,890', () => {
  const s = load();
  assert.equal(buyTraining(s, 'melee'), false, 'no crowns');
  s.crowns = 1890;
  for (const t of UNIT_TYPES) for (const p of TRAIN_PRICES) { assert.equal(trainingPrice(s, t), p); assert.ok(buyTraining(s, t)); }
  assert.equal(s.crowns, 0);
  s.crowns = 999;
  assert.equal(trainingPrice(s, 'melee'), null);
  assert.equal(buyTraining(s, 'melee'), false);
});

test('a mastery opens both options, and swapping is free', () => {
  const s = load();
  s.crowns = 270;
  buyTraining(s, 'tank'); buyTraining(s, 'tank');
  assert.equal(chooseMastery(s, 'tank', 'bash'), false, 'not yet');
  buyTraining(s, 'tank');
  assert.ok(chooseMastery(s, 'tank', 'bash') && chooseMastery(s, 'tank', 'bulwark') && chooseMastery(s, 'tank', 'bash'));
  assert.equal(chooseMastery(s, 'tank', 'frost'), false);
  assert.equal(s.barracks.tank.mastery, 'bash');
  assert.equal(s.crowns, 0);
});

test('training reaches Skirmish and campaign battles, for the player only, and the switch turns it off', () => {
  const s = load();
  s.barracks.melee = { tier: 3, mastery: 'charge' };
  for (const w of [createWorld({ boons: { kingdom: boonsFor(s) } }), createWorld(battleOptions(s, 0))]) {
    assert.equal(w.factions.kingdom.units.melee.mastery, 'charge');
    assert.equal(w.factions.horde.units.melee, STATS.melee);
  }
  s.useUpgrades = false;
  assert.equal(createWorld({ boons: { kingdom: boonsFor(s) } }).factions.kingdom.units.melee, STATS.melee);
});

test('the Barracks offers what the campaign has unlocked, or everything after a Skirmish win', () => {
  const s = load();
  assert.deepEqual(trainable(s), ['worker', 'melee', 'ranged']);
  s.campaign.stars[BATTLES[0].id] = 1;
  assert.deepEqual(trainable(s), ['worker', 'melee', 'ranged', 'tank']);
  s.record.easy.won = 1;
  assert.deepEqual(trainable(s), UNIT_TYPES);
});

test('a schema 3 save keeps its crowns, upgrades and stars and gains an untrained Barracks; damage is put right', () => {
  const s = load({ schema: 3, crowns: 321, upgrades: { walls: 2 }, campaign: { stars: { 'old-road': 7 } } });
  assert.equal(s.schema, 4);
  assert.deepEqual([s.crowns, s.upgrades.walls, s.campaign.stars['old-road']], [321, 2, 7]);
  assert.ok(UNIT_TYPES.every((t) => s.barracks[t].tier === 0));
  const bad = load({ schema: 4, barracks: { melee: { tier: 99, mastery: 'frost' }, tank: { tier: 2, mastery: 'bash' }, mage: 'x', dragon: { tier: 3 } } });
  assert.deepEqual(bad.barracks.melee, { tier: 3, mastery: BARRACKS.melee.masteries[0].id });
  assert.deepEqual(bad.barracks.tank, { tier: 2, mastery: 'bash' });
  assert.equal(bad.barracks.mage.tier, 0);
  assert.equal(bad.barracks.dragon, undefined);
});
