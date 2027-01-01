// The world: map, factions, units, and the fixed-step update. Pure: no DOM, no timers.
import { FACTIONS, UNIT_TYPES } from './factions.js';
import { stepEconomy, spawnUnit, stepWorker, stepLeaving } from './economy.js';
import { stepCombat, stepBurn, buildIndex, SIEGE_START } from './combat.js';
import { unitStats, MASTERY } from './barracks.js';
import { stepSoldier } from './orders.js';
import { RAGE } from './bosses.js';
import { stepSpells } from './spells.js';
import { stepAI, createAI } from './ai.js';
import { WARBAND_IDS } from './warbands.js';

export { POP_CAP, QUEUE_MAX, MANA_CAP } from './economy.js';

export const STEP = 1 / 60;
export const BUILDING_HP = 2400;

const WIDTH = 3200;

// One lane. Kingdom on the left; the Horde's map is the mirror image.
function sideMap(dir) {
  const m = (x) => (dir > 0 ? x : WIDTH - x);
  return {
    buildingX: m(220),
    crystalX: m(370),
    mines: [m(540), m(700)],
    defendX: m(880),
  };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFaction(id, opts) {
  const def = FACTIONS[id];
  const side = sideMap(def.dir);
  const boons = (opts.boons && opts.boons[id]) || {};
  const start = (opts.start && opts.start[id]) || {};
  return {
    id,
    dir: def.dir,
    gold: (start.gold ?? opts.gold ?? 150) + (boons.startGold || 0),
    mana: start.mana ?? opts.mana ?? 30,
    stance: 'defend',
    queue: [],
    spellCd: { lightning: 0 },
    units: unitStats(boons.training), // this side's own stats: the shared ones, plus the Barracks
    keep: { arrows: 0, drill: 0, armour: 0, mines: 0, ...start.keep }, // upgrade tiers bought this battle
    choice: {}, // the third tier's pick, by upgrade (see upgrades.js)
    locked: new Set((opts.locked && opts.locked[id]) || []), // unit types, 'lightning' and 'keep' it may not use
    incomeMul: boons.income ?? 1,
    spellCdMul: boons.spellCd ?? 1,
    buildingHpMul: boons.buildingHp ?? 1,
    ...side,
    stats: { trained: 0, kills: 0, lost: 0, gold: 0, byType: {}, spellKills: 0, casts: 0 },
    ai: null,
  };
}

/**
 * opts: { seed, warband (default: picked by the seed when the computer plays the Horde), ai: { kingdom?: 'easy'|'normal'|'hard', horde?: ... }, workers, gold, mana,
 *   boons: { kingdom?: { startGold, income, spellCd, buildingHp, training } } }
 *   (boons: the player's shop upgrades, as multipliers, and Barracks training, see barracks.js)
 * For campaign battles: start: { [faction]: { gold, mana, workers, army: { type: n }, keep: { armour: 1 } } }, locked: { [faction]: [...] },
 *   raids: [{ t, n, type }] (type: 'ranged' unless given; instead of the difficulty's one), siegeStart (s), tune (overrides the Horde's DIFFICULTY values)
 */
export function createWorld(opts = {}) {
  const world = {
    t: 0,
    width: WIDTH,
    rng: mulberry32(opts.seed ?? 1),
    nextId: 1,
    units: [],
    unitById: new Map(),
    projectiles: [],
    pendingSpells: [],
    events: [],
    index: { kingdom: [], horde: [] },
    factions: {
      kingdom: createFaction('kingdom', opts),
      horde: createFaction('horde', opts),
    },
    buildings: {},
    winner: null,
    warband: null,
    over: false,
    siege: false,
    siegeStart: opts.siegeStart ?? SIEGE_START,
    raids: opts.raids ?? null,
  };
  if (opts.ai && opts.ai.horde) {
    // Its own rng, so naming the warband doesn't shift the battle's other rolls.
    world.warband = opts.warband ?? WARBAND_IDS[Math.floor(mulberry32((opts.seed ?? 1) ^ 0x5eed)() * WARBAND_IDS.length)];
  }
  for (const id of ['kingdom', 'horde']) {
    const f = world.factions[id];
    const hp = Math.round(BUILDING_HP * f.buildingHpMul);
    world.buildings[id] = { faction: id, x: f.buildingX, halfW: 70, hp, maxHp: hp, cd: 0, hitT: 0 };
    const diff = opts.ai && opts.ai[id];
    if (diff) f.ai = createAI(world, id, diff, id === 'horde' ? opts.tune : undefined);
    const start = (opts.start && opts.start[id]) || {};
    const workers = start.workers ?? opts.workers ?? 3;
    for (let i = 0; i < workers; i++) spawnUnit(world, id, 'worker');
    let slot = 0;
    for (const [type, n] of Object.entries(start.army || {})) {
      for (let i = 0; i < n; i++) spawnUnit(world, id, type, f.defendX - f.dir * ((slot++ % 8) * 18));
    }
  }
  world.events.length = 0;
  return world;
}

export function step(world, dt = STEP) {
  world.events.length = 0;
  if (world.over) {
    // Let corpses finish falling; nothing else moves.
    for (const u of world.units) if (u.state === 'dead') u.deadT += dt;
    world.t += dt;
    return;
  }
  world.t += dt;
  stepEconomy(world, dt);
  buildIndex(world);
  for (const u of world.units) {
    if (u.state === 'dead') { u.deadT += dt; continue; }
    if (u.cd > 0) u.cd -= (u.slowT > 0 ? dt * MASTERY.frost.mul : dt) * (u.rageT > 0 ? RAGE : 1);
    if (u.rageT > 0) u.rageT -= dt;
    if (u.mendT > 0) u.mendT -= dt;
    if (u.wardT > 0) u.wardT -= dt;
    if (u.slowT > 0) u.slowT -= dt;
    if (u.calmT > 0) u.calmT -= dt;
    if (u.burnT > 0) { stepBurn(world, u, dt); if (u.state === 'dead') continue; }
    if (u.hitT > 0) u.hitT -= dt;
    if (u.leaving) stepLeaving(world, u, dt);
    else if (u.type === 'worker') stepWorker(world, u, dt);
    else stepSoldier(world, u, dt);
  }
  stepCombat(world, dt);
  stepSpells(world, dt);
  for (const id of ['kingdom', 'horde']) {
    const f = world.factions[id];
    if (f.ai) stepAI(world, id, dt);
  }
  // Remove corpses once their fall has played, and miners who have gone home.
  if (world.units.some((u) => u.gone || (u.state === 'dead' && u.deadT > 2.5))) {
    world.units = world.units.filter((u) => {
      if (u.gone || (u.state === 'dead' && u.deadT > 2.5)) { world.unitById.delete(u.id); return false; }
      return true;
    });
  }
  for (const id of ['kingdom', 'horde']) {
    const b = world.buildings[id];
    if (b.hp <= 0 && !world.over) {
      b.hp = 0;
      world.over = true;
      world.winner = id === 'kingdom' ? 'horde' : 'kingdom';
      world.events.push({ type: 'win', faction: world.winner, x: b.x });
    }
  }
}

/** Run a computer-vs-computer world on until the armies have been fighting for a few seconds. Returns where. */
export function skipToBattle(world, fightFor = 4, limit = 400) {
  let x = world.width / 2, until = limit;
  while (!world.over && world.t < until) {
    step(world);
    const hit = world.events.find((e) => e.type === 'hit');
    if (!hit) continue;
    x = hit.x;
    if (until === limit) until = Math.min(limit, world.t + fightFor);
  }
  return x;
}

export function countUnits(world, faction, type) {
  let n = 0;
  for (const u of world.units) if (u.faction === faction && u.state !== 'dead' && (!type || u.type === type)) n++;
  return n;
}

export { UNIT_TYPES };
