// The campaign: twelve battles in four regions, with stars, gates and unlocks. Pure: works on the save object and
// turns a battle into createWorld options. Only the stars are saved; wins, gates and unlocks come from them.
import { boonsFor } from './progress.js';
import { UNIT_TYPES } from './sim/factions.js';

export const REGIONS = [
  { name: 'Goblin Woods', warband: 'swarm', need: 0, crowns: 10 },
  { name: 'Iron Hills', warband: 'brutes', need: 5, crowns: 15 },
  { name: 'Shaman Fens', warband: 'shamans', need: 10, crowns: 20 },
  { name: 'Troll Peaks', warband: 'trolls', need: 15, crowns: 25 },
];
export const REGION_SIZE = 3;

// What winning a battle unlocks, as the sim's lock names (see `locked` in createWorld).
export const UNLOCK_NAMES = { tank: 'Shield Knight', lightning: 'Lightning', keep: 'Keep upgrades', mage: 'Battle Wizard', giant: 'Stone Golem' };

// par: seconds for the time star. tower: the dark tower's health, as a share of a Skirmish one.
// raids, start, tune and siegeStart go to createWorld as they are; hordeSpellCd multiplies its lightning recharge.
export const BATTLES = [
  { id: 'old-road', name: 'The Old Road', diff: 'easy', par: 210, tower: 0.45, unlock: 'tank',
    twist: 'A weak tower. Train footmen and archers, then attack.', raids: [] },
  { id: 'night-raid', name: 'Night Raid', diff: 'easy', par: 225, tower: 0.5, unlock: 'lightning',
    twist: 'Goblins come for your miners three times.', raids: [{ t: 25, n: 2 }, { t: 75, n: 2 }, { t: 130, n: 3 }] },
  { id: 'goblin-king', name: 'The Goblin King', diff: 'easy', par: 195, tower: 0.65, unlock: 'keep',
    twist: 'His guard is already on the field.', start: { horde: { army: { melee: 4, ranged: 2 } } } },
  { id: 'broken-mine', name: 'Broken Mine', diff: 'easy', par: 215, tower: 0.6, unlock: 'mage',
    twist: 'You start with a single miner.', start: { kingdom: { workers: 1 } } },
  { id: 'shield-wall', name: 'Shield Wall', diff: 'normal', par: 285, tower: 0.6, tune: { income: 1.1 },
    twist: 'Their armour is already forged. Wizards burn through it.', start: { horde: { keep: { armour: 1 } } } },
  { id: 'iron-warlord', name: 'The Iron Warlord', diff: 'normal', par: 315, tower: 0.65, tune: { income: 1.1 },
    twist: 'Brutes hold the field from the start.', start: { horde: { army: { tank: 2, melee: 2 } } } },
  { id: 'witchlights', name: 'Witchlights', diff: 'normal', par: 270, tower: 0.65, tune: { income: 1.3 }, unlock: 'giant',
    twist: 'The shamans start full of mana. Spread out.', start: { horde: { mana: 200 } } },
  { id: 'ash-rain', name: 'Ash Rain', diff: 'normal', par: 255, tower: 0.65, tune: { income: 1.3 },
    twist: 'Their lightning strikes twice as often.', hordeSpellCd: 0.5 },
  { id: 'high-shaman', name: 'The High Shaman', diff: 'normal', par: 270, tower: 0.7, tune: { income: 1.2 },
    twist: 'A circle of shamans waits on the field.', start: { horde: { mana: 100, army: { mage: 3, melee: 2 } } } },
  { id: 'boulder-pass', name: 'Boulder Pass', diff: 'normal', par: 345, tower: 0.7, tune: { income: 1.2 },
    twist: 'A troll guards the pass.', start: { horde: { army: { giant: 1 } } } },
  { id: 'last-light', name: 'Last Light', diff: 'normal', par: 300, tower: 0.85, tune: { income: 1.35 },
    twist: 'The walls crack after three minutes, yours too.', siegeStart: 180 },
  { id: 'dark-tower', name: 'The Dark Tower', diff: 'hard', par: 480, tower: 0.6,
    twist: 'The whole host, at full strength.' },
];

export const WIN = 1, TIME = 2, KEEP = 4;
const LOSS_CROWNS = 3;

export const regionOf = (i) => Math.floor(i / REGION_SIZE);
export const countStars = (mask) => (mask & WIN) + ((mask & TIME) >> 1) + ((mask & KEEP) >> 2);
export const battleStars = (save, i) => save.campaign.stars[BATTLES[i].id] || 0;
export const totalStars = (save) => BATTLES.reduce((n, _, i) => n + countStars(battleStars(save, i)), 0);
export const battlesWon = (save) => BATTLES.filter((_, i) => battleStars(save, i) & WIN).length;

/** The stars one finished battle earns, as WIN | TIME | KEEP. s: see summarize in progress.js. */
export function starsFor(i, s) {
  if (!s.won) return 0;
  return WIN | (s.seconds <= BATTLES[i].par ? TIME : 0) | (s.keepPct >= 0.5 ? KEEP : 0);
}

/** '' if the battle can be fought now, else what it needs. A battle once won stays open. */
export function battleBlock(save, i) {
  if (battleStars(save, i) & WIN) return '';
  const need = REGIONS[regionOf(i)].need, have = totalStars(save);
  if (have < need) return `Needs ${need} stars, you have ${have}`;
  if (i > 0 && !(battleStars(save, i - 1) & WIN)) return `Win ${BATTLES[i - 1].name} first`;
  return '';
}

/** The battle to offer: the first not yet won, then the first short of three stars, then the last. */
export function nextBattle(save) {
  let i = BATTLES.findIndex((_, k) => !(battleStars(save, k) & WIN));
  if (i < 0) i = BATTLES.findIndex((_, k) => countStars(battleStars(save, k)) < 3);
  return i < 0 ? BATTLES.length - 1 : i;
}

/** What the player may not use yet. */
export function lockedFor(save) {
  return BATTLES.filter((b, i) => b.unlock && !(battleStars(save, i) & WIN)).map((b) => b.unlock);
}

/** Units the Barracks offers: those unlocked on the road, or all of them for anyone who has won a Skirmish battle. */
export function trainable(save) {
  const all = Object.values(save.record).some((r) => r.won > 0);
  const locked = lockedFor(save);
  return UNIT_TYPES.filter((t) => all || !locked.includes(t));
}

/** createWorld options for a battle (add a seed). */
export function battleOptions(save, i) {
  const b = BATTLES[i];
  const opts = {
    ai: { horde: b.diff },
    warband: REGIONS[regionOf(i)].warband,
    locked: { kingdom: lockedFor(save) },
    boons: { kingdom: boonsFor(save), horde: { buildingHp: b.tower, spellCd: b.hordeSpellCd ?? 1 } },
  };
  for (const k of ['start', 'raids', 'tune', 'siegeStart']) if (b[k] !== undefined) opts[k] = b[k];
  return opts;
}

/**
 * Keep the stars a finished battle earned. Returns { mask (this battle), fresh (mask of new stars),
 * lines (the battle's own crowns, for applyGame), unlocked (name or '') }.
 */
export function recordBattle(save, i, s) {
  const b = BATTLES[i];
  const had = battleStars(save, i);
  const mask = starsFor(i, s);
  const fresh = mask & ~had;
  if (fresh) save.campaign.stars[b.id] = had | mask;
  const n = countStars(fresh);
  const lines = [];
  if (n) lines.push({ text: n === 1 ? 'New star' : `${n} new stars`, crowns: n * REGIONS[regionOf(i)].crowns, kind: 'game' });
  else if (!s.won) lines.push({ text: 'Battle fought', crowns: LOSS_CROWNS, kind: 'game' });
  return { mask, fresh, lines, unlocked: fresh & WIN && b.unlock ? UNLOCK_NAMES[b.unlock] : '' };
}

/** The saved campaign with anything unknown or out of range dropped. */
export function cleanCampaign(c) {
  const stars = {};
  for (const b of BATTLES) {
    const v = c && c.stars && c.stars[b.id];
    if (Number.isInteger(v) && v > 0 && v <= 7 && v & WIN) stars[b.id] = v;
  }
  return { stars };
}
