// The Horde comes as one warband per battle: a training mix and its timing, as data. Unit stats don't change.
// Each has one troop the others lack: wolf riders, bombers, witch doctors (the Horde's healer), boulder trolls.
// attackDelay multiplies the difficulty's first attack time; minArmy is added to its smallest attacking army;
// picks: its third tier for each keep upgrade (upgrades.js).
// income multiplies its gold and mana, to keep the four about as hard as each other (tuned with scripts/probe.mjs).

export const BALANCED = { mix: { melee: 0.34, ranged: 0.26, tank: 0.14, mage: 0.1, giant: 0.1, healer: 0.06 }, attackDelay: 1, minArmy: 0, income: 1,
  picks: { arrows: 'fire', drill: 'veterans', armour: 'spiked', mines: 'rush' } };

export const WARBANDS = {
  swarm: {
    name: 'Goblin Swarm', hint: 'Many and cheap. Knights hold them off.',
    mix: { melee: 0.42, ranged: 0.34, wolf: 0.17, mage: 0.07 }, attackDelay: 0.9, minArmy: 0, income: 1.02,
    picks: { arrows: 'fire', drill: 'levy', armour: 'spiked', mines: 'rush' },
  },
  brutes: {
    name: 'Iron Brutes', hint: 'Heavy armour. Wizards burn through it.',
    mix: { melee: 0.28, ranged: 0.17, tank: 0.34, mage: 0.09, bomber: 0.12 }, attackDelay: 1, minArmy: 0, income: 0.72,
    picks: { arrows: 'ballista', drill: 'veterans', armour: 'spiked', mines: 'rush' },
  },
  shamans: {
    name: 'Shaman Circle', hint: 'Fire that ignores armour. Golems can take it.',
    mix: { melee: 0.33, ranged: 0.13, tank: 0.14, mage: 0.31, healer: 0.09 }, attackDelay: 1, minArmy: 0, income: 0.68,
    picks: { arrows: 'fire', drill: 'veterans', armour: 'medics', mines: 'vein' },
  },
  trolls: {
    name: 'Troll Host', hint: 'Huge and slow. Send wizards and knights.',
    mix: { melee: 0.34, ranged: 0.24, tank: 0.08, mage: 0.08, giant: 0.16, boulder: 0.1 }, attackDelay: 1.35, minArmy: 0, income: 0.63,
    picks: { arrows: 'ballista', drill: 'veterans', armour: 'medics', mines: 'vein' },
  },
};

export const WARBAND_IDS = Object.keys(WARBANDS);
