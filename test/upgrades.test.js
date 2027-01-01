// Release 8: the pick-one-of-two keep upgrades and the Barracks masteries, effect by effect.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, countUnits } from '../src/sim/world.js';
import { STATS, UNIT_TYPES } from '../src/sim/factions.js';
import { spawnUnit, train, sellUnit, trainBlock } from '../src/sim/economy.js';
import { damageUnit, buildIndex, startAttack, KEEP_DAMAGE } from '../src/sim/combat.js';
import { KEEP_UPGRADES, buyKeepUpgrade, upgradeBlock, costOf } from '../src/sim/upgrades.js';
import { BARRACKS, MASTERY, unitStats } from '../src/sim/barracks.js';
import { WARBANDS, BALANCED } from '../src/sim/warbands.js';
import { replayHash } from './replay.js';

const run = (w, seconds, each) => { for (let i = 0; i < Math.round(seconds * 60); i++) { step(w); if (each) each(); } };
/** An empty field, with the player's training, and keep choices already bought. */
function field({ training, choice = {}, seed = 1 } = {}) {
  const w = createWorld({ workers: 0, gold: 0, mana: 0, seed, boons: { kingdom: { training } } });
  const k = w.factions.kingdom;
  for (const [id, pick] of Object.entries(choice)) { k.keep[id] = 3; k.choice[id] = pick; }
  return w;
}
const mastered = (type, mastery) => ({ [type]: { tier: 3, mastery } });
const lost = (u) => u.maxHp - u.hp;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ''} ${a} is not ${b}`);

test('battles without upgrades replay exactly as in release 9', () => {
  const before = { swarm: [3, 3108060827], brutes: [4, 3878890007], shamans: [5, 2823249772], trolls: [6, 2383867235] };
  for (const [band, [seed, hash]] of Object.entries(before)) assert.equal(replayHash(seed, band), hash, band);
});

test('tier 3 needs a choice, and the other one is gone', () => {
  for (const [id, up] of Object.entries(KEEP_UPGRADES)) {
    const w = field();
    const k = w.factions.kingdom;
    k.gold = 9999;
    assert.ok(buyKeepUpgrade(w, 'kingdom', id) && buyKeepUpgrade(w, 'kingdom', id));
    assert.equal(up.choices.length, 2);
    assert.equal(buyKeepUpgrade(w, 'kingdom', id), false, 'no choice made');
    assert.equal(buyKeepUpgrade(w, 'kingdom', id, 'nonsense'), false);
    const gold = k.gold;
    assert.ok(buyKeepUpgrade(w, 'kingdom', id, up.choices[1].id));
    assert.equal(k.choice[id], up.choices[1].id);
    assert.equal(k.gold, gold - up.costs[2] + (up.choices[1].gold || 0));
    assert.equal(upgradeBlock(w, 'kingdom', id), 'max');
    assert.equal(buyKeepUpgrade(w, 'kingdom', id, up.choices[0].id), false);
    // A choice can't be had early.
    const v = field();
    v.factions.kingdom.gold = 9999;
    buyKeepUpgrade(v, 'kingdom', id, up.choices[0].id);
    assert.equal(v.factions.kingdom.choice[id], undefined);
  }
});

test('fire arrows burn the target and one foe beside it, for three seconds', () => {
  const w = field({ choice: { arrows: 'fire' } });
  const foes = [500, 520, 540].map((x) => spawnUnit(w, 'horde', 'giant', x));
  run(w, 1);
  assert.equal(foes.filter((u) => u.burnT > 0).length, 2);
  const [a] = foes.filter((u) => u.burnT > 0);
  w.buildings.kingdom.cd = 99;
  const hp = a.hp;
  run(w, 4);
  assert.ok(a.hp < hp && !(a.burnT > 0), 'burned, then went out');
});

test('the ballista bolts the toughest foe, twice as hard on giants', () => {
  const hit = (type) => {
    const w = field({ choice: { arrows: 'ballista' } });
    w.buildings.kingdom.cd = 99;
    const u = spawnUnit(w, 'horde', type, 520);
    run(w, 1);
    return lost(u) + w.factions.horde.units[type].armor;
  };
  const tank = hit('tank');
  assert.ok(tank > KEEP_DAMAGE * 2);
  near(hit('giant'), tank * 2);
});

test('veterans arrive with 20% more health; levy makes footmen cheaper and never sells at a profit', () => {
  const w = field({ choice: { drill: 'veterans' } });
  near(spawnUnit(w, 'kingdom', 'tank').maxHp, STATS.tank.hp * 1.2);
  assert.equal(spawnUnit(w, 'kingdom', 'worker').maxHp, STATS.worker.hp);
  const v = field({ choice: { drill: 'levy' } });
  const k = v.factions.kingdom;
  const price = Math.round(STATS.melee.cost.gold * 0.75);
  assert.equal(costOf(k, 'melee').gold, price);
  assert.equal(costOf(k, 'tank').gold, STATS.tank.cost.gold);
  k.gold = price;
  assert.equal(trainBlock(v, 'kingdom', 'melee'), '');
  train(v, 'kingdom', 'melee');
  assert.equal(k.gold, 0);
  sellUnit(v, 'kingdom', 'melee');
  assert.equal(k.gold, price, 'a cancelled one pays back what it cost');
  // Queued at full price, then the levy is bought: still the price paid.
  const x = field();
  x.factions.kingdom.gold = 65;
  train(x, 'kingdom', 'melee');
  x.factions.kingdom.keep.drill = 3; x.factions.kingdom.choice.drill = 'levy';
  sellUnit(x, 'kingdom', 'melee');
  assert.equal(x.factions.kingdom.gold, 65);
  // A trained one sent home pays half of what it cost.
  train(v, 'kingdom', 'melee');
  run(v, 4);
  const coins = [];
  sellUnit(v, 'kingdom', 'melee');
  run(v, 20, () => coins.push(...v.events.filter((e) => e.type === 'coin')));
  assert.equal(coins.length, 1);
  assert.equal(coins[0].amount, Math.round(price / 2));
});

test('spiked armour hurts melee attackers only, and one it kills stays dead', () => {
  const w = field({ choice: { armour: 'spiked' } });
  const mine = spawnUnit(w, 'kingdom', 'tank', 1500), foe = spawnUnit(w, 'horde', 'melee', 1515);
  w.factions.kingdom.stance = w.factions.horde.stance = 'attack';
  mine.cd = 99;
  foe.hp = 1;
  run(w, 1);
  assert.equal(foe.state, 'dead');
  const x = foe.x;
  run(w, 1);
  assert.equal(foe.state, 'dead');
  assert.equal(foe.x, x);
  const v = field({ choice: { armour: 'spiked' } });
  const shield = spawnUnit(v, 'kingdom', 'tank', 1500), archer = spawnUnit(v, 'horde', 'ranged', 1640);
  v.factions.horde.stance = 'attack';
  shield.cd = 99;
  run(v, 1.2);
  assert.ok(lost(shield) > 0);
  assert.equal(lost(archer), 0);
});

test('field medics heal soldiers near the keep once they are out of a fight, slower than the garrison', () => {
  const heal = (x, fight) => {
    const w = field({ choice: { armour: 'medics' } });
    const u = spawnUnit(w, 'kingdom', 'tank', x);
    u.hp = 100;
    if (fight) damageUnit(w, u, 20, 'horde', true);
    const hp = u.hp;
    run(w, 2);
    return u.hp - hp;
  };
  assert.ok(heal(880) > 0 && heal(880) < 24);
  assert.equal(heal(880, true), 0);
  assert.equal(heal(2200), 0);
});

test('deeper mines: more gold a trip, a gold rush once, or more mana', () => {
  const trip = (tier) => {
    const w = createWorld({ workers: 1, gold: 0 });
    w.factions.kingdom.keep.mines = tier;
    while (!w.factions.kingdom.stats.gold) step(w);
    return w.factions.kingdom.stats.gold;
  };
  near(trip(2), trip(0) * 1.24);
  const mana = (choice) => { const w = field({ choice }); run(w, 10); return w.factions.kingdom.mana; };
  near(mana({ mines: 'vein' }), mana({}) * 1.6);
});

test('every warband and the title army has its choices fixed in the data', () => {
  for (const band of [BALANCED, ...Object.values(WARBANDS)]) {
    for (const [id, up] of Object.entries(KEEP_UPGRADES)) assert.ok(up.choices.some((c) => c.id === band.picks[id]), id);
  }
  const w = createWorld({ ai: { horde: 'normal' }, warband: 'swarm', seed: 4 });
  w.factions.horde.gold = 20000;
  run(w, 30);
  assert.equal(w.factions.horde.choice.drill, 'levy');
});

test('training: small tiers, one active mastery, and nothing when there is none', () => {
  const plain = unitStats();
  for (const t of UNIT_TYPES) {
    assert.equal(plain[t], STATS[t]);
    assert.equal(BARRACKS[t].masteries.length, 2);
  }
  const s = unitStats({ melee: { tier: 2, mastery: 'charge' }, worker: { tier: 1 } });
  near(s.melee.hp, STATS.melee.hp * 1.04);
  near(s.melee.damage, STATS.melee.damage * 1.04);
  assert.equal(s.melee.mastery, undefined, 'a mastery needs tier 3');
  near(s.worker.speed, STATS.worker.speed * 1.02);
  assert.equal(unitStats({ melee: { tier: 3, mastery: 'longbow' } }).melee.mastery, undefined, 'not another unit\'s');
  const w = field({ training: { tank: { tier: 2 } } });
  near(spawnUnit(w, 'kingdom', 'tank').maxHp, STATS.tank.hp * 1.04);
  assert.equal(spawnUnit(w, 'horde', 'tank').maxHp, STATS.tank.hp);
});

test('miners: deep pockets carry more; quick feet run for the keep when hit, then go back to work', () => {
  const trip = (training) => {
    const w = createWorld({ workers: 1, gold: 0, boons: { kingdom: { training } } });
    while (!w.factions.kingdom.stats.gold) step(w);
    return w.factions.kingdom.stats.gold;
  };
  near(trip(mastered('worker', 'pockets')), 20 * MASTERY.pockets);
  const w = createWorld({ workers: 1, boons: { kingdom: { training: mastered('worker', 'feet') } } });
  const m = w.units.find((u) => u.faction === 'kingdom');
  run(w, 8);
  damageUnit(w, m, 10, 'horde');
  let sheltered = false;
  run(w, 8, () => { sheltered ||= m.inside; });
  assert.ok(sheltered, 'safe in the keep');
  run(w, 15);
  assert.ok(!m.inside && m.state !== 'dead' && m.x > 260, 'back at work');
});

test('footmen: the first blow after a run hits harder; a raised shield softens arrows', () => {
  const blow = (training, ran) => {
    const w = field({ training });
    const u = spawnUnit(w, 'kingdom', 'melee', 1500), t = spawnUnit(w, 'horde', 'giant', 1520);
    t.cd = 99; u.ran = ran;
    buildIndex(w);
    startAttack(u, t);
    run(w, 0.5);
    return lost(t) + STATS.giant.armor;
  };
  const charge = mastered('melee', 'charge');
  near(blow(charge, 200), blow(charge, 0) * MASTERY.charge.mul);
  const arrow = (training, kind) => {
    const w = field({ training });
    const u = spawnUnit(w, 'kingdom', 'melee', 1500);
    buildIndex(w);
    damageUnit(w, u, 41, 'horde', true, kind);
    return lost(u);
  };
  near(arrow(mastered('melee', 'shield'), 'arrow'), 41 * MASTERY.shield);
  near(arrow(mastered('melee', 'shield'), 'orb'), 41);
});

test('archers: a longbow reaches further; a piercing arrow goes on to a second foe', () => {
  near(unitStats(mastered('ranged', 'longbow')).ranged.range, STATS.ranged.range * MASTERY.longbow);
  const second = (training) => {
    const w = field({ training });
    const u = spawnUnit(w, 'kingdom', 'ranged', 1500);
    const a = spawnUnit(w, 'horde', 'giant', 1600), b = spawnUnit(w, 'horde', 'giant', 1640);
    a.cd = b.cd = 99;
    buildIndex(w);
    startAttack(u, a);
    run(w, 0.8);
    assert.ok(lost(a) > 0);
    return lost(b);
  };
  assert.ok(second(mastered('ranged', 'pierce')) > 0);
  assert.equal(second(mastered('ranged', 'longbow')), 0);
});

test('knights: a bulwark shelters those just behind; a shield bash pushes back every few blows', () => {
  const taken = (behind) => {
    const w = field({ training: mastered('tank', 'bulwark') });
    spawnUnit(w, 'kingdom', 'tank', 1500);
    const u = spawnUnit(w, 'kingdom', 'melee', 1500 - behind);
    buildIndex(w);
    damageUnit(w, u, 40, 'horde', true, 'arrow');
    return lost(u);
  };
  near(taken(50), 40 * MASTERY.bulwark.mul);
  near(taken(300), 40);
  near(taken(-50), 40);
  const w = field({ training: mastered('tank', 'bash') });
  const u = spawnUnit(w, 'kingdom', 'tank', 1500), t = spawnUnit(w, 'horde', 'melee', 1520);
  t.hp = t.maxHp = 9999; t.cd = 99; u.blows = MASTERY.bash.every - 1;
  buildIndex(w);
  startAttack(u, t);
  const x = t.x;
  run(w, 0.32);
  assert.ok(t.x > x + 20, 'knocked back');
});

test('wizards: a wide blast reaches more foes; frost slows them for a while', () => {
  const blast = (training) => {
    const w = field({ training });
    const u = spawnUnit(w, 'kingdom', 'mage', 1500);
    const foes = [0, 8, 16, 24, 32].map((d) => spawnUnit(w, 'horde', 'giant', 1600 + d));
    for (const f of foes) f.cd = 99;
    buildIndex(w);
    startAttack(u, foes[0]);
    run(w, 1);
    return foes;
  };
  const hit = (foes) => foes.filter((f) => lost(f) > 0).length;
  const frost = blast(mastered('mage', 'frost'));
  assert.equal(hit(frost), 2);
  assert.equal(hit(blast(mastered('mage', 'wide'))), 2 + MASTERY.wide.foes);
  assert.equal(frost.filter((f) => f.slowT > 0).length, 2);
});

test('golems: the earthshaker reaches more foes; a last stand hurts those around it once', () => {
  assert.equal(unitStats(mastered('giant', 'quake')).giant.splashMax, STATS.giant.splashMax + MASTERY.quake.foes);
  const w = field({ training: mastered('giant', 'laststand') });
  const g = spawnUnit(w, 'kingdom', 'giant', 1500), t = spawnUnit(w, 'horde', 'tank', 1530), far = spawnUnit(w, 'horde', 'tank', 1700);
  buildIndex(w);
  damageUnit(w, g, 9999, 'horde');
  const d = lost(t);
  assert.ok(d > 0);
  assert.equal(lost(far), 0);
  damageUnit(w, g, 9999, 'horde');
  assert.equal(lost(t), d);
});

test('everything switched on at once still plays to an end, the same way twice', () => {
  const play = () => {
    const training = Object.fromEntries(UNIT_TYPES.map((t) => [t, { tier: 3, mastery: BARRACKS[t].masteries[1].id }]));
    const w = createWorld({ seed: 9, ai: { kingdom: 'normal', horde: 'hard' }, boons: { kingdom: { training }, horde: { training } } });
    w.factions.kingdom.gold = w.factions.horde.gold = 6000;
    run(w, 300);
    assert.ok(w.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.hp)));
    return [w.units.length, w.factions.kingdom.gold, w.buildings.horde.hp, countUnits(w, 'horde')].join();
  };
  assert.equal(play(), play());
});
