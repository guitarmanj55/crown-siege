// Unit stats, costs, looks and attacks per faction, as data.
// Both factions share the same stats (STATS) for the seven roles; only names and looks differ. The Horde also has three
// troops of its own (wolf, bomber, boulder) and four bosses. A faction can only field what it has a look for (units).

export const UNIT_TYPES = ['worker', 'melee', 'ranged', 'tank', 'mage', 'giant', 'healer'];

// speed in world units/s, cooldown in s, range/aggro in world units, trainTime in s.
// vs: damage multiplier against a unit type, before armour (the reason to mix an army; both sides alike).
export const STATS = {
  worker: { hp: 60, armor: 0, speed: 62, damage: 0, range: 0, aggro: 0, cooldown: 1,
    cost: { gold: 50, mana: 0 }, pop: 1, trainTime: 3 },
  melee: { hp: 125, armor: 1, speed: 52, damage: 14, range: 26, aggro: 210, cooldown: 1.0,
    cost: { gold: 65, mana: 0 }, pop: 1, trainTime: 3, vs: { giant: 2, mage: 1.6, wolf: 1.5, boulder: 2, trollKing: 1.5 } },
  ranged: { hp: 75, armor: 0, speed: 52, damage: 12, range: 230, aggro: 270, cooldown: 1.6,
    cost: { gold: 100, mana: 0 }, pop: 1, trainTime: 5, projectile: true, projSpeed: 440, vs: { tank: 0.75 } },
  tank: { hp: 440, armor: 5, speed: 40, damage: 20, range: 30, aggro: 210, cooldown: 1.4,
    cost: { gold: 150, mana: 40 }, pop: 2, trainTime: 7, vs: { melee: 1.3, wolf: 1.3 } },
  // Mage: a slow fire orb that ignores armour, hits knights and brutes double, and splashes the foe beside its target.
  mage: { hp: 80, armor: 0, speed: 48, damage: 22, range: 240, aggro: 260, cooldown: 2.6,
    cost: { gold: 100, mana: 10 }, pop: 1, trainTime: 4.5, projectile: true, projSpeed: 300,
    magic: true, splash: 48, splashMul: 0.6, splashMax: 1, vs: { tank: 2, warlord: 1.5 } },
  // Giant: slow and huge; every blow also stomps the two foes nearest its target.
  giant: { hp: 720, armor: 3, speed: 34, damage: 34, range: 34, aggro: 210, cooldown: 2.0,
    cost: { gold: 230, mana: 60 }, pop: 3, trainTime: 10, splash: 44, splashMul: 0.5, splashMax: 2, big: true },
  // Healer: never fights. Each cast mends the most wounded soldier in range; no one is mended twice within HEAL_GAP.
  healer: { hp: 80, armor: 0, speed: 50, damage: 0, range: 190, aggro: 260, cooldown: 2.4, heal: 22,
    cost: { gold: 90, mana: 20 }, pop: 1, trainTime: 5 },
  // Wolf rider: fast; runs past the front for the soft troops behind it.
  wolf: { hp: 120, armor: 0, speed: 96, damage: 13, range: 30, aggro: 300, cooldown: 0.9, hunts: ['ranged', 'mage', 'healer'],
    cost: { gold: 85, mana: 0 }, pop: 1, trainTime: 4 },
  // Bomber: blows itself up against the first foe (or wall) it reaches. Shot down on the way, it does nothing.
  bomber: { hp: 55, armor: 0, speed: 78, damage: 55, range: 18, aggro: 300, cooldown: 1, bomb: true, wall: 90,
    cost: { gold: 60, mana: 0 }, pop: 1, trainTime: 4, splash: 55, splashMul: 0.7, splashMax: 4 },
  // Boulder troll: throws rocks from behind the line that hit the foes beside the target too. Armour helps against them.
  boulder: { hp: 420, armor: 2, speed: 34, damage: 34, range: 280, aggro: 310, cooldown: 3.2, projectile: true, rock: true, projSpeed: 300,
    cost: { gold: 220, mana: 40 }, pop: 3, trainTime: 10, splash: 50, splashMul: 0.6, splashMax: 2, big: true },
  // Bosses: their powers are in bosses.js. cost is only what the computer reckons them worth in an army.
  goblinKing: { hp: 600, armor: 1, speed: 44, damage: 24, range: 36, aggro: 220, cooldown: 1.3, splash: 40, splashMul: 0.5, splashMax: 1, ...boss(300) },
  warlord: { hp: 800, armor: 5, speed: 38, damage: 30, range: 38, aggro: 220, cooldown: 1.6, splash: 44, splashMul: 0.5, splashMax: 2, ...boss(250) },
  highShaman: { hp: 600, armor: 1, speed: 40, damage: 18, range: 250, aggro: 270, cooldown: 2.2, projectile: true, projSpeed: 320,
    magic: true, splash: 55, splashMul: 0.7, splashMax: 2, ...boss(150) },
  trollKing: { hp: 1700, armor: 4, speed: 32, damage: 38, range: 40, aggro: 220, cooldown: 2.0, splash: 50, splashMul: 0.5, splashMax: 3, ...boss(500) },
};

function boss(gold) { return { boss: true, big: true, cost: { gold, mana: 0 }, pop: 0, trainTime: 0 }; }

export const HEAL_GAP = 1.6; // seconds before a mended soldier can be mended again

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
      healer: { name: 'Cleric', look: 'cleric' },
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
      healer: { name: 'Witch Doctor', look: 'witchDoctor' },
      wolf: { name: 'Wolf Rider', look: 'wolfRider', hint: 'They run past the front for your archers. Footmen stop them.' },
      bomber: { name: 'Bomber', look: 'bomber', hint: 'They blow up on your front line. Shoot them first.' },
      boulder: { name: 'Boulder Troll', look: 'boulderTroll', hint: 'They throw rocks from far off. Attack with footmen.' },
      goblinKing: { name: 'The Goblin King', look: 'goblinKing' },
      warlord: { name: 'The Iron Warlord', look: 'warlord' },
      highShaman: { name: 'The High Shaman', look: 'highShaman' },
      trollKing: { name: 'The Troll King', look: 'trollKing' },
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
