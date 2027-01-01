// The Barracks: what permanent training does to a side's units. Data, plus the stats table a battle starts with.
// training: { [type]: { tier: 0..3, mastery: id } }. Tiers 1 and 2 are small; tier 3 is a mastery, one of two active.
import { STATS } from './factions.js';

export const BARRACKS = {
  worker: { tier: '+2% walking speed', masteries: [
    { id: 'pockets', name: 'Deep Pockets', desc: 'Carries 10% more gold' },
    { id: 'feet', name: 'Quick Feet', desc: 'Quicker, and flees when hit' }] },
  melee: { tier: '+2% health and damage', masteries: [
    { id: 'charge', name: 'Charge', desc: 'First blow after a run hits 60% harder' },
    { id: 'shield', name: 'Raised Shield', desc: 'Arrows and spears hurt 20% less' }] },
  ranged: { tier: '+2% health and damage', masteries: [
    { id: 'longbow', name: 'Longbow', desc: '10% more range' },
    { id: 'pierce', name: 'Piercing Arrow', desc: 'Hits a second foe for a third' }] },
  tank: { tier: '+2% health and damage', masteries: [
    { id: 'bulwark', name: 'Bulwark', desc: 'Shelters soldiers behind from missiles' },
    { id: 'bash', name: 'Shield Bash', desc: 'Every fourth blow knocks back' }] },
  mage: { tier: '+2% health and damage', masteries: [
    { id: 'wide', name: 'Wide Blast', desc: 'Splash is wider and hits one more' },
    { id: 'frost', name: 'Frost Orb', desc: 'Slows foes by a fifth' }] },
  giant: { tier: '+2% health and damage', masteries: [
    { id: 'quake', name: 'Earthshaker', desc: 'Stomp is harder and hits one more' },
    { id: 'laststand', name: 'Last Stand', desc: 'Shatters on death, hurting foes' }] },
  healer: { tier: '+2% health and healing', masteries: [
    { id: 'shared', name: 'Shared Light', desc: 'Heals a second soldier by half' },
    { id: 'ward', name: 'Ward', desc: 'The healed take 20% less harm' }] },
};

// The masteries' numbers, in one place for tuning. Ranges in world units, times in seconds.
export const MASTERY = {
  pockets: 1.1, // times the gold carried
  feet: { walk: 1.1, speed: 1.35, hide: 2, longest: 5, clear: 260, heal: 12 }, // walks faster; hides at least `hide`, at most `longest`, while foes are within `clear` of the far mine
  charge: { mul: 1.6, run: 80 },
  shield: 0.8,
  longbow: 1.1,
  pierce: { mul: 0.35, reach: 80 },
  bulwark: { mul: 0.85, reach: 90 },
  bash: { every: 4, push: 36, stun: 0.3 },
  wide: { foes: 1, splash: 1.1 },
  frost: { mul: 0.82, time: 2 },
  quake: { foes: 1, splash: 1.1 },
  laststand: { damage: 45, reach: 75 },
  shared: 0.5,
  ward: { mul: 0.8, time: 3 },
};

/** A side's own stats: the shared ones, or trained copies. */
export function unitStats(training) {
  const out = {};
  for (const type in STATS) {
    const t = training && training[type];
    const base = STATS[type];
    if (!t || !t.tier) { out[type] = base; continue; }
    const s = { ...base };
    const k = 1 + 0.02 * Math.min(2, t.tier);
    if (type === 'worker') s.speed *= k;
    else { s.hp *= k; s.damage *= k; if (s.heal) s.heal *= k; }
    if (t.tier >= 3 && BARRACKS[type].masteries.some((m) => m.id === t.mastery)) {
      s.mastery = t.mastery;
      if (t.mastery === 'feet') s.speed *= MASTERY.feet.walk;
      if (t.mastery === 'longbow') { s.range *= MASTERY.longbow; s.aggro = Math.max(s.aggro, s.range + 20); }
      if (t.mastery === 'wide' || t.mastery === 'quake') { s.splashMax += MASTERY[t.mastery].foes; s.splash *= MASTERY[t.mastery].splash; }
    }
    out[type] = s;
  }
  return out;
}
