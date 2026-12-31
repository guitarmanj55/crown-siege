// Unit stats, costs, looks and attacks per faction, as data.
// Release 1: both factions share the same stats (STATS); only names and looks differ.

export const UNIT_TYPES = ['worker', 'melee', 'ranged', 'tank', 'mage', 'giant'];

// speed in world units/s, cooldown in s, range/aggro in world units, trainTime in s.
// vs: damage multiplier against a unit type, before armour (the reason to mix an army; both sides alike).
export const STATS = {
  worker: { hp: 60, armor: 0, speed: 62, damage: 0, range: 0, aggro: 0, cooldown: 1,
    cost: { gold: 50, mana: 0 }, pop: 1, trainTime: 3 },
  melee: { hp: 125, armor: 1, speed: 52, damage: 14, range: 26, aggro: 210, cooldown: 1.0,
    cost: { gold: 65, mana: 0 }, pop: 1, trainTime: 3, vs: { giant: 2, mage: 1.6 } },
  ranged: { hp: 75, armor: 0, speed: 52, damage: 12, range: 230, aggro: 270, cooldown: 1.6,
    cost: { gold: 100, mana: 0 }, pop: 1, trainTime: 5, projectile: true, projSpeed: 440, vs: { tank: 0.75 } },
  tank: { hp: 440, armor: 5, speed: 40, damage: 20, range: 30, aggro: 210, cooldown: 1.4,
    cost: { gold: 150, mana: 40 }, pop: 2, trainTime: 7, vs: { melee: 1.3 } },
  // Mage: a slow fire orb that ignores armour, hits knights and brutes double, and splashes the foe beside its target.
  mage: { hp: 80, armor: 0, speed: 48, damage: 22, range: 240, aggro: 260, cooldown: 2.6,
    cost: { gold: 100, mana: 10 }, pop: 1, trainTime: 4.5, projectile: true, projSpeed: 300,
    magic: true, splash: 48, splashMul: 0.6, splashMax: 1, vs: { tank: 2 } },
  // Giant: slow and huge; every blow also stomps the two foes nearest its target.
  giant: { hp: 720, armor: 3, speed: 34, damage: 34, range: 34, aggro: 210, cooldown: 2.0,
    cost: { gold: 230, mana: 60 }, pop: 3, trainTime: 10, splash: 44, splashMul: 0.5, splashMax: 2 },
};

export const SPELLS = {
  lightning: { mana: 60, cooldown: 22, radius: 70, damage: 70, delay: 0.35 },
};

export const FACTIONS = {
  kingdom: {
    name: 'Kingdom',
    dir: 1,
    building: 'keep',
    buildingName: 'Castle Keep',
    colors: {
      body: '#36528a', bodyBack: '#263a64', edge: '#b9d3ff', skin: '#e2b48f', steel: '#a9bdd8', steelDark: '#6d84a6',
      gold: '#e9b949', cloth: '#3567bf', clothDark: '#24498c', wood: '#7a5230', crystal: '#7fd4ff',
      glow: '#bfe8ff', dot: '#6fb2ff',
    },
    units: {
      worker: { name: 'Dwarf Miner', look: 'dwarf' },
      melee: { name: 'Footman', look: 'footman' },
      ranged: { name: 'Elf Archer', look: 'elf' },
      tank: { name: 'Shield Knight', look: 'knight' },
      mage: { name: 'Battle Wizard', look: 'wizard' },
      giant: { name: 'Stone Golem', look: 'golem' },
    },
  },
  horde: {
    name: 'Horde',
    dir: -1,
    building: 'tower',
    buildingName: 'Dark Tower',
    colors: {
      body: '#4b5a34', bodyBack: '#353f25', edge: '#ffb48a', skin: '#73a03c', steel: '#6b6a5e', steelDark: '#45443c',
      gold: '#c9a25a', cloth: '#a24a26', clothDark: '#74321a', wood: '#5e3f22', crystal: '#9dff6a',
      glow: '#d6ffb0', dot: '#ff7a4a',
    },
    units: {
      worker: { name: 'Goblin Digger', look: 'goblinDigger' },
      melee: { name: 'Orc Grunt', look: 'grunt' },
      ranged: { name: 'Goblin Spear-thrower', look: 'goblinSpear' },
      tank: { name: 'Armoured Brute', look: 'brute' },
      mage: { name: 'Orc Shaman', look: 'shaman' },
      giant: { name: 'Cave Troll', look: 'troll' },
    },
  },
};

/** Damage multiplier for an attacker of one type (or 'keep') against another. */
export function versus(from, type) {
  const s = STATS[from];
  return (s && s.vs && s.vs[type]) || 1;
}

export function enemyOf(faction) {
  return faction === 'kingdom' ? 'horde' : 'kingdom';
}

export function statsFor(faction, type) {
  return STATS[type];
}
