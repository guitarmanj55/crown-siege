// In-game HUD: resources, the left bar (train, sell or keep upgrades), army commands and the lightning button.
import { STATS, FACTIONS, SPELLS, UNIT_TYPES } from '../sim/factions.js';
import { trainBlock, popUsed, POP_CAP, sellableCount } from '../sim/economy.js';
import { KEEP_UPGRADES, upgradeBlock } from '../sim/upgrades.js';
import { spellBlock } from '../sim/spells.js';
import { drawUnitFigure } from '../render/draw.js';
import { LOOKS } from '../render/parts.js';

const $ = (s) => document.querySelector(s);

function iconUnit(type) {
  return { faction: 'kingdom', type, facing: 1, state: 'idle', atkT: -1, jitter: 0, walk: 0, hitT: 0, hp: 1, maxHp: 1, carry: 0, workT: 0, z: 0 };
}

export function drawIcon(canvas, type) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = 50, h = 42;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const look = LOOKS[FACTIONS.kingdom.units[type].look];
  drawUnitFigure(c, iconUnit(type), 25, 40, 0.68 / Math.sqrt(look.size), 0.6);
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
    b.innerHTML = `<canvas></canvas><i class="minus"></i><span class="have"></span><span class="cost price">${s.cost.gold}${s.cost.mana ? `<s>${s.cost.mana}</s>` : ''}</span><span class="cost count"></span><span class="q" hidden></span><span class="bar"></span>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'sell') handlers.onSell(type); else handlers.onTrain(type); });
    train.appendChild(b);
    icon(b.querySelector('canvas'), type);
    buttons[type] = { el: b, q: b.querySelector('.q'), bar: b.querySelector('.bar'), have: b.querySelector('.have'), count: b.querySelector('.count'), state: {} };
    if (type === 'worker') train.appendChild(sellBtn);
  }

  // Keep upgrades take the unit buttons' place.
  const keepBar = $('#keepBar');
  const ups = {};
  for (const [id, up] of Object.entries(KEEP_UPGRADES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'upBtn';
    b.innerHTML = `<b>${up.name}</b><span class="desc">${up.desc}</span><span class="foot"><span class="pips">${up.costs.map(() => '<i></i>').join('')}</span><span class="cost"></span></span>`;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onUpgrade(id); });
    keepBar.appendChild(b);
    ups[id] = { el: b, cost: b.querySelector('.cost'), pips: [...b.querySelectorAll('.pips i')] };
  }
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'unitBtn close';
  closeBtn.setAttribute('aria-label', 'Close keep upgrades');
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  closeBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onTap(); setMode('train'); });
  keepBar.appendChild(closeBtn);

  function setMode(m) {
    mode = m;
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
  /** A new battle. locked: what the player may not use in it (unit types, 'lightning'), left out of the bar. */
  function reset(locked = new Set()) {
    setMode('train');
    news.hidden = true;
    clearTimeout(newsTimer);
    for (const type of UNIT_TYPES) buttons[type].el.hidden = locked.has(type);
    spellBtn.hidden = locked.has('lightning');
  }

  const cmds = [...document.querySelectorAll('#cmds [data-stance]')];
  for (const c of cmds) c.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onStance(c.dataset.stance); });
  const spellBtn = $('#spellBtn');
  spellBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); handlers.onSpell(); });
  $('#pauseBtn').addEventListener('click', () => handlers.onPause());

  const el = { gold: $('#gold'), mana: $('#mana'), pop: $('#pop'), inside: $('#insideCount'), hint: $('#aimHint') };
  const last = {};
  const set = (key, node, val) => { if (last[key] !== val) { last[key] = val; node.textContent = val; } };
  const cls = (key, node, name, on) => { const k = key + name; if (last[k] !== on) { last[k] = on; node.classList.toggle(name, on); } };

  function update(world, aiming) {
    const f = world.factions[player];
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
      u.pips.forEach((p, i) => { cls('pip' + id + i, p, 'on', i < tier); });
      cls('up' + id, u.el, 'off', !!upgradeBlock(world, player, id));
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
