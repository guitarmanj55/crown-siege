// Balance probe: a plain scripted player against the Horde AI, over many seeds.
// Run: node scripts/probe.mjs <easy|normal|hard> [seeds=16] [warband|-] [careful|plain] ["key=value,..." tried on that warband]
// careful: attacks only with the stronger army and pulls back when losing, like a good player.
// Start one process per difficulty; they don't depend on each other.
import { createWorld, step, countUnits } from '../src/sim/world.js';
import { train, trainBlock } from '../src/sim/economy.js';
import { setStance } from '../src/sim/orders.js';
import { castSpell, spellBlock } from '../src/sim/spells.js';
import { armyValue } from '../src/sim/ai.js';
import { SPELLS, STATS } from '../src/sim/factions.js';

const [diff = 'normal', seeds = '16', band = '-', style = 'plain', tweak = ''] = process.argv.slice(2);
const warband = band === '-' ? '' : band;
// STATS='{"mage":{"damage":26}}' tries other unit numbers.
if (process.env.STATS) for (const [t, o] of Object.entries(JSON.parse(process.env.STATS))) Object.assign(STATS[t], o);
if (tweak) {
  const { WARBANDS } = await import('../src/sim/warbands.js');
  for (const kv of tweak.split(',')) { const [key, v] = kv.split('='); WARBANDS[warband][key] = Number(v); }
}
// ARMY=mage,melee,... tries another player army; MAXMIN=20 calls a stall sooner.
const MIX = (process.env.ARMY || 'melee,ranged,mage,melee,tank,ranged,giant').split(',');
// Release 6 on: a player who spends spare gold on the keep.
const keep = await import('../src/sim/upgrades.js').catch(() => null);

function player(w, s, mem) {
  if (s % 30) return;
  const k = w.factions.kingdom;
  if (k.queue.length < 2) {
    const miners = countUnits(w, 'kingdom', 'worker') + k.queue.filter((q) => q.type === 'worker').length;
    const want = miners < 8 ? 'worker' : MIX[mem.i % MIX.length];
    if (!trainBlock(w, 'kingdom', want)) { train(w, 'kingdom', want); if (want !== 'worker') mem.i++; }
    else if (trainBlock(w, 'kingdom', want) === 'mana' && k.gold > 200 && !trainBlock(w, 'kingdom', 'melee')) { train(w, 'kingdom', 'melee'); mem.i++; }
  }
  if (keep && k.gold > 500) for (const id of Object.keys(keep.KEEP_UPGRADES)) if (keep.buyKeepUpgrade(w, 'kingdom', id)) break;
  const army = countUnits(w, 'kingdom') - countUnits(w, 'kingdom', 'worker');
  if (style === 'careful') {
    const us = armyValue(w, 'kingdom'), them = armyValue(w, 'horde');
    if (k.stance !== 'attack' && army >= 8 && us > them * 1.4) setStance(w, 'kingdom', 'attack');
    if (k.stance === 'attack' && us < them * 0.7) setStance(w, 'kingdom', 'defend');
  } else if (k.stance !== 'attack' && army >= 16) setStance(w, 'kingdom', 'attack');
  if (style === 'plain' && k.stance === 'attack' && army <= 5) setStance(w, 'kingdom', 'defend');
  if (!spellBlock(w, 'kingdom', 'lightning')) {
    let best = 0, bx = 0;
    const foes = w.index.horde.filter((u) => u.type !== 'worker');
    for (const u of foes) {
      const n = foes.filter((v) => Math.abs(v.x - u.x) <= SPELLS.lightning.radius).length;
      if (n > best) { best = n; bx = u.x; }
    }
    if (best >= 4) castSpell(w, 'kingdom', 'lightning', bx);
  }
}

const rows = [];
for (let seed = 1; seed <= Number(seeds); seed++) {
  const w = createWorld({ ai: { horde: diff }, seed, ...(warband ? { warband } : {}) });
  const mem = { i: 0 };
  for (let s = 0; s < 60 * 60 * Number(process.env.MAXMIN || 30) && !w.over; s++) { step(w); player(w, s, mem); }
  rows.push({ r: w.winner === 'kingdom' ? 'W' : w.winner ? 'L' : 'stall', m: w.t / 60, b: w.warband || '' });
}
const n = (r) => rows.filter((x) => x.r === r).length;
const mins = rows.map((x) => x.m).sort((a, b) => a - b);
console.log(`${diff} ${style}${warband ? ' ' + warband : ''}${tweak ? ' ' + tweak : ''}: won ${n('W')}/${rows.length}, lost ${n('L')}, stalled ${n('stall')}, minutes ${mins[0].toFixed(1)}-${mins.at(-1).toFixed(1)} (median ${mins[mins.length >> 1].toFixed(1)})`);
console.log('  ' + rows.map((x) => `${x.r}${x.m.toFixed(0)}${x.b ? ':' + x.b : ''}`).join(' '));
