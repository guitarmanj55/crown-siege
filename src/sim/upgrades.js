// Keep upgrades bought with gold during a battle; they last for that battle only. Both sides use them.

export const KEEP_UPGRADES = {
  arrows: { name: 'Sharper Arrows', desc: 'Arrows +50%', costs: [150, 250, 400] },
  drill: { name: 'Drill Yard', desc: 'Train 25% faster', costs: [200, 350, 500] },
  armour: { name: 'Forged Armour', desc: 'Blows hurt 1 less', costs: [300, 500, 750] },
};

export const arrowMul = (f) => 1 + 0.5 * f.keep.arrows;
export const drillMul = (f) => 1 + 0.25 * f.keep.drill;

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

export function buyKeepUpgrade(world, faction, id) {
  if (world.over || upgradeBlock(world, faction, id)) return false;
  const f = world.factions[faction];
  f.gold -= KEEP_UPGRADES[id].costs[f.keep[id]];
  f.keep[id]++;
  world.events.push({ type: 'upgrade', faction, id, tier: f.keep[id], x: f.buildingX });
  return true;
}
