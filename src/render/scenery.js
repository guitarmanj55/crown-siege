// The backdrop of a battle (sky, far layers, ground) and the weather in front of it, drawn from a theme (themes.js).
import { sx } from './camera.js';

const TAU = Math.PI * 2;
/** A steady pseudo-random number in 0..1 for a whole number. */
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// Outline heights over the layer's base, by world position.
const SHAPES = {
  hills: (x, seed, amp) => Math.sin(x * 0.0021 + seed) * amp + Math.sin(x * 0.0057 + seed * 2.3) * amp * 0.45 + Math.sin(x * 0.013 + seed * 5.1) * amp * 0.18,
  // Flat-topped rock with steep sides.
  mesas: (x, seed, amp) => {
    const v = Math.sin(x * 0.0058 + seed) + Math.sin(x * 0.0131 + seed * 2.7) * 0.5;
    return Math.max(-0.8, Math.min(0.85, v * 2.6)) * amp + Math.sin(x * 0.05 + seed) * amp * 0.035;
  },
  // Sharp summits: straight slopes between uneven points.
  peaks: (x, seed, amp) => {
    const w = 120, i = Math.floor(x / w), k = x / w - i;
    const h = (n) => (n % 2 ? 0.25 + hash(n + seed * 10) * 0.75 : -0.7 + hash(n + seed * 10) * 0.5);
    return (h(i) + (h(i + 1) - h(i)) * k) * amp;
  },
};

const skyCache = { theme: null, groundY: 0, sky: null, ground: null, h: 0 };

function gradients(ctx, cam, th) {
  if (skyCache.theme === th && skyCache.groundY === cam.groundY && skyCache.h === cam.h) return skyCache;
  const sky = ctx.createLinearGradient(0, 0, 0, cam.groundY);
  for (const [at, c] of th.sky) sky.addColorStop(at, c);
  const ground = ctx.createLinearGradient(0, cam.groundY - 12 * cam.scale, 0, cam.h);
  ground.addColorStop(0, th.ground[0]); ground.addColorStop(0.18, th.ground[1]); ground.addColorStop(1, th.ground[2]);
  return Object.assign(skyCache, { theme: th, groundY: cam.groundY, h: cam.h, sky, ground });
}

let cloud = null;
/** One soft-edged cloud, painted once. */
function cloudPicture(color) {
  if (cloud && cloud.color === color) return cloud.c;
  const c = document.createElement('canvas');
  c.width = 260; c.height = 50;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.globalAlpha = 0.6;
  g.beginPath(); g.ellipse(130, 30, 130, 17, 0, 0, TAU); g.ellipse(180, 19, 70, 17, 0, 0, TAU); g.ellipse(85, 23, 55, 14, 0, 0, TAU); g.fill();
  cloud = { color, c };
  return c;
}

function drawSky(ctx, cam, t, th) {
  const { w } = cam;
  ctx.fillStyle = gradients(ctx, cam, th).sky;
  ctx.fillRect(0, 0, w, cam.groundY + 2);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < th.stars; i++) {
    const x = hash(i) * w - (cam.x * 0.02) % w;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillRect((x + w) % w, hash(i + 50) * cam.groundY * 0.4, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  if (th.sun) {
    const s = th.sun, x = w * s.x - cam.x * cam.scale * 0.04, y = cam.groundY - s.y * cam.scale, r = s.r * cam.scale;
    const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 4);
    g.addColorStop(0, `rgba(${s.glow},0.8)`);
    g.addColorStop(0.3, `rgba(${s.glow},0.28)`);
    g.addColorStop(1, `rgba(${s.glow},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    ctx.fillStyle = s.core;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  if (th.clouds) {
    const span = w + 400, pic = cloudPicture(th.clouds);
    for (let i = 0; i < 7; i++) {
      const x = (((hash(i) * span + t * (3 + i) - cam.x * 0.05) % span) + span) % span - 200, y = (0.04 + hash(i + 9) * 0.3) * cam.groundY;
      ctx.drawImage(pic, x - 130, y - 30);
    }
  }
}

// What stands on a layer. (x, y) is its foot, h its height on screen, k a steady random number.
const DECO = {
  pines(ctx, x, y, h) {
    ctx.beginPath();
    ctx.moveTo(x - h * 0.27, y + 3); ctx.lineTo(x - h * 0.13, y - h * 0.38); ctx.lineTo(x - h * 0.19, y - h * 0.38); ctx.lineTo(x, y - h);
    ctx.lineTo(x + h * 0.19, y - h * 0.38); ctx.lineTo(x + h * 0.13, y - h * 0.38); ctx.lineTo(x + h * 0.27, y + 3);
    ctx.fill();
  },
  rocks(ctx, x, y, h, k) {
    ctx.beginPath(); ctx.moveTo(x - h, y + 3); ctx.lineTo(x - h * 0.6, y - h * 0.7); ctx.lineTo(x + h * (k - 0.3), y - h); ctx.lineTo(x + h, y + 3); ctx.fill();
  },
  dead(ctx, x, y, h, k) {
    if (k < 0.45) return; // sparse
    const d = k > 0.72 ? 1 : -1;
    ctx.lineCap = 'round';
    ctx.lineWidth = h * 0.07;
    ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.quadraticCurveTo(x + d * h * 0.1, y - h * 0.5, x - d * h * 0.06, y - h); ctx.stroke();
    ctx.lineWidth = h * 0.04;
    ctx.beginPath();
    ctx.moveTo(x + d * h * 0.04, y - h * 0.5); ctx.lineTo(x + d * h * 0.32, y - h * 0.78);
    ctx.moveTo(x + d * h * 0.18, y - h * 0.64); ctx.lineTo(x + d * h * 0.36, y - h * 0.62);
    ctx.moveTo(x, y - h * 0.7); ctx.lineTo(x - d * h * 0.26, y - h * 0.92);
    ctx.stroke();
  },
};

/** Draw a layer from its own position x0 for `span` world units, with its foot at y = foot. */
function paintLayer(ctx, L, s, x0, span, foot) {
  const shape = SHAPES[L.shape];
  const top = (lx) => foot - (L.base + shape(lx, L.seed, L.amp)) * s;
  const to = x0 + span + 10;
  ctx.fillStyle = L.color;
  ctx.strokeStyle = L.color;
  ctx.beginPath();
  ctx.moveTo(0, foot + 2);
  for (let lx = x0; lx <= to; lx += 10) ctx.lineTo((lx - x0) * s, top(lx));
  ctx.lineTo((to - x0) * s, foot + 2);
  ctx.closePath();
  ctx.fill();
  if (L.snow) {
    ctx.fillStyle = L.snow;
    for (let i = Math.floor(x0 / 120) - 1; i * 120 < to + 120; i++) {
      if (i % 2 === 0) continue;
      const px = (i * 120 - x0) * s, py = top(i * 120), d = 26;
      const a = top(i * 120 - d), b = top(i * 120 + d);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + d * s, b); ctx.lineTo(px + 9 * s, b - 5 * s); ctx.lineTo(px, (a + b) / 2 + 5 * s); ctx.lineTo(px - 9 * s, a - 5 * s); ctx.lineTo(px - d * s, a); ctx.fill();
    }
  }
  if (!L.deco) return;
  const gap = L.deco === 'pines' ? 10 + L.size * 0.32 : L.deco === 'rocks' ? 46 : 52;
  ctx.fillStyle = L.color;
  for (let i = Math.floor(x0 / gap) - 2; i * gap < to + 2 * gap; i++) {
    const k = hash(i + L.seed * 100), lx = i * gap + k * gap * 0.6;
    DECO[L.deco](ctx, (lx - x0) * s, top(lx), L.size * (0.65 + 0.5 * hash(i * 3 + 7)) * s, k);
  }
}

// Each layer is painted once, for the whole width the camera can reach, then only slid along: much cheaper per frame.
const MARGIN = 60; // world units past the camera's ends (see clampCamera), and room for the shake
const layerCache = { key: '', theme: null, list: [] };

function layerImages(cam, th, dpr, worldW) {
  const key = [cam.scale, cam.w, cam.groundY, dpr, worldW].join();
  if (layerCache.theme === th && layerCache.key === key) return layerCache.list;
  const s = cam.scale;
  const list = th.layers.map((L) => {
    const x0 = -MARGIN, span = Math.max(0, worldW - cam.viewW) * L.f + cam.viewW + 2 * MARGIN;
    const w = span * s, h = Math.min(cam.groundY, (L.base + L.amp * 1.7 + (L.deco ? L.size * 1.2 : 0)) * s) + 2;
    const q = Math.min(dpr, 4096 / w); // stay well inside iOS canvas limits
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * q);
    c.height = Math.ceil(h * q);
    const g = c.getContext('2d');
    g.setTransform(q, 0, 0, q, 0, 0);
    paintLayer(g, L, s, x0, span, h - 2);
    return { c, q, x0, h, f: L.f };
  });
  Object.assign(layerCache, { key, theme: th, list });
  return list;
}

function drawLayers(ctx, cam, th, worldW) {
  const s = cam.scale;
  for (const { c, q, x0, h, f } of layerImages(cam, th, ctx.getTransform().a || 1, worldW)) {
    const from = Math.max(0, (cam.x * f - x0) * s); // where the screen's left edge falls in the picture
    const w = Math.min(cam.w, c.width / q - from);
    ctx.drawImage(c, from * q, 0, w * q, c.height, 0, cam.groundY + 2 - h, w, c.height / q);
  }
}

function drawGround(ctx, cam, t, th) {
  const s = cam.scale, top = cam.groundY - 12 * s;
  ctx.fillStyle = gradients(ctx, cam, th).ground;
  ctx.fillRect(0, top, cam.w, cam.h - top);
  ctx.fillStyle = th.path;
  ctx.fillRect(0, cam.groundY - 7 * s, cam.w, 14 * s);
  const first = Math.floor(cam.x / 37) - 1, last = (cam.x + cam.viewW) / 37 + 1;
  if (th.pools) {
    for (let i = Math.floor(first / 6) * 6; i < last; i += 6) {
      const x = sx(cam, i * 37 + hash(i) * 90), y = cam.groundY + (34 + hash(i + 1) * 30) * s, r = (30 + hash(i + 2) * 34) * s;
      ctx.fillStyle = th.pools;
      ctx.globalAlpha = 0.3 + 0.06 * Math.sin(t * 1.3 + i);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.16, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // pebbles and tufts that scroll with the world
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = first; i < last; i++) {
    const k = hash(i);
    ctx.fillRect(sx(cam, (i + k * 0.5) * 37), cam.groundY + (12 + k * 40) * s, (2 + k * 4) * s, 1.5 * s);
  }
  ctx.strokeStyle = th.tuft;
  ctx.lineWidth = 1.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = first; i < last; i++) {
    const k = hash(i + 900);
    if (k < 0.35) continue;
    const x = sx(cam, (i + k) * 37), y = cam.groundY + (k > 0.7 ? -9 : 16 + k * 40) * s, h = (4 + k * 4) * s;
    ctx.moveTo(x, y); ctx.lineTo(x - h * 0.5, y - h * 0.8);
    ctx.moveTo(x, y); ctx.lineTo(x + h * 0.1, y - h);
    ctx.moveTo(x, y); ctx.lineTo(x + h * 0.6, y - h * 0.7);
  }
  ctx.stroke();
}

export function drawBackdrop(ctx, cam, t, th, worldW) {
  if (!(cam.scale > 0)) return; // a zero-sized frame while the window is resizing
  drawSky(ctx, cam, t, th);
  drawLayers(ctx, cam, th, worldW);
  drawGround(ctx, cam, t, th);
}

// ---- weather, in front of the fight; thin enough not to hide it ----
const wrap = (v, n) => ((v % n) + n) % n;
const WEATHER = {
  mist(ctx, cam, t) {
    const s = cam.scale, span = cam.w + 700;
    for (let i = 0; i < 4; i++) {
      const x = wrap(hash(i) * span + t * (7 + i * 3) - cam.x * s * (0.6 + i * 0.12), span) - 350;
      const y = cam.groundY - (46 - i * 22) * s;
      const g = ctx.createRadialGradient(x, 0, 0, x, 0, 330);
      g.addColorStop(0, 'rgba(225,240,225,0.17)'); g.addColorStop(1, 'rgba(225,240,225,0)');
      ctx.save(); ctx.translate(0, y); ctx.scale(1, 0.09); ctx.fillStyle = g; ctx.fillRect(x - 330, -330, 660, 660); ctx.restore();
    }
  },
  rain(ctx, cam, t) {
    // Plain rectangles on a slanted grid: one long path across the screen costs far more.
    ctx.save();
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.fillStyle = 'rgba(205,215,235,0.24)';
    const span = cam.w + cam.h * 0.18 + 20;
    for (let i = 0; i < 70; i++) {
      const v = 620 + hash(i + 40) * 260;
      ctx.fillRect(wrap(hash(i) * span - cam.x * cam.scale, span), wrap(hash(i + 20) * cam.h + t * v, cam.h + 40) - 20, 1, 15);
    }
    ctx.restore();
  },
  fireflies(ctx, cam, t) {
    ctx.fillStyle = '#d4ff8a';
    for (let i = 0; i < 22; i++) {
      const x = wrap(hash(i) * cam.w * 1.4 - cam.x * cam.scale * 0.9 + Math.sin(t * 0.5 + i) * 26, cam.w * 1.4), y = cam.groundY - (14 + hash(i + 30) * 130) * cam.scale + Math.sin(t * 0.8 + i * 2) * 9;
      const a = Math.max(0, Math.sin(t * 1.6 + i * 1.9));
      ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
      ctx.globalAlpha = a * 0.9; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  snow(ctx, cam, t) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 60; i++) {
      const r = 0.8 + hash(i + 60) * 1.5;
      const y = wrap(hash(i + 20) * cam.h + t * (22 + r * 16), cam.h + 10) - 5, x = wrap(hash(i) * cam.w + Math.sin(t * 0.7 + i) * 14 - t * 9 - cam.x * cam.scale * (0.5 + r * 0.2), cam.w + 10);
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
  },
};

/** calm: the person prefers reduced motion, so the weather holds still. */
export function drawWeather(ctx, cam, t, th, calm) {
  if (th.weather) WEATHER[th.weather](ctx, cam, calm ? 3 : t);
}
