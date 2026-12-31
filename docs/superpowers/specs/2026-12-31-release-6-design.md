# Release 6: more to decide in a battle

Approved by Oli in chat, 2026-12-31.

## Why
Once the army marches, lightning is the only decision left; at 40 population gold has no use; the Horde always
trains the same mix; and nothing attacks before 2:30 on Normal. Oli likes sending miners home and asked whether
it should become a sell option.

## Goals
1. **Sell any unit.** The red-minus button becomes a switch: on, every unit button shows a red minus and a tap
   sends one of that type home; tap the switch again to go back to training. Queued units of that type are
   cancelled first (full refund, gold and mana). Otherwise the most wounded one walks home and pays half its gold
   price times its remaining health when it arrives; nothing if it dies on the way. Its population place frees
   when it starts for home, as for miners today. No mana back.
2. **Horde warbands.** One per battle, drawn from the world's seeded rng and named at the start with a short hint:
   Goblin swarm (cheap, many), Iron brutes (armour), Shaman circle (splash), Troll host (few, huge, attacks late).
   A warband is data: a training mix plus attack timing. Unit stats do not change.
3. **Early raid.** At about 1:00, two goblins (three on Hard, later on Easy) go for the player's miners.
   They ignore the army order. The player gets a warning.
4. **Keep upgrades in battle.** Tap the keep to spend gold on stronger arrows, faster training or army armour.
   They last for that battle only. The Horde buys them too.

## Non-goals
No hero, no new spell, no orders per unit type, no change to the saved data or to the crown shop.

## Anti-goals
No extra buttons in the bottom bar. Training must stay instant (on touch). Opening the panel must not hide the fight.

## Constraints
The sim stays pure and seeded; stats, warbands and upgrades are data; both factions use the same rules.
Works at 874x402 and 667x375, offline, with 44px targets.

## Approaches considered
- **Selling:** a switch (chosen: easy to find, training stays instant); press and hold (hidden, and would delay
  training until release); a minus on every button (no room).
- **Variety:** warbands as training mixes (chosen: easy to balance, shared stats); separate Horde stats (a full
  rebalance); more unit types (more buttons).
- **Spending gold:** tap the keep (chosen: no new button); buttons in the bar (no room).

## Balance target
Scripted player, 8 seeds or more per difficulty, before and after: Easy, Normal and Hard about as winnable as in
release 5 (8/8, 8/8, 5/8), no single warband much harder than the rest, and no more 30-minute stalls than before.

## Changed while building (2026-12-31)
- Oli picked the bar swap for the keep upgrades and approved changing unit strengths, once testing showed one army
  (archers with a few knights and a golem) beat every warband. Units now have damage bonuses (`vs` in `STATS`), splash
  reaches a limited number of foes, and several costs and stats moved.
- Each warband has its own income multiplier, so the four are closer in difficulty.
- Tried and dropped: a faster siege ramp (no effect on stalls) and a Horde that attacks at bad odds late on (more stalls).

## Left to the builder
Exact costs, tiers and timings, tuned by the probe. Oli picks the keep panel's look from mockups before it is built.
