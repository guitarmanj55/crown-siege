// Gold, mana, population, the training queue and the mining loop.
import { STATS, FACTIONS, enemyOf } from './factions.js';
import { drillMul, mineMul, manaMul, costOf, CHOICE } from './upgrades.js';
import { MASTERY } from './barracks.js';
import { nearestOf } from './combat.js';

export const POP_CAP = 40;
export const QUEUE_MAX = 5;
export const MANA_CAP = 200;
export const GOLD_PER_TRIP = 20;
export const MINE_TIME = 2.4;
export const MANA_PASSIVE = 0.5; // per second, from the crystal on its own
export const MANA_PER_WORKER = 0.9; // per second, per worker tending the crystal
export const CRYSTAL_CAP = 2;
export const GOLD_PASSIVE = 1.5; // per second, the treasury's trickle, so a side whose miners all die can still rebuild
export const SELL_REFUND = 0.5; // share of a sold unit's gold given back, times the health it has left

export function popUsed(world, faction) {
  let n = 0;
  for (const u of world.units) if (u.faction === faction && u.state !== 'dead' && !u.leaving) n += STATS[u.type].pop;
  for (const q of world.factions[faction].queue) n += STATS[q.type].pop;
  return n;
}

/** Returns '' if the faction can queue this unit now, else a short reason. */
export function trainBlock(world, faction, type) {
  const f = world.factions[faction];
  const s = STATS[type];
  if (!s || s.boss || !FACTIONS[faction].units[type]) return 'unknown';
  if (f.locked.has(type)) return 'locked';
  if (f.queue.length >= QUEUE_MAX) return 'queue';
  if (popUsed(world, faction) + s.pop > POP_CAP) return 'pop';
  const cost = costOf(f, type);
  if (f.gold < cost.gold) return 'gold';
  if (f.mana < cost.mana) return 'mana';
  return '';
}

export function train(world, faction, type) {
  if (trainBlock(world, faction, type)) return false;
  const f = world.factions[faction];
  const cost = costOf(f, type);
  f.gold -= cost.gold;
  f.mana -= cost.mana;
  f.queue.push({ type, t: 0, gold: cost.gold });
  return true;
}

/** Units of a type that could be sold: alive, not already leaving. */
export function sellableCount(world, faction, type) {
  let n = 0;
  for (const u of world.units) if (u.faction === faction && u.type === type && u.state !== 'dead' && !u.leaving) n++;
  return n;
}

/**
 * Sell one unit of a type to free its population place. A queued one is cancelled first (full refund);
 * otherwise the most wounded walks home (stepLeaving). Between equals: nearest the keep, empty-handed first.
 */
export function sellUnit(world, faction, type) {
  const f = world.factions[faction];
  const s = STATS[type];
  if (!s) return false;
  for (let i = f.queue.length - 1; i >= 0; i--) {
    if (f.queue[i].type !== type) continue;
    f.gold += f.queue[i].gold;
    f.queue.splice(i, 1);
    f.mana = Math.min(MANA_CAP, f.mana + s.cost.mana);
    return true;
  }
  let pick = null;
  let best = Infinity;
  for (const u of world.units) {
    if (u.faction !== faction || u.type !== type || u.state === 'dead' || u.leaving) continue;
    const d = Math.round((u.hp / u.maxHp) * 100) * 10000 + Math.abs(u.x - f.buildingX) + (u.carry ? 2000 : 0);
    if (d < best) { best = d; pick = u; }
  }
  if (!pick) return false;
  pick.leaving = true;
  pick.job = null;
  pick.atkT = -1;
  return true;
}

/** A sold unit walks to its keep, hands over what it carries, and pays a refund for the health it has left. */
export function stepLeaving(world, u, dt) {
  const f = world.factions[u.faction];
  const s = f.units[u.type];
  if (!moveToward(u, f.buildingX, s.speed * 1.2, dt)) return;
  const mined = u.carry * f.incomeMul * mineMul(f);
  const refund = u.paid * SELL_REFUND * (u.hp / u.maxHp);
  f.gold += mined + refund;
  f.stats.gold += mined;
  world.events.push({ type: 'coin', faction: u.faction, x: u.x, amount: Math.round(mined + refund) });
  u.gone = true;
}

export function spawnUnit(world, faction, type, x, paid) {
  const f = world.factions[faction];
  const b = world.buildings[faction];
  const s = f.units[type];
  const hp = type !== 'worker' && f.choice.drill === 'veterans' ? s.hp * CHOICE.veterans : s.hp;
  const u = {
    id: world.nextId++,
    faction,
    type,
    x: x ?? (b ? b.x + f.dir * (b.halfW * 0.4) : f.buildingX),
    z: (world.rng() - 0.5) * 28,
    hp,
    maxHp: hp,
    paid: paid ?? costOf(f, type).gold, // what selling it is worth half of
    state: 'idle',
    facing: f.dir,
    cd: 0,
    atkT: -1,
    hitDone: false,
    hitT: 0,
    targetId: 0,
    targetBuilding: false,
    inside: false,
    jitter: world.rng(),
    walk: world.rng() * 6,
    deadT: 0,
    job: null,
    phase: 'go',
    carry: 0,
    workT: 0,
    ran: 0, // distance walked since its last blow (Charge)
    blows: 0, // blows landed (Shield Bash)
    calmT: 0, // seconds until it counts as out of the fight (Field Medics)
    slowT: 0, // frost
    burnT: 0, // fire arrows
    mendT: 0, // seconds until a healer can mend it again
    wardT: 0, // Ward
    rageT: 0, // the Iron Warlord's war cry
    boss: !!s.boss,
    powerT: 0, // a boss's power building up
  };
  world.units.push(u);
  world.unitById.set(u.id, u);
  world.events.push({ type: 'spawn', faction, unit: type, x: u.x });
  return u;
}

export function stepEconomy(world, dt) {
  for (const id of ['kingdom', 'horde']) {
    const f = world.factions[id];
    f.mana = Math.min(MANA_CAP, f.mana + MANA_PASSIVE * manaMul(f) * dt);
    f.gold += GOLD_PASSIVE * f.incomeMul * dt;
    for (const k in f.spellCd) if (f.spellCd[k] > 0) f.spellCd[k] = Math.max(0, f.spellCd[k] - dt);
    const q = f.queue[0];
    if (q) {
      q.t += dt * drillMul(f);
      if (q.t >= STATS[q.type].trainTime) {
        f.queue.shift();
        spawnUnit(world, id, q.type, undefined, q.gold);
        f.stats.trained++;
        f.stats.byType[q.type] = (f.stats.byType[q.type] || 0) + 1;
      }
    }
  }
}

function pickJob(world, faction) {
  const counts = { mine0: 0, mine1: 0, crystal: 0 };
  let n = 1;
  for (const u of world.units) {
    if (u.faction !== faction || u.type !== 'worker' || u.state === 'dead' || !u.job) continue;
    counts[u.job]++;
    n++;
  }
  const crystalWant = Math.min(CRYSTAL_CAP, Math.floor((n + 1) / 3));
  if (counts.crystal < crystalWant) return 'crystal';
  return counts.mine1 < counts.mine0 ? 'mine1' : 'mine0';
}

/** Move u toward x; returns true once there. */
export function moveToward(u, x, speed, dt) {
  const dx = x - u.x;
  if (Math.abs(dx) <= 3) { u.x = x; return true; }
  u.facing = dx > 0 ? 1 : -1;
  const d = Math.min(Math.abs(dx), speed * dt);
  u.x += u.facing * d;
  u.walk += d * 0.09;
  u.ran += d;
  u.state = 'walk';
  return false;
}

/** Bank what a miner carries. */
function handOver(world, f, u) {
  const g = u.carry * f.incomeMul * mineMul(f);
  f.gold += g;
  f.stats.gold += g;
  world.events.push({ type: 'coin', faction: u.faction, x: u.x, amount: Math.round(g) });
  u.carry = 0;
}

/** Quick Feet: a miner that was hit runs for the keep, waits for the coast to clear, and goes back. True while it does. */
function stepFleeing(world, u, dt) {
  const f = world.factions[u.faction];
  const m = MASTERY.feet;
  if (u.hitT > 0 && !u.inside) u.flee = true;
  if (!u.flee) return false;
  if (!u.inside) {
    if (!moveToward(u, f.buildingX, f.units.worker.speed * m.speed, dt)) return true;
    if (u.carry) handOver(world, f, u);
    u.inside = true;
    u.state = 'idle';
    u.workT = 0;
    return true;
  }
  u.workT += dt;
  u.hp = Math.min(u.maxHp, u.hp + m.heal * dt);
  if (u.workT < m.hide || (u.workT < m.longest && nearestOf(world, enemyOf(u.faction), f.mines[1], m.clear))) return true;
  u.inside = false;
  u.flee = false;
  u.phase = 'go';
  u.workT = 0;
  return false;
}

export function stepWorker(world, u, dt) {
  const f = world.factions[u.faction];
  const s = f.units.worker;
  const speed = s.speed;
  if (s.mastery === 'feet' && stepFleeing(world, u, dt)) return;
  if (!u.job) u.job = pickJob(world, u.faction);
  if (u.job === 'crystal') {
    const tx = f.crystalX + (u.jitter - 0.5) * 30;
    if (u.phase === 'work' || moveToward(u, tx, speed, dt)) {
      u.phase = 'work';
      u.state = 'mine';
      u.facing = f.crystalX > u.x ? 1 : -1;
      u.workT += dt;
      f.mana = Math.min(MANA_CAP, f.mana + MANA_PER_WORKER * f.incomeMul * manaMul(f) * dt);
    }
    return;
  }
  const mineX = f.mines[u.job === 'mine1' ? 1 : 0];
  if (u.phase === 'go') {
    // Stand on the near side of the mine, spread a little.
    const tx = mineX - f.dir * (14 + u.jitter * 20);
    if (moveToward(u, tx, speed, dt)) { u.phase = 'work'; u.workT = 0; }
  } else if (u.phase === 'work') {
    u.state = 'mine';
    u.facing = mineX > u.x ? 1 : -1;
    u.workT += dt;
    if (u.workT >= MINE_TIME) { u.carry = s.mastery === 'pockets' ? GOLD_PER_TRIP * MASTERY.pockets : GOLD_PER_TRIP; u.phase = 'back'; }
  } else {
    if (moveToward(u, f.buildingX, speed, dt)) {
      handOver(world, f, u);
      u.phase = 'go';
    }
  }
}
