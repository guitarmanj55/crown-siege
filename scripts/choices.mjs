// Is either option of a pick-one-of-two the obvious answer? The careful scripted player plays both, with an army that
// suits the pair, against every warband. Run: node scripts/choices.mjs [seeds=8] [difficulty=hard] [pairs, e.g. arrows,melee]
// Prints, per warband, wins and the median minutes, then wins overall. TRY='{"CHOICE":{"spiked":6},"MASTERY":{"pockets":1.2}}' tries numbers.
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createWorld, step } from '../src/sim/world.js';
import { KEEP_UPGRADES, CHOICE } from '../src/sim/upgrades.js';
import { BARRACKS, MASTERY } from '../src/sim/barracks.js';
import { UNIT_TYPES } from '../src/sim/factions.js';
import { WARBAND_IDS } from '../src/sim/warbands.js';
import { createPlayer } from './player.mjs';

const [seeds = '8', diff = 'hard', only = '', job = ''] = process.argv.slice(2);
const MAX_MIN = 16;
const BALANCED = 'melee,ranged,mage,melee,tank,ranged,giant';
const ARMY = {
  drill: 'melee,melee,ranged,melee,tank,mage,ranged', melee: 'melee,melee,ranged,melee,tank,mage,ranged',
  ranged: 'melee,ranged,tank,ranged,melee,ranged,giant', tank: 'tank,ranged,tank,mage,melee',
  mage: 'melee,mage,tank,mage,melee,ranged,mage', giant: 'giant,ranged,melee,mage',
};

function fight(pair, option, band) {
  const t = JSON.parse(process.env.TRY || '{}');
  Object.assign(CHOICE, t.CHOICE); Object.assign(MASTERY, t.MASTERY);
  const keep = pair in KEEP_UPGRADES;
  const rows = [];
  for (let seed = 1; seed <= Number(seeds); seed++) {
    const boons = keep || option === 'none' ? {} : { kingdom: { training: { [pair]: { tier: 3, mastery: option } } } };
    const w = createWorld({ ai: { horde: diff }, warband: band, seed, boons });
    const play = createPlayer({ mix: (ARMY[pair] || BALANCED).split(','), picks: { [pair]: option } });
    for (let s = 0; s < 3600 * MAX_MIN && !w.over; s++) {
      // A keep choice is handed over, all tiers bought, at 3:00: only the two options are compared, not the saving up.
      if (keep && s === 3600 * 3) { const k = w.factions.kingdom; k.keep[pair] = 3; k.choice[pair] = option; k.gold += KEEP_UPGRADES[pair].choices.find((c) => c.id === option).gold || 0; }
      step(w); play(w, s);
    }
    rows.push([w.winner === 'kingdom' ? 1 : 0, w.t / 60]);
  }
  return rows;
}

if (job) console.log(JSON.stringify(fight(...job.split(':'))));
else {
  const pairs = [...Object.entries(KEEP_UPGRADES).map(([id, u]) => [id, u.choices]), ...UNIT_TYPES.map((t) => [t, BARRACKS[t].masteries])]
    .filter(([id]) => !only || only.split(',').includes(id));
  const jobs = pairs.flatMap(([id, opts]) => opts.flatMap((o) => WARBAND_IDS.map((b) => `${id}:${o.id}:${b}`)));
  const out = {};
  const worker = async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      out[j] = await new Promise((ok) => execFile(process.execPath, [fileURLToPath(import.meta.url), seeds, diff, '-', j], (e, o) => ok(e ? [] : JSON.parse(o))));
    }
  };
  await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 2) }, worker));
  console.log(`${diff}, ${seeds} seeds each`.padEnd(22) + WARBAND_IDS.map((b) => b.padEnd(11)).join('') + 'overall');
  for (const [id, opts] of pairs) for (const o of opts) {
    let won = 0, n = 0;
    const cells = WARBAND_IDS.map((b) => {
      const r = out[`${id}:${o.id}:${b}`], wins = r.filter((x) => x[0]).length, mins = r.map((x) => x[1]).sort((a, c) => a - c);
      won += wins; n += r.length;
      return `${wins}W ${mins.length ? mins[mins.length >> 1].toFixed(1) : '-'}m`.padEnd(11);
    });
    console.log(`${id} ${o.id}`.padEnd(22) + cells.join('') + `${won}/${n}`);
  }
}
