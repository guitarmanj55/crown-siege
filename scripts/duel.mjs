// Matchups without the economy: equal-value armies meet mid-field, over several seeds.
// Prints the share of its value the player's army has left (+) or the Horde has left (-).
// Run: node scripts/duel.mjs   (STATS='{"mage":{"damage":26}}' tries other unit numbers)
import { createWorld, step } from '../src/sim/world.js';
import { spawnUnit } from '../src/sim/economy.js';
import { armyValue } from '../src/sim/ai.js';
import { STATS } from '../src/sim/factions.js';
import { WARBANDS } from '../src/sim/warbands.js';

if (process.env.STATS) for (const [t, o] of Object.entries(JSON.parse(process.env.STATS))) Object.assign(STATS[t], o);
const BUDGET = 2600;
export const ARMIES = {
  balanced: { melee: 2, ranged: 2, mage: 1, tank: 1, giant: 1 },
  archers: { ranged: 5, melee: 2, tank: 1 },
  wizards: { mage: 4, melee: 2, tank: 1 },
  footmen: { melee: 6, ranged: 1.5 },
  knights: { tank: 3, melee: 1, ranged: 1 },
  golems: { giant: 2, melee: 1, ranged: 1.5 },
  clerics: { healer: 1, melee: 2, ranged: 2, mage: 1, tank: 1, giant: 1 },
};
const value = (t) => STATS[t].cost.gold + STATS[t].cost.mana * 1.5;
function place(w, side, mix) {
  const k = BUDGET / Object.entries(mix).reduce((a, [t, n]) => a + n * value(t), 0);
  let spare = 0;
  for (const t of ['giant', 'tank', 'bomber', 'melee', 'wolf', 'boulder', 'healer', 'mage', 'ranged']) {
    const want = (mix[t] || 0) * k + spare / value(t), n = Math.round(want);
    spare = (want - n) * value(t);
    const back = { giant: 0, tank: 10, bomber: 20, melee: 30, wolf: 40, boulder: 90, healer: 100, mage: 90, ranged: 120 }[t];
    for (let i = 0; i < n; i++) spawnUnit(w, side, t, side === 'kingdom' ? 1420 - back - w.rng() * 60 : 1780 + back + w.rng() * 60);
  }
}
const bands = Object.keys(WARBANDS);
/** { army: { warband: -100..100 } } */
export function duels(seeds = 12) {
  const out = {};
  for (const [name, army] of Object.entries(ARMIES)) for (const b of bands) {
    let sum = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const w = createWorld({ workers: 0, seed });
      place(w, 'kingdom', army); place(w, 'horde', WARBANDS[b].mix);
      const k0 = armyValue(w, 'kingdom'), h0 = armyValue(w, 'horde');
      w.factions.kingdom.stance = w.factions.horde.stance = 'attack';
      while (w.t < 120) { step(w); if (!armyValue(w, 'kingdom') || !armyValue(w, 'horde')) break; }
      sum += armyValue(w, 'kingdom') / k0 - armyValue(w, 'horde') / h0;
    }
    (out[name] ??= {})[b] = Math.round((sum / seeds) * 100);
  }
  return out;
}
if (process.argv[1] && process.argv[1].endsWith('duel.mjs')) {
  console.log(''.padEnd(10) + bands.map((b) => b.padStart(9)).join(''));
  for (const [name, row] of Object.entries(duels())) console.log(name.padEnd(10) + bands.map((b) => ((row[b] > 0 ? '+' : '') + row[b]).padStart(9)).join(''));
}
