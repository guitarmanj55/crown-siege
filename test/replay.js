// A battle boiled down to one number, to prove that a change left battles without upgrades exactly as they were.
import { createWorld, step } from '../src/sim/world.js';

/** Both sides played by the computer, keep upgrades shut: every position and health, hashed once a second. */
export function replayHash(seed, warband, seconds = 240) {
  const w = createWorld({ seed, warband, ai: { kingdom: 'normal', horde: 'hard' }, locked: { kingdom: ['keep'], horde: ['keep'] } });
  let h = 2166136261;
  const add = (v) => { for (const ch of String(v)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); };
  for (let s = 1; s <= seconds * 60 && !w.over; s++) {
    step(w);
    if (s % 60) continue;
    for (const u of w.units) add(`${u.id}${u.type}${u.x}${u.hp}`);
    for (const id of ['kingdom', 'horde']) add(`${w.factions[id].gold}${w.factions[id].mana}${w.buildings[id].hp}`);
  }
  return h >>> 0;
}
