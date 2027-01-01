// Keep upgrades bought with gold during a battle; they last for that battle only. Both sides use them.
// Two plain tiers each, then a third that is one of two choices: f.keep[id] is the tier, f.choice[id] the one picked.
import { STATS } from './factions.js';

export const KEEP_UPGRADES = {
  arrows: { name: 'Arrows', desc: 'Damage +50%', costs: [150, 250, 400], choices: [
    { id: 'fire', name: 'Fire Arrows', desc: 'Foes burn for 3 seconds' },
    { id: 'ballista', name: 'Ballista', desc: 'Heavy bolts, double on giants' }] },
  drill: { name: 'Drill Yard', desc: 'Training +25%', costs: [200, 350, 500], choices: [
    { id: 'veterans', name: 'Veterans', desc: 'New soldiers +20% health' },
    { id: 'levy', name: 'Levy', desc: 'Footmen cost 25% less' }] },
  armour: { name: 'Armour', desc: 'Blows hurt −1', costs: [300, 500, 750], choices: [
    { id: 'spiked', name: 'Spiked Armour', desc: 'Attackers hurt themselves' },
    { id: 'medics', name: 'Field Medics', desc: 'Soldiers heal near the keep' }] },
  mines: { name: 'Mines', desc: 'Gold +12%', costs: [200, 350, 400], choices: [
    { id: 'rush', name: 'Gold Rush', desc: '600 gold at once', gold: 600 },
    { id: 'vein', name: 'Crystal Vein', desc: 'Mana +60%' }] },
};
export const CHOICE_TIER = 2; // from here the next tier is a choice

// The choices' numbers, in one place for tuning.
export const CHOICE = {
  fire: { time: 3, tick: 0.5, damage: 5, spread: 50 },
  ballista: { damage: 110, every: 3.5, giant: 2, speed: 720 },
  veterans: 1.2,
  levy: 0.75,
  spiked: 8,
  medics: { heal: 4, reach: 760, calm: 3 }, // hp a second, within `reach` of the keep, `calm` seconds after the last blow
  vein: 1.6,
};

const plain = (f, id) => Math.min(CHOICE_TIER, f.keep[id]);
export const arrowMul = (f) => 1 + 0.5 * plain(f, 'arrows');
export const drillMul = (f) => 1 + 0.25 * plain(f, 'drill');
export const armourPlus = (f) => plain(f, 'armour');
export const mineMul = (f) => 1 + 0.12 * plain(f, 'mines');
export const manaMul = (f) => (f.choice.mines === 'vein' ? CHOICE.vein : 1);

/** What a unit costs this side now. */
export function costOf(f, type) {
  const c = STATS[type].cost;
  return type === 'melee' && f.choice.drill === 'levy' ? { gold: Math.round(c.gold * CHOICE.levy), mana: c.mana } : c;
}

/** Returns '' if the faction can buy the next tier now, else a short reason. */
export function upgradeBlock(world, faction, id) {
  const up = KEEP_UPGRADES[id];
  if (!up) return 'unknown';
  const f = world.factions[faction];
  if (f.locked.has('keep')) return 'locked';
  const cost = up.costs[f.keep[id]];
  if (cost === undefined) return 'max';
  return f.gold < cost ? 'gold' : '';
}

/** Buy the next tier. The third needs `choice`, one of the upgrade's two. */
export function buyKeepUpgrade(world, faction, id, choice) {
  if (world.over || upgradeBlock(world, faction, id)) return false;
  const up = KEEP_UPGRADES[id];
  const f = world.factions[faction];
  const pick = f.keep[id] >= CHOICE_TIER ? up.choices.find((c) => c.id === choice) : null;
  if (pick === undefined) return false;
  f.gold -= up.costs[f.keep[id]];
  f.keep[id]++;
  if (pick) {
    f.choice[id] = pick.id;
    f.gold += pick.gold || 0;
  }
  world.events.push({ type: 'upgrade', faction, id, tier: f.keep[id], x: f.buildingX });
  return true;
}
