// Release 9: the Cleric, the Horde's own troops, and the four warlords.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { spawnUnit, train, trainBlock, popUsed } from '../src/sim/economy.js';
import { damageUnit } from '../src/sim/combat.js';
import { setStance } from '../src/sim/orders.js';
import { STATS, FACTIONS, UNIT_TYPES } from '../src/sim/factions.js';
import { BOSSES, BOUNTY, bossOf } from '../src/sim/bosses.js';
import { MASTERY } from '../src/sim/barracks.js';
import { WARBANDS } from '../src/sim/warbands.js';
import { BATTLES, REGION_SIZE, battleOptions, lockedFor } from '../src/campaign.js';
import { defaultProgress, ACHIEVEMENTS } from '../src/progress.js';
import { LOOKS } from '../src/render/parts.js';

const run = (w, seconds, each) => { for (let i = 0; i < Math.round(seconds * 60); i++) { step(w); if (each) each(); } };
const field = (o = {}) => createWorld({ workers: 0, gold: 0, mana: 0, ...o });
const lost = (u) => u.maxHp - u.hp;

test('every type has stats and a look on the side that fields it, and nobody can train a boss or the other side\'s troops', () => {
  for (const f of Object.values(FACTIONS)) for (const [type, u] of Object.entries(f.units)) {
    assert.ok(STATS[type], type);
    assert.ok(LOOKS[u.look], u.look);
  }
  for (const b of Object.values(WARBANDS)) for (const t of Object.keys(b.mix)) assert.ok(FACTIONS.horde.units[t], t);
  const w = field({ gold: 9999, mana: 200 });
  for (const t of ['wolf', 'bomber', 'boulder', ...Object.keys(BOSSES)]) assert.equal(train(w, 'kingdom', t), false, t);
  for (const t of Object.keys(BOSSES)) assert.equal(trainBlock(w, 'horde', t), 'unknown');
  for (const t of UNIT_TYPES) assert.equal(trainBlock(w, 'kingdom', t), '');
  assert.equal(trainBlock(w, 'horde', 'wolf'), '');
});

test('a cleric mends the most wounded soldier in range, never fights, and two cannot double up on one', () => {
  const w = field();
  const a = spawnUnit(w, 'kingdom', 'tank', 880), b = spawnUnit(w, 'kingdom', 'tank', 890);
  a.hp = 100; b.hp = 300;
  spawnUnit(w, 'kingdom', 'healer', 820);
  spawnUnit(w, 'kingdom', 'healer', 825);
  step(w);
  assert.deepEqual([a.hp, b.hp], [100 + STATS.healer.heal, 300 + STATS.healer.heal]);
  const foe = spawnUnit(w, 'horde', 'giant', 860);
  a.hp = b.hp = 0.5; damageUnit(w, a, 99); damageUnit(w, b, 99);
  run(w, 3);
  assert.equal(lost(foe), 0);
});

test('on the march a cleric stays behind the front soldier; alone, it does not march at all', () => {
  const w = field();
  const knight = spawnUnit(w, 'kingdom', 'tank', 900), c = spawnUnit(w, 'kingdom', 'healer', 900);
  setStance(w, 'kingdom', 'attack');
  run(w, 20);
  assert.ok(c.x < knight.x - 40 && c.x > knight.x - 160, `${c.x} behind ${knight.x}`);
  damageUnit(w, knight, 9999);
  run(w, 30);
  assert.ok(Math.abs(c.x - w.factions.kingdom.defendX) < 160, `${c.x}`);
});

test('cleric masteries: shared light heals a second soldier by half, ward softens blows', () => {
  for (const mastery of ['shared', 'ward']) {
    const w = field({ boons: { kingdom: { training: { healer: { tier: 3, mastery } } } } });
    const a = spawnUnit(w, 'kingdom', 'giant', 880), b = spawnUnit(w, 'kingdom', 'giant', 890);
    a.hp = 100; b.hp = 200;
    spawnUnit(w, 'kingdom', 'healer', 820);
    step(w);
    const heal = STATS.healer.heal * 1.04;
    assert.ok(Math.abs(a.hp - 100 - heal) < 1e-6);
    assert.ok(Math.abs(b.hp - 200 - (mastery === 'shared' ? heal * MASTERY.shared : 0)) < 1e-6);
    const hp = a.hp;
    damageUnit(w, a, 50, 'horde', true);
    assert.ok(Math.abs(hp - a.hp - (mastery === 'ward' ? 50 * MASTERY.ward.mul : 50)) < 1e-6);
  }
});

test('a wolf rider runs past the front for an archer', () => {
  const w = field();
  const knight = spawnUnit(w, 'kingdom', 'tank', 1000), archer = spawnUnit(w, 'kingdom', 'ranged', 880);
  const wolf = spawnUnit(w, 'horde', 'wolf', 1120);
  setStance(w, 'horde', 'attack');
  run(w, 3.5);
  assert.ok(wolf.x < knight.x, 'past the knight');
  assert.ok(lost(archer) > 0);
});

test('a bomber blows up once on the line, through armour; shot down first, it does nothing', () => {
  const w = field();
  const line = [0, 1, 2, 3, 4, 5].map((i) => spawnUnit(w, 'kingdom', 'tank', 900 - i * 5));
  for (const k of line) k.cd = 99;
  w.buildings.kingdom.cd = 99;
  const bomber = spawnUnit(w, 'horde', 'bomber', 960);
  setStance(w, 'horde', 'attack');
  let booms = 0;
  run(w, 3, () => { booms += w.events.filter((e) => e.type === 'blast' && e.fire).length; });
  assert.equal(booms, 1);
  assert.equal(bomber.state, 'dead');
  const s = STATS.bomber;
  assert.deepEqual(line.map(lost).sort((a, b) => b - a), [s.damage, ...Array(s.splashMax - 1).fill(s.damage * s.splashMul), 0, 0]);
  const shot = spawnUnit(w, 'horde', 'bomber', 960);
  damageUnit(w, shot, 999, 'kingdom');
  booms = 0;
  run(w, 3, () => { booms += w.events.filter((e) => e.fire).length; });
  assert.equal(booms, 0);
});

test('a bomber breaks itself on the walls', () => {
  const w = field();
  spawnUnit(w, 'horde', 'bomber', w.buildings.kingdom.x + 90);
  w.buildings.kingdom.cd = 99;
  setStance(w, 'horde', 'attack');
  run(w, 2);
  assert.equal(w.buildings.kingdom.hp, w.buildings.kingdom.maxHp - STATS.bomber.wall);
  assert.equal(w.units.filter((u) => u.state !== 'dead').length, 0);
});

test('a boulder troll throws from afar; armour helps, and the rock hits the one beside', () => {
  const w = field();
  const a = spawnUnit(w, 'kingdom', 'tank', 900), b = spawnUnit(w, 'kingdom', 'tank', 890);
  a.cd = b.cd = 99;
  a.jitter = b.jitter = 0.5; // the same place in the line
  const troll = spawnUnit(w, 'horde', 'boulder', 1130);
  setStance(w, 'horde', 'attack');
  run(w, 2);
  const s = STATS.boulder, armour = STATS.tank.armor;
  assert.ok(Math.abs(lost(a) - (s.damage - armour)) < 1e-6 && Math.abs(lost(b) - (s.damage * s.splashMul - armour)) < 1e-6, `${lost(a)} ${lost(b)}`);
  assert.ok(troll.x - a.x > 150);
});

test('the powers: the king calls goblins up to a limit, the warlord enrages, the shaman\'s storm is marked first, the troll king slams', () => {
  const arena = (type) => {
    const w = field();
    const boss = spawnUnit(w, 'horde', type, 1400), foes = [0, 1, 2].map((i) => spawnUnit(w, 'kingdom', 'giant', 1330 - i * 10));
    for (const u of foes) { u.hp = u.maxHp = 1e6; }
    boss.hp = boss.maxHp = 1e6;
    setStance(w, 'horde', 'attack');
    setStance(w, 'kingdom', 'attack');
    return { w, boss, foes };
  };
  const king = arena('goblinKing');
  run(king.w, 120);
  const called = king.w.units.filter((u) => u.calledBy === king.boss.id && u.state !== 'dead').length;
  assert.ok(called > 0 && called <= BOSSES.goblinKing.most, `${called}`);

  const war = arena('warlord');
  const grunt = spawnUnit(war.w, 'horde', 'melee', 1420);
  grunt.hp = grunt.maxHp = 1e6;
  run(war.w, BOSSES.warlord.every + 0.5);
  assert.ok(grunt.rageT > 0);

  const sh = arena('highShaman');
  let marked = 0, struck = 0;
  run(sh.w, BOSSES.highShaman.every + 3, () => {
    if (!marked && sh.w.pendingSpells.some((p) => p.def)) marked = sh.w.t;
    if (!struck && sh.w.events.some((e) => e.type === 'lightning')) struck = sh.w.t;
  });
  assert.ok(marked && struck - marked > 1, `${marked} ${struck}`);

  const tk = arena('trollKing');
  const man = spawnUnit(tk.w, 'kingdom', 'melee', 1340);
  man.hp = man.maxHp = 1e6; man.cd = 999;
  let shoved = 0;
  run(tk.w, BOSSES.trollKing.every + 1, () => { const x = man.x; if (tk.w.events.some((e) => e.power === 'slam')) shoved = x; });
  assert.ok(shoved && lost(man) >= BOSSES.trollKing.damage);
});

test('felling a boss pays gold and sends the Horde home for a while; a boss takes no population', () => {
  const w = createWorld({ seed: 2, ai: { horde: 'normal' }, start: { horde: { army: { warlord: 1 } } } });
  const boss = bossOf(w);
  assert.equal(popUsed(w, 'horde'), 3, 'only the miners');
  setStance(w, 'horde', 'attack');
  const gold = w.factions.kingdom.gold;
  damageUnit(w, boss, 99999, 'kingdom');
  assert.equal(w.factions.kingdom.gold, gold + BOUNTY);
  assert.equal(w.factions.horde.stance, 'defend');
  assert.equal(bossOf(w), null);
});

test('a warlord leads the last battle of each region, and the High Shaman\'s defeat brings the Cleric', () => {
  const s = defaultProgress();
  BATTLES.forEach((b, i) => {
    const last = i % REGION_SIZE === REGION_SIZE - 1;
    assert.equal(!!b.boss, last, b.name);
    const w = createWorld({ ...battleOptions(s, i), seed: 1 });
    assert.equal(bossOf(w)?.type, b.boss);
  });
  assert.ok(lockedFor(s).includes('healer'));
  for (const b of BATTLES) if (b.boss) s.campaign.stars[b.id] = 1;
  assert.ok(!lockedFor(s).includes('healer'));
  assert.equal(ACHIEVEMENTS.find((a) => a.id === 'warlords').value(s), 4, 'the achievement names the same battles');
});

test('the Old Road has no wolves; the last raid of Night Raid rides them', () => {
  const play = (i, seconds) => {
    const seen = new Set();
    const w = createWorld({ ...battleOptions(defaultProgress(), i), seed: 4 });
    run(w, seconds, () => { for (const e of w.events) if (e.type === 'spawn' && e.faction === 'horde') seen.add(e.unit); else if (e.type === 'raid') seen.add(`${e.unit} raid`); });
    return seen;
  };
  assert.ok(!play(0, 200).has('wolf'));
  assert.ok(play(1, 200).has('wolf raid'));
});
