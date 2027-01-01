// Army commands: garrison (shelter in the keep), defend (hold a line in front of the base), attack (march).
// Workers ignore these and keep mining.
import { enemyOf } from './factions.js';
import { CHOICE } from './upgrades.js';
import { MASTERY } from './barracks.js';
import { moveToward } from './economy.js';
import { nearestEnemy, startAttack, advanceAttack, buildingFace } from './combat.js';

export const STANCES = ['garrison', 'defend', 'attack'];
export const LEASH = 260; // how far past the defend line defenders will chase
export const HEAL_INSIDE = 12; // hp/s while garrisoned

// Formation depth per type, relative to the line: tanks in front, archers behind.
const SLOT = { giant: 50, tank: 34, melee: 6, mage: -60, ranged: -90 };

export function setStance(world, faction, stance) {
  if (!STANCES.includes(stance)) return false;
  world.factions[faction].stance = stance;
  return true;
}

/** A raider heads for the nearest miner, stopping only for soldiers in its face. False once there are none left. */
function stepRaider(world, u, dt, s, speed) {
  const foe = enemyOf(u.faction);
  let miner = null, md = Infinity, guard = null, gd = 90;
  for (const v of world.index[foe]) {
    if (v.state === 'dead') continue;
    const d = Math.abs(v.x - u.x);
    if (v.type === 'worker') { if (d < md) { md = d; miner = v; } } else if (d < gd) { gd = d; guard = v; }
  }
  if (!miner) return false;
  const t = guard || miner;
  const dx = t.x - u.x;
  if (Math.abs(dx) <= s.range) {
    u.facing = dx >= 0 ? 1 : -1;
    if (!startAttack(u, t)) u.state = 'idle';
  } else moveToward(u, t.x - Math.sign(dx) * s.range * 0.8, speed, dt);
  return true;
}

export function stepSoldier(world, u, dt) {
  const f = world.factions[u.faction];
  const s = f.units[u.type];
  const speed = u.slowT > 0 ? s.speed * MASTERY.frost.mul : s.speed;
  const home = world.buildings[u.faction];
  const dir = f.dir;

  if (f.choice.armour === 'medics' && u.calmT <= 0 && !u.inside && (u.x - home.x) * dir < CHOICE.medics.reach) u.hp = Math.min(u.maxHp, u.hp + CHOICE.medics.heal * dt);
  if (advanceAttack(world, u, dt)) return;

  if (u.raid) {
    if (stepRaider(world, u, dt, s, speed)) return;
    u.raid = false; // the miners are gone: back to the army
  }

  if (f.stance === 'garrison') {
    if (u.inside) {
      u.hp = Math.min(u.maxHp, u.hp + HEAL_INSIDE * dt);
      return;
    }
    if (moveToward(u, home.x, speed * 1.15, dt)) { u.inside = true; u.state = 'idle'; }
    return;
  }

  if (u.inside) {
    u.inside = false;
    u.x = home.x + dir * (home.halfW * 0.5);
  }

  let enemy = nearestEnemy(world, u, s.aggro);
  if (enemy && f.stance === 'defend' && (enemy.x - f.defendX) * dir > LEASH) enemy = null;

  if (enemy) {
    const reach = s.range + (s.projectile ? -u.jitter * 40 : u.jitter * 6);
    const dx = enemy.x - u.x;
    if (Math.abs(dx) <= reach) {
      u.facing = dx >= 0 ? 1 : -1;
      if (!startAttack(u, enemy)) u.state = 'idle';
    } else {
      moveToward(u, enemy.x - Math.sign(dx) * reach * 0.8, speed, dt);
    }
    return;
  }

  if (f.stance === 'attack') {
    const eb = world.buildings[enemyOf(u.faction)];
    const face = buildingFace(eb, world.factions[eb.faction].dir);
    const reach = s.range + (s.projectile ? -u.jitter * 60 : u.jitter * 4) - 2;
    const dist = (face - u.x) * dir;
    if (dist <= reach) {
      u.facing = dir;
      if (!startAttack(u, null)) u.state = 'idle';
    } else {
      moveToward(u, face - dir * reach, speed, dt);
    }
    return;
  }

  // Defend: take up a slot on the line.
  const tx = f.defendX + dir * (SLOT[u.type] + (u.jitter - 0.5) * 110);
  if (moveToward(u, tx, speed, dt)) {
    u.state = 'idle';
    u.facing = dir;
  }
}
