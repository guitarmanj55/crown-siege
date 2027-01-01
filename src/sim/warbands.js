// The Horde comes as one warband per battle: a training mix and its timing, as data. Unit stats don't change.
// attackDelay multiplies the difficulty's first attack time; minArmy is added to its smallest attacking army;
// picks: its third tier for each keep upgrade (upgrades.js).
// income multiplies its gold and mana, to keep the four about as hard as each other (tuned with scripts/probe.mjs).

export const BALANCED = { mix: { melee: 0.36, ranged: 0.28, tank: 0.14, mage: 0.12, giant: 0.1 }, attackDelay: 1, minArmy: 0, income: 1,
  picks: { arrows: 'fire', drill: 'veterans', armour: 'spiked', mines: 'rush' } };

export const WARBANDS = {
  swarm: {
    name: 'Goblin Swarm', hint: 'Many and cheap. Knights hold them off.',
    mix: { melee: 0.5, ranged: 0.42, tank: 0, mage: 0.08, giant: 0 }, attackDelay: 0.9, minArmy: 0, income: 0.98,
    picks: { arrows: 'fire', drill: 'levy', armour: 'spiked', mines: 'rush' },
  },
  brutes: {
    name: 'Iron Brutes', hint: 'Heavy armour. Wizards burn through it.',
    mix: { melee: 0.32, ranged: 0.18, tank: 0.4, mage: 0.1, giant: 0 }, attackDelay: 1, minArmy: 0, income: 0.68,
    picks: { arrows: 'ballista', drill: 'veterans', armour: 'spiked', mines: 'rush' },
  },
  shamans: {
    name: 'Shaman Circle', hint: 'Fire that ignores armour. Golems can take it.',
    mix: { melee: 0.35, ranged: 0.15, tank: 0.14, mage: 0.36, giant: 0 }, attackDelay: 1, minArmy: 0, income: 0.78,
    picks: { arrows: 'fire', drill: 'veterans', armour: 'medics', mines: 'vein' },
  },
  trolls: {
    name: 'Troll Host', hint: 'Huge and slow. Send wizards and knights.',
    mix: { melee: 0.34, ranged: 0.24, tank: 0.08, mage: 0.08, giant: 0.26 }, attackDelay: 1.35, minArmy: 0, income: 0.7,
    picks: { arrows: 'ballista', drill: 'veterans', armour: 'medics', mines: 'vein' },
  },
};

export const WARBAND_IDS = Object.keys(WARBANDS);
