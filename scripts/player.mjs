// The scripted player used by the balance scripts (probe.mjs, campaign.mjs).
import { countUnits } from '../src/sim/world.js';
import { train, trainBlock } from '../src/sim/economy.js';
import { setStance } from '../src/sim/orders.js';
import { castSpell, spellBlock } from '../src/sim/spells.js';
import { armyValue } from '../src/sim/ai.js';
import { SPELLS } from '../src/sim/factions.js';
import { KEEP_UPGRADES, buyKeepUpgrade } from '../src/sim/upgrades.js';

/**
 * mix: unit types trained in turn. style 'careful' attacks only with the stronger army and pulls back when losing;
 * 'plain' waits for 16 soldiers. picks: its third tier for each keep upgrade.
 * Returns (world, stepNumber) => void, to call after every step.
 */
export const PICKS = { arrows: 'fire', drill: 'veterans', armour: 'medics', mines: 'vein' };
export function createPlayer({ mix, style = 'careful', picks: own }) {
  const picks = { ...PICKS, ...own };
  let next = 0;
  return (w, s) => {
    if (s % 30) return;
    const k = w.factions.kingdom;
    if (k.queue.length < 2) {
      const miners = countUnits(w, 'kingdom', 'worker') + k.queue.filter((q) => q.type === 'worker').length;
      const want = miners < 8 ? 'worker' : mix[next % mix.length];
      const block = trainBlock(w, 'kingdom', want);
      if (!block) { train(w, 'kingdom', want); if (want !== 'worker') next++; }
      else if (block === 'mana' && k.gold > 200 && !trainBlock(w, 'kingdom', 'melee')) { train(w, 'kingdom', 'melee'); next++; }
    }
    if (k.gold > 500) for (const id of Object.keys(KEEP_UPGRADES)) if (buyKeepUpgrade(w, 'kingdom', id, picks[id])) break;
    const army = countUnits(w, 'kingdom') - countUnits(w, 'kingdom', 'worker');
    if (style === 'careful') {
      const us = armyValue(w, 'kingdom'), them = armyValue(w, 'horde');
      if (k.stance !== 'attack' && army >= 8 && us > them * 1.4) setStance(w, 'kingdom', 'attack');
      if (k.stance === 'attack' && us < them * 0.7) setStance(w, 'kingdom', 'defend');
    } else {
      if (k.stance !== 'attack' && army >= 16) setStance(w, 'kingdom', 'attack');
      if (k.stance === 'attack' && army <= 5) setStance(w, 'kingdom', 'defend');
    }
    if (!spellBlock(w, 'kingdom', 'lightning')) {
      let best = 0, bx = 0;
      const foes = w.index.horde.filter((u) => u.type !== 'worker');
      for (const u of foes) {
        const n = foes.filter((v) => Math.abs(v.x - u.x) <= SPELLS.lightning.radius).length;
        if (n > best) { best = n; bx = u.x; }
      }
      if (best >= 4) castSpell(w, 'kingdom', 'lightning', bx);
    }
  };
}
