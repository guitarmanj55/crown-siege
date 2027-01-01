// The four warlords who end the campaign's regions: what each one does besides fighting. Their stats are in factions.js
// (boss: true), how they look is in render/parts.js. A boss can't be trained; a battle puts it on the field with `start`.
import { enemyOf } from './factions.js';
import { spawnUnit } from './economy.js';
import { nearestOf, unitsNear, damageUnit, shove } from './combat.js';

// every: seconds between uses of its power, counted only while foes are within REACH. Ranges in world units.
export const BOSSES = {
  goblinKing: { power: 'summon', every: 13, n: 2, type: 'ranged', most: 6 },
  warlord: { power: 'rage', every: 12, time: 6, reach: 280 },
  highShaman: { power: 'storm', every: 11, storm: { radius: 75, damage: 50, delay: 1.3 }, reach: 520 },
  trollKing: { power: 'slam', every: 8, reach: 120, damage: 40, push: 45 },
};
export const RAGE = 1.35; // how much faster enraged troops walk and strike
export const BOUNTY = 200; // gold for the side that fells a boss
export const SHAKEN = 20; // seconds its own side hangs back after that
const REACH = 460;

/** The living boss of a battle, or null. */
export const bossOf = (world) => world.units.find((u) => u.boss && u.state !== 'dead') || null;

/** One step of a boss's power. Its walking and its blows are those of any soldier. */
export function stepBoss(world, u, dt) {
  const b = BOSSES[u.type], foe = enemyOf(u.faction);
  if (u.inside || !nearestOf(world, foe, u.x, REACH)) return;
  u.powerT += dt;
  if (u.powerT < b.every) return;
  if (POWERS[b.power](world, u, b, foe)) {
    u.powerT = 0;
    world.events.push({ type: 'power', power: b.power, faction: u.faction, unit: u.type, x: u.x });
  }
}

// Each returns false when there is nothing to use it on yet.
const POWERS = {
  summon(world, u, b) {
    const room = b.most - world.units.filter((v) => v.calledBy === u.id && v.state !== 'dead').length;
    for (let i = 0; i < Math.min(b.n, room); i++) {
      const back = world.factions[u.faction].dir * (30 + i * 22);
      spawnUnit(world, u.faction, b.type, u.x - back, 0).calledBy = u.id;
    }
    return room > 0;
  },
  rage(world, u, b) {
    for (const v of unitsNear(world, u.faction, u.x, b.reach)) if (v.type !== 'worker') v.rageT = b.time;
    return true;
  },
  storm(world, u, b, foe) {
    const near = unitsNear(world, foe, u.x, b.reach).filter((v) => v.type !== 'worker' && v.state !== 'dead');
    let x = 0, most = 0;
    for (const v of near) {
      const n = near.filter((o) => Math.abs(o.x - v.x) <= b.storm.radius).length;
      if (n > most) { most = n; x = v.x; }
    }
    if (most) world.pendingSpells.push({ spell: 'storm', def: b.storm, faction: u.faction, x, t: b.storm.delay });
    return most > 0;
  },
  slam(world, u, b, foe) {
    const hit = unitsNear(world, foe, u.x, b.reach).filter((v) => v.type !== 'worker' && v.state !== 'dead');
    for (const v of hit) {
      damageUnit(world, v, b.damage, u.faction, true);
      shove(world, v, world.factions[u.faction].dir, b.push, 0.5);
    }
    return hit.length > 0;
  },
};
