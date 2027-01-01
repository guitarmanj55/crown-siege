// Campaign balance: the scripted player fights each battle with only what it would have unlocked by then, and no
// shop upgrades. Run: node scripts/campaign.mjs [seeds=16] [battle numbers, e.g. 4,5]
// TRY='{"tower":0.5,"diff":"normal"}' tries other values on the battles named. One process per battle.
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { BATTLES, battleOptions, starsFor, lockedFor, TIME, KEEP } from '../src/campaign.js';
import { defaultProgress, summarize } from '../src/progress.js';
import { createWorld, step } from '../src/sim/world.js';
import { STATS } from '../src/sim/factions.js';
import { createPlayer } from './player.mjs';

const [seeds = '16', which = '', child = ''] = process.argv.slice(2);
const list = which ? which.split(',').map((n) => Number(n) - 1) : BATTLES.map((_, i) => i);
const MIX = 'melee,ranged,mage,melee,healer,tank,ranged,giant'.split(',');

function fight(i) {
  if (process.env.TRY && which) Object.assign(BATTLES[i], JSON.parse(process.env.TRY));
  if (process.env.STATS) for (const [t, o] of Object.entries(JSON.parse(process.env.STATS))) Object.assign(STATS[t], o);
  const save = defaultProgress();
  for (let k = 0; k < i; k++) save.campaign.stars[BATTLES[k].id] = 1;
  const locked = lockedFor(save);
  const rows = [];
  for (let seed = 1; seed <= Number(seeds); seed++) {
    const w = createWorld({ ...battleOptions(save, i), seed });
    const play = createPlayer({ mix: MIX.filter((t) => !locked.includes(t)) });
    for (let s = 0; s < 60 * 60 * 15 && !w.over; s++) { step(w); play(w, s); }
    rows.push({ over: w.over, ...summarize(w, 'kingdom', BATTLES[i].diff) });
  }
  const won = rows.filter((r) => r.won);
  const t = won.map((r) => r.seconds).sort((a, b) => a - b);
  const min = (x) => (x === undefined ? '-' : (x / 60).toFixed(1));
  const stars = won.map((r) => starsFor(i, r));
  return `${String(i + 1).padStart(2)} ${BATTLES[i].name.padEnd(17)} won ${won.length}/${rows.length}, stalled ${rows.filter((r) => !r.over).length}, `
    + `minutes ${min(t[0])} / ${min(t[t.length >> 1])} / ${min(t.at(-1))}, longest ${min(Math.max(...rows.map((r) => r.seconds)))}, `
    + `time star ${stars.filter((m) => m & TIME).length}, keep star ${stars.filter((m) => m & KEEP).length}`;
}

if (child || list.length === 1) for (const i of list) console.log(fight(i));
else {
  const out = [];
  const jobs = [...list];
  const worker = async () => {
    for (let i = jobs.shift(); i !== undefined; i = jobs.shift()) {
      out[i] = await new Promise((ok) => execFile(process.execPath, [fileURLToPath(import.meta.url), seeds, String(i + 1), 'child'], (e, o) => ok(e ? `${i + 1}: ${e.message}` : o.trimEnd())));
    }
  };
  await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 2) }, worker));
  console.log('battle: wins, stalls at 15 min, minutes of wins (fastest / median / slowest)');
  for (const line of out) if (line) console.log(line);
}
