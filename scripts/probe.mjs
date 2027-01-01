// Balance probe: a plain scripted player against the Horde AI, over many seeds.
// Run: node scripts/probe.mjs <easy|normal|hard> [seeds=16] [warband|-] [careful|plain] ["key=value,..." tried on that warband]
// careful: attacks only with the stronger army and pulls back when losing, like a good player.
// Start one process per difficulty; they don't depend on each other.
import { createWorld, step } from '../src/sim/world.js';
import { STATS } from '../src/sim/factions.js';
import { WARBANDS } from '../src/sim/warbands.js';
import { BARRACKS } from '../src/sim/barracks.js';
import { createPlayer } from './player.mjs';

const [diff = 'normal', seeds = '16', band = '-', style = 'plain', tweak = ''] = process.argv.slice(2);
const warband = band === '-' ? '' : band;
// STATS='{"mage":{"damage":26}}' tries other unit numbers.
if (process.env.STATS) for (const [t, o] of Object.entries(JSON.parse(process.env.STATS))) Object.assign(STATS[t], o);
if (tweak) for (const kv of tweak.split(',')) { const [key, v] = kv.split('='); WARBANDS[warband][key] = Number(v); }
// ARMY=mage,melee,... tries another player army; MAXMIN=20 calls a stall sooner.
const mix = (process.env.ARMY || 'melee,ranged,mage,melee,tank,ranged,giant').split(',');

// TRAIN=0 or 1: every unit fully trained in the Barracks, with its first or second mastery.
const training = process.env.TRAIN ? Object.fromEntries(Object.entries(BARRACKS).map(([t, b]) => [t, { tier: 3, mastery: b.masteries[Number(process.env.TRAIN)].id }])) : undefined;

const rows = [];
for (let seed = 1; seed <= Number(seeds); seed++) {
  const w = createWorld({ ai: { horde: diff }, seed, boons: { kingdom: { training } }, ...(warband ? { warband } : {}) });
  const play = createPlayer({ mix, style });
  for (let s = 0; s < 60 * 60 * Number(process.env.MAXMIN || 30) && !w.over; s++) { step(w); play(w, s); }
  rows.push({ r: w.winner === 'kingdom' ? 'W' : w.winner ? 'L' : 'stall', m: w.t / 60, b: w.warband || '' });
}
const n = (r) => rows.filter((x) => x.r === r).length;
const mins = rows.map((x) => x.m).sort((a, b) => a - b);
console.log(`${diff} ${style}${warband ? ' ' + warband : ''}${tweak ? ' ' + tweak : ''}: won ${n('W')}/${rows.length}, lost ${n('L')}, stalled ${n('stall')}, minutes ${mins[0].toFixed(1)}-${mins.at(-1).toFixed(1)} (median ${mins[mins.length >> 1].toFixed(1)})`);
console.log('  ' + rows.map((x) => `${x.r}${x.m.toFixed(0)}${x.b ? ':' + x.b : ''}`).join(' '));
