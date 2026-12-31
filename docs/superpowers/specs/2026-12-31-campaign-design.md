# Release 7: the campaign road

Status: approved by Oli in chat, 2026-12-31, with three graphics improvements added:
- **A look for each region** (misty woods, stormy iron hills, glowing swamp, snowy peaks at dawn), used in Skirmish
  too, by warband.
- **Clearer soldiers:** lighter bodies and a thin bright edge, so a melee is readable.
- **Base health bars** that are not hidden behind the counters or off the top of the screen.

## Why
Oli puts the game down because there is nothing to aim for. The campaign gives a visible goal (the Dark Tower at
the end of the road), a next step every time, and new units earned along the way.

Decided by Oli in chat: a campaign built around a map, stars and unlocks; star gates between regions; the whole road
of twelve battles on one screen (mockup A). Everything else here is a proposal until he approves it.

## Goals
1. **The map.** One landscape screen in the game's dusk scenery: twelve battles on a winding road through four
   regions, a gate before regions 2 to 4, and a strip along the bottom with the chosen battle's name, its twist, its
   three stars, its unlock and a Fight (or Replay) button. It opens with the next unwon battle chosen. A locked
   battle says what it needs ("Needs 10 stars, you have 9" or "Win Shield Wall first").
2. **Twelve battles** of about 3 to 5 minutes (the last up to 8), each with a fixed warband and one twist.
3. **Stars.** Win; win under the battle's target time; win with the keep at half health or more. Stars count only on
   a win, are kept one by one (they can come from different attempts), and are never lost.
4. **Gates.** A battle opens when the one before it is won. Regions 2, 3 and 4 also need 5, 10 and 15 stars in total.
5. **Unlocks.** The campaign starts with miners, footmen and archers. Later units, lightning and keep upgrades come
   from winning battles, as in the table. An unlock counts from the next battle on, replays included.
6. **Skirmish** is today's game, unchanged, with everything available from the start.

## The battles
| # | Region (warband) | Battle | Twist | Winning unlocks |
|---|---|---|---|---|
| 1 | Goblin Woods (swarm) | The Old Road | Weak tower, no raid | Shield Knight |
| 2 | | Night Raid | Three goblin raids on the miners | Lightning |
| 3 | | The Goblin King | The Horde starts with a warband of grunts | Keep upgrades |
| 4 | Iron Hills (brutes) | Broken Mine | You start with one miner | Battle Wizard |
| 5 | | Shield Wall | The Horde starts with Forged Armour | |
| 6 | | The Iron Warlord | Brutes on the field from the start, stronger tower | |
| 7 | Shaman Fens (shamans) | Witchlights | The Horde starts with full mana | Stone Golem |
| 8 | | Ash Rain | Horde lightning recharges twice as fast | |
| 9 | | The High Shaman | Shamans on the field from the start, stronger tower | |
| 10 | Troll Peaks (trolls) | Boulder Pass | A troll on the field from the start | |
| 11 | | Last Light | The walls start to crack at 3:00 | |
| 12 | | The Dark Tower | Full-strength tower, Hard Horde | The campaign is won |

## Crowns and quests
- Each new star pays 10, 15, 20 or 25 crowns by region (630 in all). Replays without a new star pay nothing for the
  battle; a loss pays 3. The daily bonus, daily quests and achievements work as they do now.
- Each battle has a base difficulty. It sets the Horde's play and counts for the "Win on Normal or Hard" quest.
- Campaign battles do not touch the Skirmish win/loss record, or the achievements that read it.
- Shop upgrades apply, with the same on/off switch.

## Screens
- **Title:** Campaign is the big button and Skirmish the second. Skirmish opens a small panel with Easy, Normal,
  Hard and Fight. Quests, Shop, Sound and How to play stay.
- **In battle:** units not yet unlocked have no button; the same goes for lightning and the keep upgrades. The
  message at the start gives the battle's name and twist.
- **End:** the three stars (new ones marked), crowns, anything unlocked, then Map and Retry. After a win the map
  opens on the next battle. Quitting a campaign battle also returns to the map.

## Non-goals
Resuming a battle after iOS closes the app, the hero, boons, new spells, new units and new art for the bosses. The
three region bosses are ordinary battles with a stronger start, not a special unit.

## Anti-goals
- A gate that feels like a wall: a player who wins every battle with one or two extra stars per region never waits.
- A battle whose warband needs a unit the player does not have yet.
- Crown farming on early battles.

## Constraints
- The sim stays pure and seeded. Battles are data: warband, base difficulty and overrides passed to `createWorld`.
  Locked units, lightning and keep upgrades are refused by the sim, not only hidden by the HUD.
- Same storage key, `schema: 3`, with a migration. Only the stars are saved; wins, gates and unlocks are worked out
  from them. Existing crowns, upgrades and records are kept.
- 44px targets, inside the safe area at 874x402. Where the road does not fit (667x375), it scrolls sideways.
- Works offline: new files go in the service worker's shell and the cache version goes up.

## Approaches considered
- **Progress:** star gates (chosen by Oli: stars matter and replays have a point); a straight road (simplest, but
  stars are only for show); branching paths (most replayable, much harder to balance).
- **Map:** the whole road at once (chosen by Oli: the Dark Tower is always in sight); one region at a time (bigger
  buttons and scenery, but it hides the goal).
- **Battles:** data over the existing battle setup (chosen: small, testable, easy to tune); a script of timed events
  per battle (richer, but a new system to build and balance).

## Balance target
A scripted player limited to each battle's unlocked units, 16 seeds per battle:
- wins at least 12 of 16 on battles 1 to 9 and 10 of 16 on battles 10 to 12;
- typical win 3 to 5 minutes (battle 12 up to 8), with nothing past 12 minutes;
- target times set so that about half of its wins earn the time star.

## Testing
Unit tests for stars, gates, unlocks, crowns, the save migration and each battle's setup; `tests/e2e.mjs` for the map
online and offline and its fit on screen. Then a campaign battle won in the live game at 874x402.
How the map feels under a thumb can only be checked on the real iPhone.

## Left to the builder
Exact tower strength, starting gold, timings and target times (from the probe), and the wording of the twists.
