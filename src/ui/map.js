// The campaign map: the whole road on one screen (it scrolls sideways where it doesn't fit), and the chosen battle's strip.
import { BATTLES, REGIONS, REGION_SIZE, WIN, TIME, KEEP, UNLOCK_NAMES, battleStars, battleBlock, battlesWon, totalStars, regionOf } from '../campaign.js';
import { fmtTime } from './menus.js';

const $ = (s) => document.querySelector(s);
const ROAD = 700; // least width for the road, so neighbouring battles keep 44px each
const SLOTS = BATTLES.length + REGIONS.length - 1; // battles plus the gates between regions
const HILLS = ['#2f4a35', '#5b4350', '#2f4d57', '#4b3f6b'];
const DEEP = ['#1f3226', '#3a2b3a', '#1f343e', '#2f2848'];

const slotOf = (i) => i + regionOf(i);

export function starShape(on) {
  return `<svg class="star${on ? ' on' : ''}" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L10 15l-5.6 3.2 1.3-6.3L1 7.6l6.3-.7z"/></svg>`;
}
export const starRow = (mask) => [WIN, TIME, KEEP].map((s) => starShape(mask & s)).join('');

const LOCK = '<svg class="lock" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor"/></svg>';
const CROWN = '<svg class="boss" viewBox="0 0 24 20" aria-hidden="true"><path d="M2 18V5l5.500 5L12 1l4.500 9L22 5v13z" fill="currentColor"/></svg>';

/** One region's silhouette: x0..x1 wide, standing on `base`, up to h tall. */
function scenery(k, x0, x1, base, h) {
  const w = x1 - x0;
  const X = (f) => (x0 + w * f).toFixed(1), Y = (f) => (base - h * f).toFixed(1);
  const hill = (d) => `<path d="M${X(-0.02)} ${base}${d}V${base}z" fill="${HILLS[k]}"/>`;
  let s = '';
  if (k === 0) {
    s = hill(`V${Y(0.35)}Q${X(0.4)} ${Y(0.6)} ${X(1.02)} ${Y(0.3)}`);
    for (let i = 0; i < 9; i++) {
      const f = (i + 0.5) / 9, q = 0.32 + 0.1 * ((i * 7) % 3), half = (h * q * 0.3) / w;
      s += `<path d="M${X(f - half)} ${Y(0.36)}L${X(f)} ${Y(0.36 + q)}L${X(f + half)} ${Y(0.36)}z" fill="${DEEP[k]}"/>`;
    }
  } else if (k === 1) {
    s = hill(`V${Y(0.3)}L${X(0.2)} ${Y(0.7)}L${X(0.34)} ${Y(0.66)}L${X(0.52)} ${Y(0.35)}L${X(0.72)} ${Y(0.85)}L${X(0.84)} ${Y(0.8)}L${X(1.02)} ${Y(0.35)}`)
      + `<path d="M${X(0.72)} ${Y(0.85)}L${X(0.84)} ${Y(0.8)}L${X(1.02)} ${Y(0.35)}V${base}H${X(0.76)}z" fill="${DEEP[k]}"/>`;
  } else if (k === 2) {
    s = hill(`V${Y(0.35)}Q${X(0.5)} ${Y(0.2)} ${X(1.02)} ${Y(0.4)}`);
    for (let i = 0; i < 5; i++) {
      const f = (i + 0.6) / 5.4;
      s += `<path d="M${X(f)} ${Y(0.25)}Q${X(f + 0.02)} ${Y(0.5)} ${X(f - 0.01)} ${Y(0.7)}M${X(f)} ${Y(0.5)}L${X(f + 0.045)} ${Y(0.64)}" stroke="${DEEP[k]}" stroke-width="4" fill="none"/>`
        + `<circle cx="${X(f + 0.07)}" cy="${Y(0.5)}" r="2.500" fill="#9dff6a"/>`;
    }
  } else {
    s = hill(`V${Y(0.4)}L${X(0.25)} ${Y(0.95)}L${X(0.45)} ${Y(0.45)}L${X(0.62)} ${Y(0.8)}L${X(1.02)} ${Y(0.4)}`)
      + `<path d="M${X(0.17)} ${Y(0.77)}L${X(0.25)} ${Y(0.95)}L${X(0.33)} ${Y(0.75)}L${X(0.28)} ${Y(0.7)}L${X(0.23)} ${Y(0.75)}z" fill="#d9d2ec"/>`
      + `<path d="M${X(0.8)} ${Y(0.3)}V${Y(1.05)}L${X(0.83)} ${Y(0.98)}L${X(0.86)} ${Y(1.15)}L${X(0.89)} ${Y(0.98)}L${X(0.92)} ${Y(1.05)}V${Y(0.3)}z" fill="#171122"/><circle cx="${X(0.86)}" cy="${Y(0.8)}" r="4" fill="#ff7a4a"/>`;
  }
  return s;
}

/** Draw the map with battle `selected` in the strip. handlers: { onSelect(i) } */
export function renderMap(save, selected, handlers) {
  const scroll = $('#mapScroll'), stage = $('#mapStage');
  const pad = getComputedStyle($('#mapInfo')); // the strip already sits inside the safe area
  const left = parseFloat(pad.left), right = parseFloat(pad.right);
  const W = Math.max(window.innerWidth, ROAD + left + right), H = window.innerHeight;
  const floor = $('#mapInfo').offsetTop;
  const mid = Math.round((56 + floor) / 2 + 26), horizon = mid + 34;
  const x = (j) => left + 28 + (j * (W - left - right - 56)) / (SLOTS - 1);
  const y = (j) => mid + 18 * Math.sin(j * 1.25);
  const total = totalStars(save);
  const keepScroll = scroll.scrollLeft;

  stage.style.width = `${W}px`;
  let road = '';
  for (let j = -3; j <= SLOTS + 2; j += 0.25) road += `${j > -3 ? 'L' : 'M'}${x(j).toFixed(1)} ${y(j).toFixed(1)}`;
  // Region k runs from its gate to the next.
  const edge = (k) => (k === 0 ? 0 : k === REGIONS.length ? W : x(k * (REGION_SIZE + 1) - 1));
  let art = `<rect width="${W}" height="${H}" fill="#352550"/><rect y="${horizon - 130}" width="${W}" height="70" fill="#5a3463"/><rect y="${horizon - 60}" width="${W}" height="62" fill="#8f4a68"/>`;
  REGIONS.forEach((_, k) => { art += scenery(k, edge(k), edge(k + 1), horizon, Math.min(170, mid - 80)); });
  art += `<rect y="${horizon - 36}" width="${W}" height="${H}" fill="#1d1a22"/>`
    + `<path d="${road}" fill="none" stroke="#120e1a" stroke-width="16" stroke-linejoin="round"/><path d="${road}" fill="none" stroke="#a78a5c" stroke-width="10" stroke-linejoin="round"/>`;
  REGIONS.forEach((r, k) => {
    if (!k) return;
    const j = k * (REGION_SIZE + 1) - 1, gx = x(j), gy = y(j), open = total >= r.need;
    art += `<path d="M${gx - 17} ${gy + 17}V${gy - 21}h7v6h7v-6h6v6h7v-6h7V${gy + 17}z" fill="${open ? '#6d84a6' : '#4a4850'}" stroke="#120e1a"/>`
      + `<path d="M${gx - 7} ${gy + 17}v-14a7 7 0 0 1 14 0v14z" fill="${open ? '#a78a5c' : '#120e1a'}"/>`;
  });
  stage.innerHTML = `<svg class="mapArt" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${art}</svg>`;

  REGIONS.forEach((r, k) => {
    const name = document.createElement('div');
    name.className = 'mapRegion';
    name.textContent = r.name;
    name.style.cssText = `left:${x(k * (REGION_SIZE + 1) + 1)}px;top:${Math.max(58, mid - 104)}px`;
    stage.append(name);
    if (!k) return;
    const j = k * (REGION_SIZE + 1) - 1;
    const gate = document.createElement('div');
    gate.className = 'mapGate' + (total >= r.need ? ' open' : '');
    gate.innerHTML = `${starShape(true)}<b>${r.need}</b>`;
    gate.style.cssText = `left:${x(j)}px;top:${y(j) + 20}px`;
    stage.append(gate);
  });

  BATTLES.forEach((b, i) => {
    const mask = battleStars(save, i), block = battleBlock(save, i);
    const n = document.createElement('button');
    n.type = 'button';
    n.className = 'mapNode' + (mask ? ' won' : block ? ' shut' : ' next') + (i === selected ? ' on' : '');
    n.dataset.battle = String(i);
    n.style.cssText = `left:${x(slotOf(i))}px;top:${y(slotOf(i))}px`;
    const count = [WIN, TIME, KEEP].filter((s) => mask & s).length;
    n.setAttribute('aria-label', `${i + 1}. ${b.name}, ${mask ? `won, ${count} of 3 stars` : block ? `locked: ${block}` : 'ready to fight'}`);
    n.setAttribute('aria-pressed', String(i === selected));
    const face = i % REGION_SIZE === REGION_SIZE - 1 ? CROWN : block ? LOCK : String(i + 1);
    n.innerHTML = `<span class="disc">${face}</span>${block ? '' : `<span class="stars">${starRow(mask)}</span>`}`;
    n.addEventListener('click', () => handlers.onSelect(i));
    stage.append(n);
  });
  scroll.scrollLeft = keepScroll;

  // The strip.
  const b = BATTLES[selected], mask = battleStars(save, selected), block = battleBlock(save, selected);
  $('#mapName').textContent = b.name;
  $('#mapTwist').textContent = block || b.twist;
  $('#mapTwist').classList.toggle('need', !!block);
  $('#mapGoals').innerHTML = [[WIN, 'Win'], [TIME, `Win within ${fmtTime(b.par)}`], [KEEP, 'Keep at half health']]
    .map(([s, text]) => `<li>${starShape(mask & s)}<span>${text}</span></li>`).join('');
  const prize = $('#mapPrize');
  prize.textContent = b.unlock ? `${mask ? 'Unlocked' : 'Unlocks'} ${UNLOCK_NAMES[b.unlock]}` : '';
  const go = $('#fightBtn');
  go.textContent = block ? 'Locked' : mask ? 'Replay' : 'Fight';
  go.classList.toggle('shut', !!block);
  $('#mapStars').textContent = `${total}/${BATTLES.length * 3}`;
}

/** Bring a battle into view where the road scrolls. */
export function showBattle(i) {
  const scroll = $('#mapScroll'), n = $(`.mapNode[data-battle="${i}"]`);
  if (n) scroll.scrollLeft = n.offsetLeft - scroll.clientWidth / 2;
}

export function campaignLine(save) {
  const won = battlesWon(save);
  if (!won) return 'Campaign: twelve battles to the Dark Tower';
  return won === BATTLES.length ? `Campaign won · ${totalStars(save)} of 36 stars` : `Campaign: ${won} of 12 won · ${totalStars(save)} stars`;
}
