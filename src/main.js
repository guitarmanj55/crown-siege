// Crown Siege: wires the simulation, renderer, HUD, input and audio together.
// The simulation runs at a fixed 60 Hz; the screen is redrawn every animation frame.
import { createWorld, step, skipToBattle, STEP } from './sim/world.js';
import { train, sellUnit } from './sim/economy.js';
import { setStance } from './sim/orders.js';
import { castSpell, spellBlock } from './sim/spells.js';
import { KEEP_UPGRADES, buyKeepUpgrade, upgradeBlock } from './sim/upgrades.js';
import { WARBANDS } from './sim/warbands.js';
import { UNIT_TYPES, STATS } from './sim/factions.js';
import { drawScene } from './render/draw.js';
import { createFx, fxEvent, updateFx, drawFx, drawFlash, burst } from './render/fx.js';
import { createCamera, resizeCamera, updateCamera, centerOn, drawMinimap, sx } from './render/camera.js';
import { createHud } from './ui/hud.js';
import { attachInput } from './ui/input.js';
import { showScreen, renderTitle, renderSkirmish, renderCrowns, renderEnd, renderSound, renderQuests, renderShop, renderBarracks } from './ui/menus.js';
import { renderMap, showBattle, starRow, campaignLine } from './ui/map.js';
import { BATTLES, battleBlock, battleOptions, nextBattle, recordBattle } from './campaign.js';
import { loadSave, writeSave, recordResult } from './ui/store.js';
import { unlockAudio, sfx, setSound, suspendAudio, resumeAudio } from './audio.js';
import { FACTIONS } from './sim/factions.js';
import { refreshDaily, summarize, applyGame, checkAchievements, boonsFor, buyUpgrade, buyTraining, chooseMastery, chooseBanner, bannerColors } from './progress.js';

const PLAYER = 'kingdom';
const $ = (s) => document.querySelector(s);
const canvas = $('#view');
const ctx = canvas.getContext('2d', { alpha: false });
const mini = $('#minimap');
const mctx = mini.getContext('2d');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const save = loadSave();
setSound(save.sound);
const cam = createCamera();
let fx = createFx();
const aim = { active: false, x: null };

// mode: 'title' (attract battle behind the menu) | 'map' (campaign map, nothing drawn behind it) | 'playing' | 'paused' | 'ended'
let mode = 'title';
let world = null;
let battle = null; // the campaign battle being fought (its number, from 0), or null in a Skirmish
let chosen = 0; // the battle picked on the map
let difficulty = save.difficulty;
let acc = 0;
let lastFrame = performance.now();
let clock = 0;
let endTimer = 0;
let met = new Set(); // the Horde's own troops already announced this battle
let fightX = 0; // title: where the last blows landed
let dpr = 1;
let mmW = 0, mmH = 0;

function newAttract() {
  world = createWorld({ ai: { kingdom: 'normal', horde: 'normal' }, seed: (Math.random() * 1e9) | 0 });
  fightX = skipToBattle(world);
  fx = createFx();
  acc = 0;
  endTimer = 0;
  centerOn(cam, fightX, world.width);
}

/** Start (or restart) a battle: the campaign's `battle`, or a Skirmish when it is null. */
function startGame() {
  const seed = (Math.random() * 1e9) | 0;
  if (battle === null) {
    difficulty = save.difficulty;
    world = createWorld({ ai: { horde: difficulty }, seed, boons: { [PLAYER]: boonsFor(save) } });
  } else {
    difficulty = BATTLES[battle].diff;
    world = createWorld({ ...battleOptions(save, battle), seed });
  }
  met = new Set();
  fx = createFx();
  aim.active = false;
  acc = 0;
  endTimer = 0;
  centerOn(cam, world.buildings[PLAYER].x + 330, world.width);
  mode = 'playing';
  showScreen(null);
  resize(); // puts the ground back at its playing height; the minimap has a size only once the HUD is showing
  hud.reset(world.factions[PLAYER]);
  const band = WARBANDS[world.warband];
  if (battle === null) hud.say(band.name, band.hint, 7);
  else hud.say(BATTLES[battle].name, BATTLES[battle].twist, 7);
  sfx('horn');
}

/** The campaign map, with a battle chosen (by default the next one to win). */
function openMap(i = nextBattle(save)) {
  mode = 'map';
  chosen = i;
  showScreen('map');
  drawMap();
  showBattle(chosen);
}
function drawMap() {
  renderCrowns(save);
  renderMap(save, chosen, { onSelect: (i) => { unlockAudio(); chosen = i; sfx('click'); drawMap(); $(`.mapNode[data-battle="${i}"]`).focus({ preventScroll: true }); } });
}
function fightChosen() {
  unlockAudio();
  if (battleBlock(save, chosen)) { sfx('denied'); return; }
  battle = chosen;
  startGame();
}
/** Leave a battle: back to the map it came from, or to the menu. */
function leave() {
  if (battle === null) toTitle();
  else openMap(battle);
}

function pause() {
  if (mode !== 'playing') return;
  mode = 'paused';
  aim.active = false;
  showScreen('pause');
}

function resume() {
  if (mode !== 'paused') return;
  mode = 'playing';
  lastFrame = performance.now();
  showScreen(null);
  resumeAudio();
}

function toTitle() {
  mode = 'title';
  resize();
  newAttract();
  showMenu();
}

// The title menu over the attract battle (also the way back from quests and the shop).
function showMenu() {
  const rolled = refreshDaily(save, new Date());
  if (checkAchievements(save).length || rolled) writeSave(save);
  renderTitle(save, campaignLine(save));
  showScreen('title');
}

function finish() {
  const won = world.winner === PLAYER;
  const result = summarize(world, PLAYER, difficulty);
  if (battle === null) {
    recordResult(save, difficulty, won, world.t);
    renderEnd(won, difficulty, world, PLAYER, applyGame(save, result, new Date()));
  } else {
    const got = recordBattle(save, battle, result);
    const rewards = applyGame(save, result, new Date(), got.lines);
    renderEnd(won, BATTLES[battle].name, world, PLAYER, rewards, { stars: won ? starRow(got.mask) : '', unlocked: got.unlocked });
  }
  writeSave(save);
  showScreen('end');
  sfx(won ? 'victory' : 'defeat');
}

// ---------- sizing ----------
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  resizeCamera(cam, w, h, mode === 'title' ? 0.9 : 0.72);
  const r = mini.getBoundingClientRect();
  mmW = r.width || 240; mmH = r.height || 30;
  mini.width = Math.round(mmW * dpr);
  mini.height = Math.round(mmH * dpr);
}
function onResize() {
  resize();
  if (mode === 'map') { drawMap(); showBattle(chosen); }
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

// ---------- events from the sim -> effects and sound ----------
function volAt(x) {
  const c = cam.x + cam.viewW / 2;
  const d = Math.abs(x - c) - cam.viewW / 2;
  return d <= 0 ? 1 : Math.max(0, 1 - d / 500);
}

function handleEvents() {
  for (const ev of world.events) {
    fxEvent(fx, ev, cam, { player: PLAYER });
    if (mode === 'title' && ev.type === 'hit') fightX += (ev.x - fightX) * 0.2;
    if (mode !== 'playing') continue;
    const v = volAt(ev.x);
    switch (ev.type) {
      case 'hit':
        if (!ev.missile) sfx(STATS[ev.unit].big || ev.unit === 'tank' || ev.faction === 'horde' ? 'thud' : 'clang', v * 0.8);
        break;
      case 'shoot':
        sfx(ev.unit === 'mage' || ev.unit === 'highShaman' ? 'orb' : ev.unit === 'boulder' ? 'whoosh' : ev.faction === 'horde' && ev.unit === 'ranged' ? 'whoosh' : 'twang', v * 0.6);
        break;
      case 'death': sfx('death', v * 0.7); break;
      case 'coin': if (ev.faction === PLAYER) sfx('coin', v * 0.4); break;
      case 'spawn': {
        if (ev.faction === PLAYER) { sfx('spawn', 0.6); break; }
        const foe = FACTIONS[ev.faction].units[ev.unit];
        if (!foe.hint || met.has(ev.unit)) break;
        met.add(ev.unit);
        hud.say(foe.name, foe.hint, 6);
        break;
      }
      case 'heal': sfx('heal', v * 0.7); break;
      case 'power': sfx(ev.power === 'slam' ? 'boom' : ev.power === 'storm' ? 'cast' : 'roar', Math.max(0.3, v)); break;
      case 'bossDown': hud.say(`${FACTIONS[ev.faction].units[ev.unit].name} falls`, `${ev.amount} gold, and the Horde falls back.`); sfx('victory'); break;
      case 'buildingHit': sfx('buildingHit', v * 0.7); break;
      case 'stomp': sfx('stomp', v * 0.9); break;
      case 'blast': sfx(ev.fire ? 'boom' : 'blast', v * 0.8); break;
      case 'spellCast': sfx('cast', v); break;
      case 'raid': met.add(ev.unit); hud.say(ev.unit === 'wolf' ? 'Wolf raid' : 'Goblin raid', 'They are after your miners. Get a soldier out.'); sfx('horn'); break;
      case 'lightning': sfx('lightning', Math.max(0.4, v)); break;
    }
  }
}

// Smoke and embers from a badly damaged building.
function ambient(dt) {
  for (const id of ['kingdom', 'horde']) {
    const b = world.buildings[id];
    const k = b.hp / b.maxHp;
    if (k > 0.5) continue;
    if (Math.random() < dt * (k < 0.25 ? 14 : 6)) {
      const x = b.x + (Math.random() - 0.5) * 90;
      const y = -80 - Math.random() * 90;
      burst(fx, x, y, 1, { color: 'rgba(60,55,60,0.55)', speed: 18, life: 1.8, size: 6, g: -25, kind: 'dust', angle: -Math.PI / 2, spread: 0.6 });
      if (k < 0.25) burst(fx, x, y, 2, { color: '#ff8a2a', speed: 40, life: 0.7, size: 1.8, g: -60, kind: 'ember' });
    }
  }
}

// Title: the camera drifts along with the fighting.
function attractCamera(dt) {
  const target = fightX - cam.viewW / 2;
  cam.x += (target - cam.x) * Math.min(1, dt * 0.4);
}

// ---------- the loop ----------
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (mode === 'map') { requestAnimationFrame(frame); return; } // the map covers the battlefield
  const running = mode !== 'paused';
  if (running) {
    clock += dt;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) {
      step(world);
      handleEvents();
      acc -= STEP;
      n++;
    }
    if (n === 6) acc = 0; // fell behind (tab switch, slow frame): drop the backlog rather than spiral
    updateFx(fx, dt);
    ambient(dt);
  }
  if (mode === 'title') {
    attractCamera(dt);
    if (world.t > 900) newAttract(); // a stalemate; most end with a win well before
    if (world.over) { endTimer += dt; if (endTimer > 4) { endTimer = 0; newAttract(); } }
  }
  if (mode === 'playing' && world.over) {
    endTimer += dt;
    aim.active = false;
    if (endTimer > 2.2) { mode = 'ended'; finish(); }
  }
  updateCamera(cam, dt, world.width, reducedMotion.matches);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene(ctx, world, cam, clock, aim.active ? aim : null, reducedMotion.matches);
  if (mode === 'playing' && !world.over && hud.mode !== 'keep') drawKeepHint();
  drawFx(ctx, fx, cam);
  drawFlash(ctx, fx, cam.w, cam.h);

  if (mode === 'playing' || mode === 'paused') {
    hud.update(world, aim.active);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMinimap(mctx, mmW, mmH, world, cam, FACTIONS);
  }
  requestAnimationFrame(frame);
}

// ---------- controls ----------
function doTrain(type) {
  unlockAudio();
  if (mode !== 'playing' || world.over) return;
  if (train(world, PLAYER, type)) sfx('click');
  else sfx('denied');
}
function doSell(type) {
  unlockAudio();
  if (mode !== 'playing' || world.over) return;
  sfx(sellUnit(world, PLAYER, type) ? 'click' : 'denied');
}
function doUpgrade(id, choice) {
  unlockAudio();
  if (mode !== 'playing') return false;
  const ok = buyKeepUpgrade(world, PLAYER, id, choice);
  sfx(ok ? 'coin' : 'denied');
  return ok;
}
function toggleKeep() {
  if (mode !== 'playing' || world.over || world.factions[PLAYER].locked.has('keep')) return;
  hud.setMode(hud.mode === 'keep' ? 'train' : 'keep');
  sfx('click');
}
/** A tap on the battlefield: on the keep, it opens (or closes) the upgrades. */
function tapField(x, y) {
  const b = world.buildings[PLAYER];
  const dx = Math.abs(x - sx(cam, b.x)), up = cam.groundY - y;
  if (dx < 85 * cam.scale && up > -10 * cam.scale && up < 260 * cam.scale) toggleKeep();
}
/** A gold arrow over the keep while an upgrade can be bought. */
function drawKeepHint() {
  if (!Object.keys(KEEP_UPGRADES).some((id) => !upgradeBlock(world, PLAYER, id))) return;
  const s = cam.scale, x = sx(cam, world.buildings[PLAYER].x);
  if (x < -40 || x > cam.w + 40) return;
  const y = cam.groundY - 190 * s + (reducedMotion.matches ? 0 : Math.sin(clock * 3) * 3 * s);
  ctx.fillStyle = 'rgba(20,14,30,0.8)';
  ctx.beginPath(); ctx.arc(x, y, 13 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(x, y - 8 * s); ctx.lineTo(x + 7 * s, y); ctx.lineTo(x + 2.5 * s, y); ctx.lineTo(x + 2.5 * s, y + 7 * s);
  ctx.lineTo(x - 2.5 * s, y + 7 * s); ctx.lineTo(x - 2.5 * s, y); ctx.lineTo(x - 7 * s, y);
  ctx.fill();
}
function doStance(s) {
  unlockAudio();
  if (mode !== 'playing' || world.over) return;
  if (world.factions[PLAYER].stance !== s) sfx(s === 'attack' ? 'horn' : 'click');
  setStance(world, PLAYER, s);
}
function doSpell() {
  unlockAudio();
  if (mode !== 'playing' || world.over) return;
  if (aim.active) { aim.active = false; return; }
  if (spellBlock(world, PLAYER, 'lightning')) { sfx('denied'); return; }
  aim.active = true;
  aim.x = cam.x + cam.viewW * 0.6;
}
function doCast(x) {
  aim.active = false;
  if (!castSpell(world, PLAYER, 'lightning', x)) sfx('denied');
}

// Banner colours are looks only: the renderer reads the faction's colours, the sim never does.
function applyBanner() {
  Object.assign(FACTIONS[PLAYER].colors, bannerColors(save));
  hud.redrawIcons();
}

const shopHandlers = {
  onUpgrade(id) {
    sfx(buyUpgrade(save, id) ? 'coin' : 'denied');
    writeSave(save);
    renderShop(save, shopHandlers);
  },
  onBanner(id) {
    if (!chooseBanner(save, id)) { sfx('denied'); return; }
    sfx('click');
    writeSave(save);
    applyBanner();
    renderShop(save, shopHandlers);
  },
};

let soldier = 'melee'; // the one chosen in the Barracks
const barracksHandlers = {
  onSelect(type) { soldier = type; sfx('click'); renderBarracks(save, soldier, barracksHandlers); },
  onTrain(type) {
    sfx(buyTraining(save, type) ? 'coin' : 'denied');
    writeSave(save);
    renderBarracks(save, soldier, barracksHandlers);
  },
  onMastery(type, id) {
    if (!chooseMastery(save, type, id)) { sfx('denied'); return; }
    sfx('click');
    writeSave(save);
    renderBarracks(save, soldier, barracksHandlers);
  },
};

const hud = createHud(PLAYER, {
  onTrain: doTrain,
  onSell: doSell,
  onUpgrade: doUpgrade,
  onTap: () => { unlockAudio(); sfx('click'); },
  onStance: doStance,
  onSpell: doSpell,
  onPause: () => { unlockAudio(); pause(); },
});

attachInput({
  canvas, minimap: mini, cam, aim,
  getWorld: () => world,
  isActive: () => mode === 'playing',
  onCast: doCast,
  onTap: tapField,
  onUnlock: unlockAudio,
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p') { if (mode === 'playing') pause(); else if (mode === 'paused') resume(); return; }
  if (mode !== 'playing') return;
  const i = '1234567'.indexOf(e.key);
  if (i >= 0) { if (hud.mode === 'sell') doSell(UNIT_TYPES[i]); else doTrain(UNIT_TYPES[i]); }
  else if (e.key === 'g') doStance('garrison');
  else if (e.key === 'd') doStance('defend');
  else if (e.key === 'a') doStance('attack');
  else if (e.key === 'u') toggleKeep();
  else if (e.key === 'x') hud.setMode(hud.mode === 'sell' ? 'train' : 'sell');
  else if (e.key === 'l' || e.key === ' ') doSpell();
  else if (e.key === 'ArrowLeft') cam.vx = -900;
  else if (e.key === 'ArrowRight') cam.vx = 900;
});

for (const b of document.querySelectorAll('[data-diff]')) {
  b.addEventListener('click', () => { unlockAudio(); save.difficulty = b.dataset.diff; writeSave(save); renderSkirmish(save); sfx('click'); });
}
const toggleSound = () => {
  unlockAudio();
  save.sound = !save.sound;
  setSound(save.sound);
  writeSave(save);
  renderSound(save.sound);
  sfx('click');
};
$('#soundBtn').addEventListener('click', toggleSound);
$('#soundBtn2').addEventListener('click', toggleSound);
$('#campaignBtn').addEventListener('click', () => { unlockAudio(); sfx('click'); openMap(); });
$('#mapBack').addEventListener('click', () => { sfx('click'); toTitle(); });
$('#fightBtn').addEventListener('click', fightChosen);
$('#skirmishBtn').addEventListener('click', () => { unlockAudio(); sfx('click'); renderSkirmish(save); showScreen('skirmish'); });
$('#skirmish .back').addEventListener('click', showMenu);
$('#playBtn').addEventListener('click', () => { unlockAudio(); battle = null; startGame(); });
$('#helpBtn').addEventListener('click', () => { unlockAudio(); showScreen('help'); });
$('#help .back').addEventListener('click', () => showScreen('title'));
$('#questsBtn').addEventListener('click', () => {
  unlockAudio();
  if (refreshDaily(save, new Date())) writeSave(save);
  renderQuests(save, new Date());
  showScreen('quests');
  sfx('click');
});
$('#shopBtn').addEventListener('click', () => { unlockAudio(); renderShop(save, shopHandlers); showScreen('shop'); sfx('click'); });
$('#barracksBtn').addEventListener('click', () => { unlockAudio(); renderBarracks(save, soldier, barracksHandlers); showScreen('barracks'); sfx('click'); });
$('#upgradesToggle').addEventListener('click', () => {
  save.useUpgrades = !save.useUpgrades;
  writeSave(save);
  renderShop(save, shopHandlers);
  sfx('click');
});
for (const b of document.querySelectorAll('#quests .back, #shop .back, #barracks .back')) b.addEventListener('click', showMenu);
$('#resumeBtn').addEventListener('click', resume);
$('#restartBtn').addEventListener('click', startGame);
$('#quitBtn').addEventListener('click', leave);
// The end screen's two buttons: after a campaign win the big one goes on to the map (see renderEnd).
const wonCampaign = () => battle !== null && world.winner === PLAYER;
$('#againBtn').addEventListener('click', () => { if (wonCampaign()) openMap(); else startGame(); });
$('#menuBtn').addEventListener('click', () => { if (wonCampaign()) startGame(); else leave(); });
document.addEventListener('pointerdown', unlockAudio, { once: true });

// Going to the background pauses the game (and the audio).
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); suspendAudio(); }
  else if (mode !== 'paused') resumeAudio();
});
window.addEventListener('pagehide', pause);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // no pinch-zoom
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // ask iOS not to evict saved data
}

// Debug hook for checks in the browser (not used by the game itself).
window.__crown = { get world() { return world; }, get mode() { return mode; }, cam, hud };

applyBanner();
toTitle();
requestAnimationFrame(frame);
