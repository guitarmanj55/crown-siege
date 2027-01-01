// In-game HUD: resources, the left bar (train, sell or keep upgrades), army commands and the lightning button.
import { STATS, FACTIONS, SPELLS, UNIT_TYPES } from '../sim/factions.js';
import { trainBlock, popUsed, POP_CAP, sellableCount } from '../sim/economy.js';
import { KEEP_UPGRADES, CHOICE_TIER, upgradeBlock, costOf } from '../sim/upgrades.js';
import { spellBlock } from '../sim/spells.js';
import { bossOf } from '../sim/bosses.js';
import { drawUnitFigure } from '../render/draw.js';
import { LOOKS } from '../render/parts.js';

const $ = (s) => document.querySelector(s);

function iconUnit(type) {
  return { faction: 'kingdom', type, facing: 1, state: 'idle', atkT: -1, jitter: 0, walk: 0, hitT: 0, hp: 1, maxHp: 1, carry: 0, workT: 0, z: 0 };
}

/** A Kingdom unit standing in a canvas of w x h CSS pixels; scale is for a figure of normal size, feet the room left below. */
export function drawIcon(canvas, type, w = 50, h = 42, scale = 0.68, feet = 2) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const look = LOOKS[FACTIONS.kingdom.units[type].look];
  drawUnitFigure(c, iconUnit(type), w / 2, h - feet, scale / Math.sqrt(look.size), 0.6);
}

export function createHud(player, handlers) {
  const train = $('#train');
  const buttons = {};
  const icons = [];
  const icon = (canvas, type) => { icons.push([canvas, type]); drawIcon(canvas, type); };
  // What the left bar does: 'train', 'sell' (each unit button sends one home) or 'keep' (upgrades, after tapping the keep).
  let mode = 'train';
  const sellBtn = document.createElement('button');
  sellBtn.type = 'button';
  sellBtn.className = 'unitBtn sell';
  sellBtn.setAttribute('aria-label', 'Sell units');
  sellBtn.innerHTML = '<i class="minus"></i><span class="cost">Sell</span>';
  sellBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onTap(); setMode(mode === 'sell' ? 'train' : 'sell'); });
  for (const type of UNIT_TYPES) {
    const s = STATS[type];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'unitBtn';
    b.setAttribute('aria-label', `Train ${FACTIONS[player].units[type].name}`);
    b.innerHTML = `<canvas></canvas><i class="minus"></i><span class="have"></span><i class="mark" hidden></i><span class="cost price">${s.cost.gold}${s.cost.mana ? `<s>${s.cost.mana}</s>` : ''}</span><span class="cost count"></span><span class="q" hidden></span><span class="bar"></span>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'sell') handlers.onSell(type); else handlers.onTrain(type); });
    train.appendChild(b);
    icon(b.querySelector('canvas'), type);
    buttons[type] = { el: b, q: b.querySelector('.q'), bar: b.querySelector('.bar'), have: b.querySelector('.have'), count: b.querySelector('.count'), price: b.querySelector('.price'), mark: b.querySelector('.mark'), state: {} };
    if (type === 'worker') train.appendChild(sellBtn);
  }

  // Keep upgrades take the unit buttons' place.
  const keepBar = $('#keepBar');
  const ups = {};
  let now = null; // the world last shown
  let choosing = ''; // the upgrade whose two third-tier choices fill the bar
  for (const [id, up] of Object.entries(KEEP_UPGRADES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'upBtn';
    b.innerHTML = `<b>${up.name}</b><span class="desc">${up.desc}</span><span class="foot"><span class="pips">${up.costs.map(() => '<i></i>').join('')}</span><span class="cost"></span></span>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); 
      if (now && now.factions[player].keep[id] === CHOICE_TIER) { handlers.onTap(); choose(id); } else handlers.onUpgrade(id);
    });
    keepBar.appendChild(b);
    ups[id] = { el: b, desc: b.querySelector('.desc'), cost: b.querySelector('.cost'), pips: [...b.querySelectorAll('.pips i')] };
  }
  const picks = [0, 1].map((i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'upBtn pick';
    b.hidden = true;
    b.innerHTML = '<b></b><span class="desc"></span><span class="foot"><span class="kind"></span><span class="cost"></span></span>';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); const id = choosing; if (handlers.onUpgrade(id, KEEP_UPGRADES[id].choices[i].id)) choose(''); });
    keepBar.appendChild(b);
    return b;
  });
  /** Show an upgrade's two choices in place of the four upgrades, or the four again ('' as id). */
  function choose(id) {
    choosing = id;
    for (const k in ups) ups[k].el.hidden = !!id;
    picks.forEach((b, i) => {
      b.hidden = !id;
      if (!id) return;
      const up = KEEP_UPGRADES[id], c = up.choices[i];
      b.querySelector('b').textContent = c.name;
      b.querySelector('.desc').textContent = c.desc;
      b.querySelector('.kind').textContent = 'Pick one';
      b.querySelector('.cost').textContent = String(up.costs[CHOICE_TIER]);
    });
  }
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'unitBtn close';
  closeBtn.setAttribute('aria-label', 'Close keep upgrades');
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  closeBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onTap(); if (choosing) choose(''); else setMode('train'); });
  keepBar.appendChild(closeBtn);

  function setMode(m) {
    mode = m;
    choose('');
    train.hidden = m === 'keep';
    keepBar.hidden = m !== 'keep';
    train.classList.toggle('selling', m === 'sell');
    sellBtn.classList.toggle('on', m === 'sell');
    sellBtn.setAttribute('aria-pressed', String(m === 'sell'));
    sellBtn.querySelector('.cost').textContent = m === 'sell' ? 'Done' : 'Sell';
    for (const type of UNIT_TYPES) buttons[type].el.setAttribute('aria-label', `${m === 'sell' ? 'Sell' : 'Train'} ${FACTIONS[player].units[type].name}`);
  }
  setMode('train');

  // A line of news over the battlefield: the warband, a raid. The latest wins.
  const news = $('#news');
  let newsTimer = 0;
  function say(title, text = '', seconds = 5) {
    news.querySelector('b').textContent = title;
    news.querySelector('span').textContent = text;
    news.hidden = false;
    clearTimeout(newsTimer);
    newsTimer = setTimeout(() => { news.hidden = true; }, seconds * 1000);
  }
  /** A new battle, for the player's side `f`. What it may not use is left out of the bar; a mastered unit gets a mark. */
  function reset({ locked, units }) {
    setMode('train');
    news.hidden = true;
    clearTimeout(newsTimer);
    for (const type of UNIT_TYPES) {
      buttons[type].el.hidden = locked.has(type);
      buttons[type].mark.hidden = !units[type].mastery;
    }
    spellBtn.hidden = locked.has('lightning');
  }

  const cmds = [...document.querySelectorAll('#cmds [data-stance]')];
  for (const c of cmds) c.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onStance(c.dataset.stance); });
  const spellBtn = $('#spellBtn');
  spellBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onSpell(); });
  $('#pauseBtn').addEventListener('click', () => handlers.onPause());

  const el = { gold: $('#gold'), mana: $('#mana'), pop: $('#pop'), inside: $('#insideCount'), hint: $('#aimHint'), boss: $('#bossBar'), bossName: $('#bossBar b'), bossHp: $('#bossBar s') };
  const last = {};
  const set = (key, node, val) => { if (last[key] !== val) { last[key] = val; node.textContent = val; } };
  const cls = (key, node, name, on) => { const k = key + name; if (last[k] !== on) { last[k] = on; node.classList.toggle(name, on); } };

  function update(world, aiming) {
    const f = world.factions[player];
    now = world;
    set('gold', el.gold, String(Math.floor(f.gold)));
    set('mana', el.mana, String(Math.floor(f.mana)));
    set('pop', el.pop, `${popUsed(world, player)}/${POP_CAP}`);
    const counts = {};
    for (const q of f.queue) counts[q.type] = (counts[q.type] || 0) + 1;
    for (const type of UNIT_TYPES) {
      const b = buttons[type];
      const n = counts[type] || 0;
      set('q' + type, b.q, n ? String(n) : '');
      if (b.q.hidden !== !n) b.q.hidden = !n;
      const block = trainBlock(world, player, type);
      const have = sellableCount(world, player, type);
      if (!STATS[type].cost.mana) set('price' + type, b.price, String(costOf(f, type).gold));
      set('have' + type, b.have, have ? String(have) : '');
      set('count' + type, b.count, '×' + (have + n));
      cls('b' + type, b.el, 'off', mode === 'sell' ? have + n === 0 : !!block && block !== 'queue');
      const head = f.queue[0];
      const k = head && head.type === type ? Math.min(1, head.t / STATS[type].trainTime) : 0;
      const w = Math.round(k * 100) + '%';
      if (b.state.w !== w) { b.state.w = w; b.bar.style.width = w; }
    }
    for (const id in ups) {
      const u = ups[id], tier = f.keep[id], costs = KEEP_UPGRADES[id].costs;
      set('up' + id, u.cost, tier < costs.length ? String(costs[tier]) : 'Full');
      const picked = KEEP_UPGRADES[id].choices.find((c) => c.id === f.choice[id]);
      set('updesc' + id, u.desc, picked ? picked.name : tier === CHOICE_TIER ? 'Pick one of 2' : KEEP_UPGRADES[id].desc);
      u.pips.forEach((p, i) => { cls('pip' + id + i, p, 'on', i < tier); });
      cls('up' + id, u.el, 'off', !!upgradeBlock(world, player, id));
    }
    if (choosing) for (const b of picks) b.classList.toggle('off', !!upgradeBlock(world, player, choosing));
    const boss = bossOf(world);
    if (el.boss.hidden !== !boss) el.boss.hidden = !boss;
    if (boss) {
      set('bossName', el.bossName, FACTIONS[boss.faction].units[boss.type].name);
      const w = Math.ceil((boss.hp / boss.maxHp) * 100) + '%';
      if (last.bossHp !== w) { last.bossHp = w; el.bossHp.style.width = w; }
    }
    for (const c of cmds) cls('s' + c.dataset.stance, c, 'on', f.stance === c.dataset.stance);
    let inside = 0;
    for (const u of world.units) if (u.inside && u.faction === player) inside++;
    set('inside', el.inside, inside ? String(inside) : '');
    const cd = f.spellCd.lightning / (SPELLS.lightning.cooldown * f.spellCdMul);
    const cdv = cd.toFixed(2);
    if (last.cd !== cdv) { last.cd = cdv; spellBtn.style.setProperty('--cd', cdv); }
    cls('spell', spellBtn, 'off', !!spellBlock(world, player, 'lightning'));
    cls('spell', spellBtn, 'aiming', aiming);
    if (el.hint.hidden !== !aiming) el.hint.hidden = !aiming;
  }

  // Redraw the unit icons, after the banner colours change.
  function redrawIcons() { for (const [c, type] of icons) drawIcon(c, type); }

  return { update, redrawIcons, setMode, say, reset, get mode() { return mode; } };
}
