// Targeting, melee and ranged attacks, projectiles, damage, and the buildings' own arrows.
import { STATS, enemyOf, versus } from './factions.js';
import { arrowMul, armourPlus, CHOICE } from './upgrades.js';
import { MASTERY } from './barracks.js';
import { BOUNTY, SHAKEN } from './bosses.js';

export const ATTACK_ANIM = 0.6; // seconds a swing or throw takes to play
export const HIT_AT = 0.3; // seconds into the swing when the blow lands or the missile leaves
export const KEEP_RANGE = 360;
export const KEEP_DAMAGE = 16;
export const KEEP_COOLDOWN = 1.1;
// Siege: from SIEGE_START the walls crack and buildings take ever more damage, so long stalemates end.
export const SIEGE_START = 480;
export const SIEGE_RAMP = 120; // seconds for each extra +100% damage to buildings

export function siegeMul(world) {
  return world.t < world.siegeStart ? 1 : 1 + (world.t - world.siegeStart) / SIEGE_RAMP;
}

/** Per faction, the units that can be hit (alive, outside), sorted by x. */
export function buildIndex(world) {
  const k = world.index.kingdom;
  const h = world.index.horde;
  k.length = 0;
  h.length = 0;
  for (const u of world.units) {
    if (u.state === 'dead' || u.inside) continue;
    (u.faction === 'kingdom' ? k : h).push(u);
  }
  k.sort(byX);
  h.sort(byX);
}
function byX(a, b) { return a.x - b.x; }

/** Nearest unit of `faction` to x within maxDist, or null. Binary search on the sorted index. */
export function nearestOf(world, faction, x, maxDist) {
  const arr = world.index[faction];
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].x < x) lo = mid + 1; else hi = mid;
  }
  let best = null;
  let bd = maxDist;
  for (const i of [lo - 1, lo]) {
    const u = arr[i];
    if (!u) continue;
    const d = Math.abs(u.x - x);
    if (d <= bd) { bd = d; best = u; }
  }
  return best;
}

export function nearestEnemy(world, u, maxDist) {
  return nearestOf(world, enemyOf(u.faction), u.x, maxDist);
}

/** All units of `faction` with |x - cx| <= r. */
export function unitsNear(world, faction, cx, r) {
  const out = [];
  for (const u of world.index[faction]) {
    if (u.x < cx - r) continue;
    if (u.x > cx + r) break;
    out.push(u);
  }
  return out;
}

/** What is left of a missile's damage behind a raised shield or a bulwark. */
function sheltered(world, target, missile) {
  const f = world.factions[target.faction];
  let k = 1;
  if (missile === 'arrow' && f.units[target.type].mastery === 'shield') k *= MASTERY.shield;
  if (f.units.tank.mastery === 'bulwark' && target.type !== 'tank') {
    const r = MASTERY.bulwark.reach / 2; // the strip just in front of the target
    if (unitsNear(world, target.faction, target.x + f.dir * r, r).some((u) => u.type === 'tank' && u.state !== 'dead')) k *= MASTERY.bulwark.mul;
  }
  return k;
}

/** missile: 'arrow' (arrows, spears, bolts), 'orb' or 'rock' when it came through the air. */
export function damageUnit(world, target, amount, byFaction, ignoreArmor = false, missile = '') {
  if (target.state === 'dead') return;
  const f = world.factions[target.faction];
  const s = f.units[target.type];
  const forged = target.type === 'worker' ? 0 : armourPlus(f);
  const armor = ignoreArmor ? 0 : s.armor + forged;
  let dmg = Math.max(1, (missile ? amount * sheltered(world, target, missile) : amount) - armor);
  if (target.wardT > 0) dmg *= MASTERY.ward.mul;
  target.hp -= dmg;
  target.hitT = 0.15;
  target.calmT = CHOICE.medics.calm;
  if (target.hp <= 0) {
    target.hp = 0;
    target.state = 'dead';
    target.deadT = 0;
    target.atkT = -1;
    world.factions[target.faction].stats.lost++;
    if (byFaction) world.factions[byFaction].stats.kills++;
    world.events.push({ type: 'death', faction: target.faction, unit: target.type, x: target.x, z: target.z });
    if (target.boss) bossFell(world, target, f);
    if (s.mastery === 'laststand') {
      world.events.push({ type: 'stomp', faction: target.faction, x: target.x });
      for (const u of unitsNear(world, enemyOf(target.faction), target.x, MASTERY.laststand.reach)) damageUnit(world, u, MASTERY.laststand.damage, target.faction, true);
    }
  }
}

/** A boss's death pays the other side, and its own falls back for a while. */
function bossFell(world, u, f) {
  const foe = world.factions[enemyOf(u.faction)];
  foe.gold += BOUNTY;
  f.stance = 'defend';
  if (f.ai) f.ai.shaken = world.t + SHAKEN;
  world.events.push({ type: 'bossDown', faction: u.faction, unit: u.type, x: u.x, amount: BOUNTY });
}

/** Fire arrows: burning hurts in small ticks that ignore armour. */
export function stepBurn(world, u, dt) {
  const c = CHOICE.fire;
  const before = Math.ceil(u.burnT / c.tick);
  u.burnT = Math.max(0, u.burnT - dt);
  if (Math.ceil(u.burnT / c.tick) < before) damageUnit(world, u, c.damage, enemyOf(u.faction), true);
}

export function damageBuilding(world, b, amount) {
  if (b.hp <= 0) return;
  b.hp = Math.max(0, b.hp - amount * siegeMul(world));
  b.hitT = 0.2;
  world.events.push({ type: 'buildingHit', faction: b.faction, x: b.x });
}

/** Face of the building that attackers reach first. */
export function buildingFace(b, dir) {
  return b.x + dir * b.halfW;
}

/** Start a swing at a unit (or the building if target is null) when off cooldown. */
export function startAttack(u, target) {
  if (u.atkT >= 0 || u.cd > 0) return false;
  u.atkT = 0;
  u.hitDone = false;
  u.cd = STATS[u.type].cooldown;
  u.charged = u.ran >= MASTERY.charge.run;
  u.ran = 0;
  u.calmT = CHOICE.medics.calm;
  u.targetId = target ? target.id : 0;
  u.targetBuilding = !target;
  u.state = 'attack';
  return true;
}

/** Advance a swing in progress. Returns true while the unit is busy swinging. */
export function advanceAttack(world, u, dt) {
  if (u.atkT < 0) return false;
  u.atkT += dt;
  u.state = 'attack';
  if (!u.hitDone && u.atkT >= HIT_AT) {
    u.hitDone = true;
    resolveHit(world, u);
    if (u.state === 'dead') return true; // on a spiked shield
  }
  if (u.atkT >= ATTACK_ANIM) { u.atkT = -1; u.state = 'idle'; }
  return u.atkT >= 0;
}

function resolveHit(world, u) {
  const s = world.factions[u.faction].units[u.type];
  const foe = enemyOf(u.faction);
  if (u.targetBuilding) {
    const b = world.buildings[foe];
    if (s.bomb) { damageBuilding(world, b, s.wall); explode(world, u, s, foe, u.x); return; }
    if (s.projectile) fire(world, u.faction, u.x, -34, null, b, s.damage, missileKind(s), u.type);
    else damageBuilding(world, b, s.damage);
    if (!s.projectile) world.events.push({ type: 'hit', faction: u.faction, unit: u.type, x: buildingFace(b, world.factions[foe].dir), z: u.z, building: true });
    return;
  }
  const t = world.unitById.get(u.targetId);
  if (!t || t.state === 'dead' || t.inside) return;
  if (s.bomb) { explode(world, u, s, foe, t.x); return; }
  if (s.projectile) {
    fire(world, u.faction, u.x, -34, t, null, s.damage, missileKind(s), u.type);
  } else if (Math.abs(t.x - u.x) <= s.range + 24) {
    const charge = u.charged && s.mastery === 'charge' ? MASTERY.charge.mul : 1;
    damageUnit(world, t, s.damage * charge * versus(u.type, t.type), u.faction);
    world.events.push({ type: 'hit', faction: u.faction, unit: u.type, x: (t.x + u.x) / 2, z: t.z });
    if (s.mastery === 'bash' && ++u.blows % MASTERY.bash.every === 0) knockBack(world, t, world.factions[u.faction].dir);
    if (s.splash) {
      for (const v of splashed(world, foe, t.x, s, t)) {
        damageUnit(world, v, s.damage * s.splashMul * versus(u.type, v.type), u.faction);
      }
      world.events.push({ type: 'stomp', faction: u.faction, x: t.x });
    }
    if (t.type !== 'worker' && world.factions[foe].choice.armour === 'spiked') damageUnit(world, u, CHOICE.spiked, foe, true);
  }
}

/** Shoved back, its swing broken off. Giants and bosses don't budge. */
export function shove(world, t, dir, push, stun) {
  if (t.state === 'dead' || STATS[t.type].big) return;
  t.x = Math.max(0, Math.min(world.width, t.x + dir * push));
  t.atkT = -1;
  t.cd = Math.max(t.cd, stun);
}
/** Shield Bash. */
const knockBack = (world, t, dir) => shove(world, t, dir, MASTERY.bash.push, MASTERY.bash.stun);

/** A bomber goes up at x, with everyone near. Armour doesn't help. */
function explode(world, u, s, foe, x) {
  const [first, ...rest] = splashed(world, foe, x, s, null);
  if (first) damageUnit(world, first, s.damage, u.faction, true);
  for (const v of rest) damageUnit(world, v, s.damage * s.splashMul, u.faction, true);
  world.events.push({ type: 'blast', faction: u.faction, x, y: -12, hits: first ? rest.length + 1 : 0, fire: true });
  damageUnit(world, u, u.hp + 1, '', true);
}

/** Who else a splash at x reaches: nearest first, and only so many, as troops bunch up in the one lane. */
function splashed(world, foe, x, s, target) {
  const near = unitsNear(world, foe, x, s.splash).filter((u) => u !== target && u.state !== 'dead');
  near.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  return near.slice(0, s.splashMax);
}

function missileKind(s) { return s.magic ? 'orb' : s.rock ? 'rock' : 'missile'; }

function fire(world, faction, x, y, target, building, dmg, kind, from) {
  const tx = target ? target.x : buildingFace(building, world.factions[enemyOf(faction)].dir);
  const dist = Math.abs(tx - x);
  const speed = from === 'ballista' ? CHOICE.ballista.speed : (STATS[from] && STATS[from].projSpeed) || 440;
  const orb = kind === 'orb';
  world.projectiles.push({
    faction, kind, from, sx: x, sy: y, x, y, angle: 0,
    targetId: target ? target.id : 0, building: !!building, lastX: tx,
    dmg, t: 0, dur: Math.max(0.25, dist / speed), arc: Math.min(orb ? 30 : 90, dist * (orb ? 0.08 : 0.22)),
  });
  world.events.push({ type: 'shoot', faction, unit: from, x });
}

function stepProjectiles(world, dt) {
  const keep = [];
  for (const p of world.projectiles) {
    p.t += dt;
    const foe = enemyOf(p.faction);
    let tgt = null;
    if (p.building) p.lastX = buildingFace(world.buildings[foe], world.factions[foe].dir);
    else {
      tgt = world.unitById.get(p.targetId);
      if (tgt && tgt.state !== 'dead' && !tgt.inside) p.lastX = tgt.x;
      else tgt = null;
    }
    const k = Math.min(1, p.t / p.dur);
    const ty = p.building ? -60 : -24;
    const nx = p.sx + (p.lastX - p.sx) * k;
    const ny = p.sy + (ty - p.sy) * k - Math.sin(Math.PI * k) * p.arc;
    p.angle = Math.atan2(ny - p.y, nx - p.x);
    p.x = nx;
    p.y = ny;
    if (k >= 1) {
      if (p.building) damageBuilding(world, world.buildings[foe], p.dmg);
      else if (p.kind === 'orb' || p.kind === 'rock') blast(world, p, tgt);
      else if (tgt) {
        damageUnit(world, tgt, p.dmg * versus(p.from, tgt.type), p.faction, false, 'arrow');
        afterArrow(world, p, tgt);
        world.events.push({ type: 'hit', faction: p.faction, unit: p.from, x: tgt.x, z: tgt.z, missile: true });
      }
      if (p.kind === 'orb' && p.building) world.events.push({ type: 'blast', faction: p.faction, x: p.lastX, y: -60, hits: 0 });
      continue;
    }
    keep.push(p);
  }
  world.projectiles = keep;
}

/** What an arrow does beyond its hit: fire spreads to one foe beside the target, a piercing one goes on to the next. */
function afterArrow(world, p, tgt) {
  const f = world.factions[p.faction];
  const foe = enemyOf(p.faction);
  if (p.from === 'keep' && f.choice.arrows === 'fire') {
    tgt.burnT = CHOICE.fire.time;
    const [next] = splashed(world, foe, tgt.x, { splash: CHOICE.fire.spread, splashMax: 1 }, tgt);
    if (next) next.burnT = CHOICE.fire.time;
  } else if (p.from === 'ranged' && f.units.ranged.mastery === 'pierce') {
    const r = MASTERY.pierce.reach / 2; // the strip just behind the target
    const [next] = splashed(world, foe, tgt.x + f.dir * r, { splash: r, splashMax: 99 }, tgt).sort((a, b) => Math.abs(a.x - tgt.x) - Math.abs(b.x - tgt.x));
    if (next) damageUnit(world, next, p.dmg * MASTERY.pierce.mul * versus('ranged', next.type), p.faction, false, 'arrow');
  }
}

/** An orb or a rock lands: full damage to its target, splash to the foes around it. An orb ignores armour. */
function blast(world, p, tgt) {
  const s = world.factions[p.faction].units[p.from];
  const foe = enemyOf(p.faction);
  const x = p.lastX;
  const frost = s.mastery === 'frost', orb = p.kind === 'orb';
  let hits = 0;
  if (tgt) { damageUnit(world, tgt, p.dmg * versus(p.from, tgt.type), p.faction, orb, p.kind); if (frost) tgt.slowT = MASTERY.frost.time; hits++; }
  for (const u of splashed(world, foe, x, s, tgt)) {
    damageUnit(world, u, p.dmg * s.splashMul * versus(p.from, u.type), p.faction, orb, p.kind);
    if (frost) u.slowT = MASTERY.frost.time;
    hits++;
  }
  world.events.push(orb ? { type: 'blast', faction: p.faction, x, y: -10, hits } : { type: 'stomp', faction: p.faction, x });
}

/** The ballista: a heavy bolt every few seconds at the toughest foe in range. */
function stepBallista(world, b, dt) {
  const c = CHOICE.ballista;
  b.boltCd = Math.max(0, (b.boltCd || 0) - dt);
  if (b.boltCd > 0) return;
  let t = null;
  for (const u of unitsNear(world, enemyOf(b.faction), b.x, KEEP_RANGE + b.halfW)) if (u.state !== 'dead' && (!t || u.hp > t.hp)) t = u;
  if (!t) return;
  fire(world, b.faction, b.x + world.factions[b.faction].dir * 20, -150, t, null, c.damage * (STATS[t.type].big ? c.giant : 1), 'bolt', 'ballista');
  b.boltCd = c.every;
}

/** Each building shoots arrows at the nearest enemy in range; garrisoned units add arrows. */
function stepBuildings(world, dt) {
  for (const id of ['kingdom', 'horde']) {
    const b = world.buildings[id];
    if (b.hitT > 0) b.hitT -= dt;
    if (world.factions[id].choice.arrows === 'ballista') stepBallista(world, b, dt);
    if (b.cd > 0) { b.cd -= dt; continue; }
    const foe = enemyOf(id);
    const t = nearestOf(world, foe, b.x, KEEP_RANGE + b.halfW);
    if (!t) continue;
    let inside = 0;
    for (const u of world.units) if (u.inside && u.faction === id && u.type !== 'worker') inside++;
    const shots = 1 + Math.min(4, Math.floor(inside / 2));
    const targets = unitsNear(world, foe, b.x, KEEP_RANGE + b.halfW);
    for (let i = 0; i < shots; i++) {
      const tt = targets.length ? targets[(i * 7 + Math.floor(world.t)) % targets.length] : t;
      fire(world, id, b.x + world.factions[id].dir * 20, -150, tt, null, KEEP_DAMAGE * arrowMul(world.factions[id]), 'arrow', 'keep');
    }
    b.cd = KEEP_COOLDOWN;
  }
}

export function stepCombat(world, dt) {
  if (!world.siege && world.t >= world.siegeStart) {
    world.siege = true;
    world.events.push({ type: 'siege', x: world.width / 2 });
  }
  stepProjectiles(world, dt);
  stepBuildings(world, dt);
}
