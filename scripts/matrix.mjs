// Which army beats which warband? Runs the probe for each pair, in parallel, and prints wins.
// Run: node scripts/matrix.mjs [seeds=8] [difficulty=hard]   (STATS='{...}' tries other unit numbers,
// INCOME='{"brutes":0.7}' other warband incomes)
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { WARBAND_IDS } from '../src/sim/warbands.js';

const [seeds = '8', diff = 'hard'] = process.argv.slice(2);
const INCOME = JSON.parse(process.env.INCOME || '{}');
const ARMIES = {
  balanced: 'melee,ranged,mage,melee,tank,ranged,giant',
  archers: 'melee,ranged,tank,ranged,melee,ranged,giant',
  wizards: 'melee,mage,tank,mage,melee,ranged,mage',
  footmen: 'melee,melee,ranged,melee,tank,melee,ranged',
  knights: 'tank,ranged,tank,ranged,melee',
  golems: 'giant,ranged,melee,ranged',
  clerics: 'melee,ranged,mage,healer,melee,tank,ranged,giant',
};
const jobs = Object.keys(ARMIES).flatMap((a) => WARBAND_IDS.map((b) => [a, b]));
const out = {};
async function worker() {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const [a, b] = j;
    const text = await new Promise((ok) => execFile(process.execPath, [fileURLToPath(new URL('probe.mjs', import.meta.url)), diff, seeds, b, 'careful', INCOME[b] ? `income=${INCOME[b]}` : ''],
      { env: { ...process.env, ARMY: ARMIES[a], MAXMIN: '18' } }, (e, o) => ok(e ? 'error' : o)));
    const m = /won (\d+)\/\d+, lost (\d+), stalled (\d+).*median ([\d.]+)/.exec(text);
    out[a + b] = m ? `${m[1]}W ${m[2]}L ${m[3]}S ${Math.round(m[4])}m` : 'error';
  }
}
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 2) }, worker));
console.log(`${diff}, ${seeds} seeds each: wins, losses, stalls, median minutes`);
console.log(''.padEnd(10) + WARBAND_IDS.map((b) => b.padEnd(16)).join(''));
for (const a of Object.keys(ARMIES)) console.log(a.padEnd(10) + WARBAND_IDS.map((b) => out[a + b].padEnd(16)).join(''));
