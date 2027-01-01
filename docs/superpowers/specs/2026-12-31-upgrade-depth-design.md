# Release 8: upgrades that are choices

Status: approved 2027-01-01 (numbers below are as tuned while building). Built after the campaign (Release 7,
`2026-12-31-campaign-design.md`).

## Why
Oli asked for more depth in both the in-battle upgrades and the menu ones. Today each is a short list of small
bonuses that you end up buying in full, so there is nothing to decide.

Decided by Oli in chat: both sets end in a **pick one of two**, and this follows the campaign. The effects, numbers
and prices below are proposals until he approves them.

## Goals
1. **In battle: a specialisation at tier 3.** Tap the keep as now. Tiers 1 and 2 work as they do today. Tapping an
   upgrade at tier 2 turns its button into the two choices, each with its name, effect and price; one tap buys it. The
   other is gone for that battle.
2. **A fourth keep upgrade, Deeper Mines:** spend early for more gold later.
3. **The Horde specialises too**, by the same rules, with a fixed choice per warband.
4. **In the menu: the Barracks.** Spend crowns to train each unit: two small tiers, then a mastery. Buying the mastery
   opens both options; one is active, and swapping between battles is free.

## Keep upgrades (gold, one battle)
| Upgrade | Tiers 1-2 | Prices | Tier 3 choices | Price |
|---|---|---|---|---|
| Sharper Arrows | Keep arrows +50% each | 150, 250 | **Fire arrows:** targets burn for 3 s, spreading to one foe beside them. **Ballista:** a heavy bolt every few seconds, double damage to giants | 400 |
| Drill Yard | Training 25% faster each | 200, 350 | **Veterans:** new soldiers arrive with +20% health. **Levy:** footmen cost 25% less | 500 |
| Forged Armour | Blows hurt 1 less each | 300, 500 | **Spiked armour:** melee attackers take some damage back. **Field medics:** soldiers near the keep heal slowly while out of a fight | 750 |
| Deeper Mines (new) | Gold from miners +12% each | 200, 350 | **Gold rush:** 600 gold at once. **Crystal vein:** mana +60% | 400 |

- Field medics work outside the walls. Garrison still heals faster, so it keeps its point.
- Selling refunds are based on the price paid, so Levy footmen cannot be sold for a profit.
- The Horde's choices: swarm takes Levy, brutes Spiked armour, shamans Crystal vein, trolls Veterans. Its other
  tier 3s are fixed in the same data.

## The Barracks (crowns, permanent)
| Unit | Mastery: one of two |
|---|---|
| Dwarf Miner | **Deep Pockets:** carries 10% more. **Quick Feet:** walks 10% faster and runs for the keep when attacked, then goes back to work |
| Footman | **Charge:** the first blow after a run hits 60% harder. **Raised Shield:** arrows and spears hurt 20% less |
| Elf Archer | **Longbow:** +10% range. **Piercing Arrow:** passes through to a second foe at a third of the damage |
| Shield Knight | **Bulwark:** soldiers just behind take 15% less from missiles. **Shield Bash:** every fourth blow knocks a foe back |
| Battle Wizard | **Wide Blast:** the splash is a little wider and hits one more foe. **Frost Orb:** hit foes move and strike about a fifth slower for 2 s |
| Stone Golem | **Earthshaker:** the stomp is a little harder and hits one more foe. **Last Stand:** shatters on death, hurting foes around it |

- **Tiers 1 and 2:** +2% health and +2% damage each (miners: +2% walking speed). 40 and 80 crowns.
- **Mastery:** 150 crowns, both options included. All six units: 1,620 crowns.
- A unit appears in the Barracks once it is unlocked in the campaign, or straight away for anyone who has already
  won a Skirmish battle, so nobody loses access to what they have been using.
- The active mastery shows as a small mark on the unit's button in battle.
- The four Shop upgrades stay. The Upgrades on/off switch covers the Shop and the Barracks together.

## Screens
- **Keep bar:** four upgrade buttons and Close, narrower than today's, in the unit buttons' place. The two choices
  take the place of the four until one is bought or Close is tapped. The fight stays in view.
- **Barracks:** a new sheet beside Quests and Shop, one card per unit: its picture, tier pips, and the two masteries
  as a two-way switch. Oli picks its look from mockups before it is built.

## Non-goals
New units, new spells, permanent upgrades for the Horde, refunds of crowns, and more tiers.

## Anti-goals
- A choice with one obvious answer. If tests show one option always wins, change the weaker one.
- Upgrades becoming required: every campaign battle stays winnable, with its time star, using none of them.
- More to read mid-battle: each choice explains itself in about five words.

## Constraints
- The sim stays pure and seeded. Upgrades and masteries are data and reach the sim through `createWorld` boons.
  Unit stats are read straight from one shared table today, so player bonuses need stats worked out per faction at
  the start of a battle. With no upgrades, a seed must replay exactly the same battle as before.
- Same storage key, next schema number, with a migration that keeps crowns, upgrades and campaign stars.
- 44px targets at 874x402 and 667x375. Works offline.

## Approaches considered
- **Pick one of two at the end of each line** (chosen by Oli: a real decision, and easy to read). More tiers (simple,
  but only bigger numbers). A branching tree (deepest, but too much to read on a phone and very hard to balance).
- **Mastery swaps:** free (chosen: invites trying things before a battle); paid or permanent (more weight, but it
  punishes experiments).

## Balance target
Scripted player, 16 seeds per case:
- the two options of any pair, played with an army that suits them, win within 3 of 16 of each other overall;
- each option is the better one against at least one warband;
- a fully trained Barracks on Hard helps, but does not make it a sure win;
- the campaign targets from Release 7 still hold with everything switched off.

## Testing
Unit tests for each effect, the one-choice rule, Levy refunds, the save migration and the unchanged replay with no
upgrades. `tests/e2e.mjs` covers the Barracks and the keep choices, online and offline. How the narrower buttons feel
can only be checked on the real iPhone.

## Left to the builder
Exact numbers within the targets above, small visual effects for burning, frost and knockback, and the Horde's
remaining tier 3 choices.
