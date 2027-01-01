// Shape parts attached to the rig (helmets, shields, weapons, capes) and the look of each unit.
// Silhouettes first: a dark body in the faction tone, a few bright accent shapes on top.
import { bodyFor, solve, strokeLimb } from './rig.js';

export const LOOKS = {
  dwarf: { size: 0.86, build: { legs: 0.68, arms: 0.9, torso: 0.95, trunk: 1.45, head: 1.1, limb: 1.15 }, lean: 0.08,
    head: 'skin', back: ['sack'], torso: [], helm: ['beard', 'dwarfHelm'], hand: 'pickaxe', attack: 'swing' },
  goblinDigger: { size: 0.8, build: { legs: 0.85, trunk: 0.95, head: 1.3, limb: 0.95 }, lean: 0.28,
    head: 'skin', back: ['sack'], torso: [], helm: ['goblinEars', 'eyes'], hand: 'pickaxe', attack: 'swing' },
  footman: { size: 1, build: {}, lean: 0.04,
    head: 'skin', back: [], torso: ['tabard'], helm: ['kettleHelm'], hand: 'sword', off: 'roundShield', attack: 'swing' },
  grunt: { size: 1.08, build: { trunk: 1.3, head: 1.12, limb: 1.15, arms: 1.08 }, lean: 0.14,
    head: 'skin', back: [], torso: ['loincloth', 'pauldron'], helm: ['orcFace', 'eyes'], hand: 'club', attack: 'swing' },
  elf: { size: 1.06, build: { legs: 1.15, torso: 1.05, trunk: 0.85, limb: 0.85 }, lean: 0,
    head: 'skin', back: ['cape', 'quiver'], torso: [], helm: ['hood'], hand: 'bow', attack: 'bow' },
  goblinSpear: { size: 0.84, build: { legs: 0.9, trunk: 0.95, head: 1.3, limb: 0.95 }, lean: 0.22,
    head: 'skin', back: ['spearBundle'], torso: ['loincloth'], helm: ['goblinEars', 'eyes'], hand: 'spear', attack: 'throw' },
  knight: { size: 1.24, build: { trunk: 1.3, limb: 1.2, head: 1.05 }, lean: 0.02,
    head: 'body', back: ['cape'], torso: ['plate'], helm: ['greatHelm'], hand: 'sword', off: 'towerShield', attack: 'swing' },
  wizard: { size: 1.04, build: { trunk: 1.15, limb: 0.9, head: 1.0 }, lean: 0.02,
    head: 'skin', back: ['cape'], torso: ['robe'], helm: ['wizardHat', 'beard'], hand: 'staff', attack: 'cast' },
  shaman: { size: 1.0, build: { trunk: 1.0, head: 1.15, limb: 0.95 }, lean: 0.18,
    head: 'skin', back: ['bones'], torso: ['loincloth', 'robe'], helm: ['skullMask', 'eyes'], hand: 'totem', attack: 'cast' },
  golem: { size: 1.5, build: { trunk: 1.7, limb: 1.55, arms: 1.0, head: 0.85, legs: 0.85 }, lean: 0.06,
    head: 'body', back: [], torso: ['stone'], helm: ['runes'], attack: 'swing' },
  troll: { size: 1.5, build: { trunk: 1.6, limb: 1.4, arms: 1.15, head: 0.9, legs: 0.9 }, lean: 0.22,
    head: 'skin', back: ['bones'], torso: ['loincloth', 'pauldron'], helm: ['goblinEars', 'eyes'], hand: 'club', attack: 'swing' },
  brute: { size: 1.4, build: { trunk: 1.5, limb: 1.35, arms: 1.1, head: 0.95, legs: 0.95 }, lean: 0.16,
    head: 'skin', back: [], torso: ['spikedPlate'], helm: ['hornHelm', 'eyes'], hand: 'bigAxe', attack: 'swing' },
  cleric: { size: 1.02, build: { trunk: 1.1, limb: 0.9 }, lean: 0.02,
    head: 'skin', back: ['cape'], torso: ['vestment'], helm: ['mitre'], hand: 'sunstaff', attack: 'cast' },
  witchDoctor: { size: 1.02, build: { trunk: 0.95, head: 1.2, limb: 0.9 }, lean: 0.2,
    head: 'skin', back: ['spearBundle'], torso: ['loincloth'], helm: ['tribalMask'], hand: 'gourd', attack: 'cast' },
  wolfRider: { size: 0.95, build: { legs: 0.8, trunk: 0.95, head: 1.25, limb: 0.95 }, lean: 0.35, mount: 'wolf',
    head: 'skin', back: [], torso: ['loincloth', 'pauldron'], helm: ['goblinEars', 'eyes'], hand: 'sword', attack: 'swing' },
  bomber: { size: 0.86, build: { legs: 0.9, trunk: 0.95, head: 1.3, limb: 0.95 }, lean: 0.3,
    head: 'skin', back: ['barrel'], torso: ['loincloth'], helm: ['goblinEars', 'eyes'], hand: 'torch', attack: 'swing' },
  boulderTroll: { size: 1.42, build: { trunk: 1.5, limb: 1.4, arms: 1.25, head: 0.85, legs: 0.85 }, lean: 0.3,
    head: 'skin', back: ['rocks'], torso: ['loincloth'], helm: ['orcFace', 'eyes'], hand: 'boulder', attack: 'throw' },
  goblinKing: { size: 1.3, build: { legs: 0.8, trunk: 1.35, head: 1.35, limb: 1.05 }, lean: 0.2, mount: 'boar',
    head: 'skin', back: ['cape'], torso: ['pauldron'], helm: ['goblinEars', 'crown', 'eyes'], hand: 'club', attack: 'swing' },
  warlord: { size: 1.72, build: { trunk: 1.6, limb: 1.4, arms: 1.1, head: 0.95, legs: 0.95 }, lean: 0.12,
    head: 'skin', back: ['cape'], torso: ['plate', 'spikedPlate'], helm: ['hornHelm', 'eyes'], hand: 'bigAxe', off: 'spikedShield', attack: 'swing' },
  highShaman: { size: 1.55, build: { trunk: 1.15, head: 1.15, limb: 1 }, lean: 0.14,
    head: 'skin', back: ['cape', 'bones'], torso: ['robe'], helm: ['antlers', 'skullMask', 'eyes'], hand: 'totem', attack: 'cast' },
  trollKing: { size: 2, build: { trunk: 1.7, limb: 1.5, arms: 1.15, head: 0.95, legs: 0.85 }, lean: 0.18,
    head: 'skin', back: ['cape', 'bones'], torso: ['loincloth', 'pauldron'], helm: ['goblinEars', 'crown', 'eyes'], hand: 'club', attack: 'swing' },
};

// Body dimensions are fixed per look; work them out once.
const BODY = {};
for (const k in LOOKS) BODY[k] = bodyFor(LOOKS[k]);

const TAU = Math.PI * 2;
const IVORY = '#f1ead6';

function poly(ctx, pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// ---- head parts: centre (hx, hy), radius r ----
const HEAD = {
  kettleHelm(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = c.steel;
    ctx.beginPath(); ctx.arc(x, y - 0.6, r * 1.12, Math.PI, 0); ctx.fill();
    ctx.fillStyle = c.steelDark; ctx.fillRect(x - r * 1.6, y - 1.4, r * 3.2, 2.4);
    ctx.fillStyle = c.gold; ctx.fillRect(x - 1, y - r * 1.7, 2, r * 0.9);
  },
  greatHelm(ctx, j, c, t) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = c.steel;
    ctx.beginPath(); ctx.roundRect(x - r * 1.15, y - r * 1.25, r * 2.3, r * 2.5, [r, r, 2, 2]); ctx.fill();
    ctx.fillStyle = '#10151f'; ctx.fillRect(x + r * 0.05, y - r * 0.25, r * 1.1, 1.6);
    ctx.fillStyle = c.gold; ctx.fillRect(x - 0.8, y - r * 1.25, 1.6, r * 2.5);
    // plume
    const sway = Math.sin(t * 3) * 1.5;
    ctx.strokeStyle = c.cloth; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y - r * 1.2); ctx.quadraticCurveTo(x - r * 1.2, y - r * 2.6, x - r * 2.6 + sway, y - r * 1.2); ctx.stroke();
  },
  hood(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    poly(ctx, [x + r * 0.9, y - r * 0.9, x - r * 0.4, y - r * 1.5, x - r * 2.4, y - r * 0.3, x - r * 1.1, y + r * 0.9, x - r * 0.2, y + r * 0.2], c.cloth);
    ctx.fillStyle = c.cloth; ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.15, r * 1.08, Math.PI * 0.95, Math.PI * 1.9); ctx.fill();
  },
  dwarfHelm(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = c.steelDark; ctx.beginPath(); ctx.arc(x, y - 0.8, r * 1.1, Math.PI, 0); ctx.fill();
    circle(ctx, x + r * 0.95, y - r * 0.55, 1.8, c.gold); // miner's lamp
  },
  beard(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    poly(ctx, [x + r * 1.05, y - r * 0.05, x + r * 0.9, y + r * 1.9, x - r * 0.2, y + r * 1.2, x - r * 0.4, y + r * 0.3], '#d9822b');
  },
  goblinEars(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    poly(ctx, [x - r * 0.3, y - r * 0.5, x - r * 2.5, y - r * 1.2, x - r * 0.6, y + r * 0.25], c.skin);
    poly(ctx, [x + r * 0.8, y - r * 0.1, x + r * 1.8, y + r * 0.35, x + r * 0.7, y + r * 0.5], c.skin); // nose
  },
  orcFace(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = c.bodyBack; ctx.fillRect(x - r * 0.2, y - r * 0.55, r * 1.25, 1.6); // brow
    poly(ctx, [x + r * 0.55, y + r * 0.55, x + r * 0.85, y - r * 0.15, x + r * 0.95, y + r * 0.6], '#efe6c8'); // tusk
  },
  hornHelm(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = c.steelDark; ctx.beginPath(); ctx.arc(x, y - 0.4, r * 1.15, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e6dcc0'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.9); ctx.quadraticCurveTo(x - r * 1.9, y - r * 1.6, x - r * 1.2, y - r * 2.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.5, y - r * 0.95); ctx.quadraticCurveTo(x + r * 1.6, y - r * 1.9, x + r * 0.9, y - r * 2.7); ctx.stroke();
  },
  wizardHat(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    poly(ctx, [x - r * 1.5, y - r * 0.6, x + r * 1.4, y - r * 0.7, x + r * 0.2, y - r * 3.1, x - r * 0.6, y - r * 2.3], c.clothDark);
    ctx.fillStyle = c.gold; ctx.fillRect(x - r * 1.35, y - r * 0.85, r * 2.6, 1.8);
  },
  skullMask(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = '#e6dcc0'; ctx.beginPath(); ctx.roundRect(x + r * 0.1, y - r * 0.9, r * 1.1, r * 1.5, 2); ctx.fill();
    ctx.fillStyle = '#10151f'; ctx.fillRect(x + r * 0.35, y - r * 0.4, 1.4, 1.6); ctx.fillRect(x + r * 0.8, y - r * 0.4, 1.4, 1.6);
    poly(ctx, [x - r * 0.5, y - r * 0.8, x - r * 0.1, y - r * 2.2, x + r * 0.3, y - r * 0.9], c.cloth);
  },
  runes(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.fillStyle = c.steelDark; ctx.fillRect(x - r * 0.9, y - r * 1.05, r * 1.8, 2.2);
    circle(ctx, x + r * 0.45, y - r * 0.1, 1.5, c.crystal);
    circle(ctx, x - r * 0.1, y - r * 0.1, 1.2, c.crystal);
  },
  mitre(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    poly(ctx, [x - r * 1.05, y - r * 0.35, x - r * 1.15, y - r * 1.7, x, y - r * 2.7, x + r * 1.1, y - r * 1.7, x + r * 1.0, y - r * 0.35], IVORY);
    ctx.fillStyle = c.gold; ctx.fillRect(x - r * 1.1, y - r * 0.75, r * 2.15, 2); ctx.fillRect(x - 0.9, y - r * 2.3, 1.8, r * 1.7);
  },
  tribalMask(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j;
    for (const [d, col] of [[-1.1, c.cloth], [-0.35, '#e9b949'], [0.45, c.cloth]]) poly(ctx, [x + r * (d - 0.25), y - r * 0.8, x + r * d * 1.5, y - r * 2.7, x + r * (d + 0.35), y - r * 0.8], col); // feathers
    ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.1, r * 0.95, r * 1.45, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#efe6c8'; ctx.fillRect(x + r * 0.1, y + r * 0.7, r * 0.9, 1.8);
    circle(ctx, x + r * 0.1, y - r * 0.2, 1.5, c.crystal); circle(ctx, x + r * 0.8, y - r * 0.2, 1.5, c.crystal);
  },
  crown(ctx, j, c) {
    const { headX: x, headY: y, headR: r } = j, b = y - r * 0.65;
    poly(ctx, [x - r * 1.05, b, x - r * 1.2, b - r * 1.3, x - r * 0.5, b - r * 0.65, x, b - r * 1.6, x + r * 0.5, b - r * 0.65, x + r * 1.2, b - r * 1.3, x + r * 1.05, b], '#ffcf4a');
    circle(ctx, x, b - r * 0.35, 1.3, '#d8433a');
  },
  antlers(ctx, j) {
    const { headX: x, headY: y, headR: r } = j;
    ctx.strokeStyle = '#e6dcc0'; ctx.lineWidth = 1.8;
    for (const d of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x + d * r * 0.4, y - r * 0.8); ctx.lineTo(x + d * r * 1.3, y - r * 2); ctx.lineTo(x + d * r * 1.1, y - r * 3);
      ctx.moveTo(x + d * r * 1.3, y - r * 2); ctx.lineTo(x + d * r * 2.2, y - r * 2.6); ctx.stroke();
    }
  },
  eyes(ctx, j, c) {
    circle(ctx, j.headX + j.headR * 0.5, j.headY - j.headR * 0.15, 1.15, '#ffd23a');
  },
};

// ---- back parts, drawn behind the torso ----
const BACK = {
  cape(ctx, j, c, t, walking) {
    const flow = walking ? 4 + Math.sin(t * 9) * 2 : 1 + Math.sin(t * 2) * 0.8;
    poly(ctx, [j.neckX + 1, j.neckY, j.neckX - 3, j.neckY, j.hipX - 6 - flow, j.hipY + 9, j.hipX + 1, j.hipY + 6], c.clothDark);
  },
  quiver(ctx, j, c) {
    ctx.save();
    ctx.translate(j.neckX - 3.5, j.neckY + 3);
    ctx.rotate(-0.5);
    ctx.fillStyle = c.wood; ctx.fillRect(-2.2, 0, 4.4, 11);
    ctx.fillStyle = c.gold; ctx.fillRect(-2.2, -3, 1.2, 3); ctx.fillRect(0.8, -4, 1.2, 4);
    ctx.restore();
  },
  sack(ctx, j, c) {
    circle(ctx, j.neckX - 5, j.neckY + 6, 5.5, '#8a6a3f');
  },
  bones(ctx, j, c) {
    ctx.strokeStyle = '#e6dcc0'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(j.neckX - 7, j.neckY + 1); ctx.lineTo(j.neckX - 2, j.neckY + 9); ctx.stroke();
    circle(ctx, j.neckX - 7, j.neckY + 1, 2, '#e6dcc0');
  },
  barrel(ctx, j, c, t) {
    ctx.save();
    ctx.translate(j.neckX - 8, j.neckY + 3);
    ctx.rotate(0.25);
    ctx.scale(1.4, 1.4);
    ctx.fillStyle = '#8a4f2a'; ctx.beginPath(); ctx.roundRect(-5.5, -8, 11, 16, 3.5); ctx.fill();
    ctx.fillStyle = c.steel; ctx.fillRect(-5.8, -4.5, 11.6, 1.8); ctx.fillRect(-5.8, 3, 11.6, 1.8);
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(-3, -12, -1, -14); ctx.stroke();
    circle(ctx, -1, -14, 2 + Math.sin(t * 23) * 0.8, '#ffb02e'); circle(ctx, -1, -14, 1, '#fff6c8');
    ctx.restore();
  },
  rocks(ctx, j) {
    circle(ctx, j.neckX - 7, j.neckY + 8, 5, '#77736c'); circle(ctx, j.neckX - 4, j.neckY + 2, 4, '#8f8a82');
  },
  spearBundle(ctx, j, c) {
    ctx.strokeStyle = c.wood; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(j.neckX - 8 + i, j.neckY - 7 - i); ctx.lineTo(j.hipX + 2 + i, j.hipY + 3); ctx.stroke();
    }
  },
};

// ---- torso overlays ----
function torsoPath(ctx, j, w) {
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(j.hipX, j.hipY);
  ctx.lineTo(j.neckX, j.neckY + 1);
  ctx.stroke();
}
const TORSO = {
  tabard(ctx, j, c, b) { ctx.strokeStyle = c.cloth; torsoPath(ctx, j, b.trunk * 0.62); },
  plate(ctx, j, c, b) {
    ctx.strokeStyle = c.steel; torsoPath(ctx, j, b.trunk * 0.78);
    circle(ctx, j.neckX - 1, j.neckY + 2.5, b.trunk * 0.45, c.steelDark); // pauldron
  },
  robe(ctx, j, c, b) {
    ctx.strokeStyle = c.cloth; torsoPath(ctx, j, b.trunk * 0.7);
    poly(ctx, [j.hipX - 5, j.hipY - 3, j.hipX + 5, j.hipY - 3, j.hipX + 7, j.hipY + 11, j.hipX - 7, j.hipY + 11], c.cloth);
  },
  vestment(ctx, j, c, b) {
    ctx.strokeStyle = IVORY; torsoPath(ctx, j, b.trunk * 0.8);
    poly(ctx, [j.hipX - 5, j.hipY - 3, j.hipX + 5, j.hipY - 3, j.hipX + 7, j.hipY + 12, j.hipX - 7, j.hipY + 12], IVORY);
    ctx.strokeStyle = c.cloth; torsoPath(ctx, j, 2.6);
    ctx.fillStyle = c.gold; ctx.fillRect(j.hipX - 6.6, j.hipY + 9.5, 13.2, 1.8);
  },
  stone(ctx, j, c, b) {
    ctx.strokeStyle = c.steelDark; torsoPath(ctx, j, b.trunk * 0.9);
    circle(ctx, j.neckX - 1, j.neckY + 2, b.trunk * 0.5, c.steel);
    circle(ctx, j.hipX + 1, j.hipY - 3, 2, c.crystal);
  },
  pauldron(ctx, j, c, b) { circle(ctx, j.neckX - 0.5, j.neckY + 2, b.trunk * 0.48, c.cloth); },
  loincloth(ctx, j, c, b) { poly(ctx, [j.hipX - 4, j.hipY - 2, j.hipX + 4, j.hipY - 2, j.hipX + 3, j.hipY + 6, j.hipX - 3, j.hipY + 5], c.clothDark); },
  spikedPlate(ctx, j, c, b) {
    ctx.strokeStyle = c.cloth; torsoPath(ctx, j, b.trunk * 0.72);
    const sx = j.neckX - 1, sy = j.neckY + 2;
    circle(ctx, sx, sy, b.trunk * 0.5, c.steelDark);
    poly(ctx, [sx - 3, sy - 3, sx - 1, sy - 9, sx + 1, sy - 3], '#e6dcc0');
    poly(ctx, [sx - 6, sy, sx - 10, sy - 5, sx - 3, sy - 3], '#e6dcc0');
  },
};

// ---- things held in the weapon hand: local frame has +y running along the forearm ----
const HAND = {
  sword(ctx, c) {
    ctx.rotate(1.3);
    ctx.fillStyle = c.steel; ctx.fillRect(-1.3, -15, 2.6, 15);
    ctx.fillStyle = c.gold; ctx.fillRect(-3.2, -1, 6.4, 2); ctx.fillRect(-1, 0, 2, 3);
  },
  club(ctx, c) {
    ctx.rotate(1.3);
    poly(ctx, [-1.4, 2, 1.4, 2, 3.6, -15, -3.6, -15], c.wood);
    circle(ctx, 0, -15, 3.6, c.wood);
    ctx.fillStyle = '#d8ccb0'; ctx.fillRect(2.2, -13, 2.4, 1.4); ctx.fillRect(-4.6, -10, 2.4, 1.4);
  },
  bigAxe(ctx, c) {
    ctx.rotate(1.3);
    ctx.fillStyle = c.wood; ctx.fillRect(-1.4, -22, 2.8, 26);
    poly(ctx, [1, -22, 9, -26, 11, -16, 1, -15], c.steel);
    poly(ctx, [-1, -21, -5, -23, -5, -16, -1, -17], c.steelDark);
  },
  pickaxe(ctx, c) {
    ctx.rotate(1.3);
    ctx.fillStyle = c.wood; ctx.fillRect(-1, -13, 2, 15);
    ctx.strokeStyle = c.steel; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-7, -9); ctx.quadraticCurveTo(0, -16, 7, -9); ctx.stroke();
  },
  staff(ctx, c, j) {
    ctx.rotate(1.5);
    ctx.fillStyle = c.wood; ctx.fillRect(-1, -22, 2, 28);
    const glow = 0.6 + (j.pose.charge || 0) * 0.4;
    ctx.globalAlpha = 0.35 * glow; circle(ctx, 0, -25, 6, c.crystal); ctx.globalAlpha = 1;
    circle(ctx, 0, -25, 3.2, c.crystal);
  },
  totem(ctx, c, j) {
    ctx.rotate(1.5);
    ctx.fillStyle = c.wood; ctx.fillRect(-1, -19, 2, 25);
    circle(ctx, 0, -21, 3.4, '#e6dcc0');
    const glow = 0.6 + (j.pose.charge || 0) * 0.4;
    ctx.globalAlpha = 0.35 * glow; circle(ctx, 0, -24, 6, c.crystal); ctx.globalAlpha = 1;
    circle(ctx, 0, -24, 2.6, c.crystal);
  },
  sunstaff(ctx, c, j) {
    ctx.rotate(1.5);
    ctx.fillStyle = c.gold; ctx.fillRect(-1, -20, 2, 26);
    ctx.globalAlpha = 0.25 + (j.pose.charge || 0) * 0.5; circle(ctx, 0, -24, 8, '#fff2b0'); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -24, 4.4, 0, TAU); ctx.stroke();
    circle(ctx, 0, -24, 1.8, '#fff6d8');
  },
  gourd(ctx, c, j) {
    ctx.rotate(1.5);
    ctx.fillStyle = c.wood; ctx.fillRect(-1, -16, 2, 20);
    ctx.globalAlpha = 0.2 + (j.pose.charge || 0) * 0.5; circle(ctx, 0, -19, 8, c.glow); ctx.globalAlpha = 1;
    circle(ctx, 0, -19, 4.4, '#c98a3a'); circle(ctx, 0, -24, 2.4, '#c98a3a');
  },
  torch(ctx, c) {
    ctx.rotate(1.5);
    ctx.fillStyle = c.wood; ctx.fillRect(-1, -11, 2, 14);
    circle(ctx, 0, -13, 3.4, '#ff8a2a'); circle(ctx, 0, -14, 1.7, '#ffe08a');
  },
  boulder(ctx, c, j) {
    if (j.pose.thrown) return;
    circle(ctx, 0, 6, 7.5, '#77736c'); circle(ctx, -1.5, 4, 4.5, '#98938a');
  },
  spear(ctx, c, j) {
    if (j.pose.thrown) return;
    ctx.rotate(1.5);
    ctx.fillStyle = c.wood; ctx.fillRect(-0.9, -18, 1.8, 26);
    poly(ctx, [-2, -18, 0, -24, 2, -18], c.steel);
  },
  bow(ctx, c, j) {
    // Bow stands across the arm; the string runs to the back hand.
    // Belly at the hand (+y is forward along the arm), tips curving back toward the archer.
    const a = Math.PI / 2 - 1.1;
    ctx.strokeStyle = c.wood; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -12, 12, a, Math.PI - a); ctx.stroke();
    const tx = Math.cos(a) * 12, ty = -12 + Math.sin(a) * 12;
    const pull = (j.pose.draw || 0) * 9;
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(0, ty - pull); ctx.lineTo(-tx, ty); ctx.stroke();
    if (j.pose.draw > 0.2) { ctx.fillStyle = c.gold; ctx.fillRect(-0.5, ty - pull, 1, pull + 9); }
  },
};

// ---- off hand ----
const OFF = {
  roundShield(ctx, x, y, c) {
    circle(ctx, x + 2, y - 1, 6.4, c.steelDark);
    circle(ctx, x + 2, y - 1, 5, c.cloth);
    circle(ctx, x + 2, y - 1, 1.8, c.gold);
  },
  towerShield(ctx, x, y, c) {
    ctx.fillStyle = c.steel;
    ctx.beginPath(); ctx.roundRect(x - 3, y - 15, 13, 26, [2, 2, 6, 6]); ctx.fill();
    ctx.fillStyle = c.gold; ctx.fillRect(x + 2.6, y - 13, 1.8, 22); ctx.fillRect(x - 1, y - 6, 9.6, 1.8);
  },
};

OFF.spikedShield = (ctx, x, y, c) => {
  circle(ctx, x + 2, y - 1, 9, c.steelDark); circle(ctx, x + 2, y - 1, 7, c.cloth);
  poly(ctx, [x - 1, y + 2, x + 9, y - 1, x - 1, y - 4], '#e6dcc0');
};

// ---- mounts: a beast drawn under its rider, feet at the origin, facing right. phase swings the legs. ----
const LIFT = { wolf: 7, boar: 8 }; // how far the rider sits up
function drawMount(ctx, kind, phase, running, c) {
  const boar = kind === 'boar', fur = boar ? '#7b5138' : '#8d8a93', dark = boar ? '#54362a' : '#5f5c68';
  const w = boar ? 5.2 : 3.6, body = boar ? 15 : 10.5, hip = boar ? -12 : -14;
  const s = running ? Math.sin(phase) : 0.15, k = running ? 7 : 2;
  const leg = (x, d, col, edge) => {
    ctx.strokeStyle = col; ctx.lineWidth = w + edge;
    ctx.beginPath(); ctx.moveTo(x, hip); ctx.lineTo(x + d * 0.3 - 1.500, hip / 2); ctx.lineTo(x + d, -1); ctx.stroke();
  };
  const trunk = (col, edge) => { ctx.strokeStyle = col; ctx.lineWidth = body + edge; ctx.beginPath(); ctx.moveTo(-11, hip - 2); ctx.lineTo(9, hip - 3); ctx.stroke(); };
  for (const [col, far, edge] of [[c.edge, c.edge, 2.2], [fur, dark, 0]]) {
    leg(-10, -s * k, far, edge); leg(9, s * k, far, edge);
    if (edge) { leg(-13, s * k, col, edge); leg(12, -s * k, col, edge); }
    trunk(col, edge);
    circle(ctx, 19, hip - 7, (boar ? 7.5 : 5.8) + edge / 2, col);
    if (!edge) { leg(-13, s * k, col, edge); leg(12, -s * k, col, edge); }
  }
  ctx.strokeStyle = fur; ctx.lineWidth = boar ? 2 : 4; // tail
  ctx.beginPath(); ctx.moveTo(-16, hip - 4); ctx.quadraticCurveTo(-23, hip - 6, boar ? -21 : -27, hip + (boar ? -10 : 3)); ctx.stroke();
  poly(ctx, [21, hip - 11, boar ? 30 : 31, hip - 6, 29, hip - 2.500, 20, hip - 1], fur); // snout
  poly(ctx, [14, hip - 11, 15, hip - 18, 19, hip - 12], dark); // ear
  if (boar) poly(ctx, [25, hip - 2, 29, hip - 9, 28, hip - 1], '#efe6c8'); // tusk
  else poly(ctx, [24, hip - 2.500, 26, hip + 0.5, 27, hip - 2.500], '#efe6c8');
  circle(ctx, 21, hip - 8.500, 1.2, '#ffd23a');
}

/** Draw a whole figure. x, y = feet on screen; scale = screen px per world unit. */
export function drawFigure(ctx, x, y, scale, facing, pose, lookId, c, t, extra) {
  const look = LOOKS[lookId];
  const b = BODY[lookId];
  if (look.mount) pose = { ...pose, legF: [0.95, -1.2], legB: [0.75, -1.2], bob: 0 }; // in the saddle
  const j = solve(pose, b);
  const walking = extra && extra.walking;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * look.size * facing, scale * look.size);
  if (pose.rot) {
    // Fall backwards about the heels.
    ctx.translate(-3, 0);
    ctx.rotate(pose.rot);
    ctx.translate(3, 0);
  }
  if (pose.alpha !== undefined && pose.alpha < 1) ctx.globalAlpha *= pose.alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (look.mount) {
    drawMount(ctx, look.mount, extra ? extra.phase : 0, walking, c);
    ctx.translate(-2, -LIFT[look.mount] - (walking ? Math.abs(Math.sin(extra.phase)) * 1.5 : 0));
  }

  // A thin light edge under the body, so figures stand out from the ground and from each other.
  const edge = 2.2 / look.size;
  strokeLimb(ctx, j.legB, b.limb + edge, c.edge);
  strokeLimb(ctx, j.armB, b.limb * 0.92 + edge, c.edge);
  strokeLimb(ctx, j.legF, b.limb + edge, c.edge);
  strokeLimb(ctx, j.armF, b.limb * 0.92 + edge, c.edge);
  torsoPath(ctx, j, b.trunk + edge);
  circle(ctx, j.headX, j.headY, j.headR + edge / 2, c.edge);

  strokeLimb(ctx, j.legB, b.limb, c.bodyBack);
  strokeLimb(ctx, j.armB, b.limb * 0.92, c.bodyBack);
  for (const p of look.back) BACK[p](ctx, j, c, t, walking);
  ctx.strokeStyle = c.body;
  torsoPath(ctx, j, b.trunk);
  strokeLimb(ctx, j.legF, b.limb, c.body);
  for (const p of look.torso) TORSO[p](ctx, j, c, b);
  circle(ctx, j.headX, j.headY, j.headR, look.head === 'skin' ? c.skin : c.body);
  for (const p of look.helm) HEAD[p](ctx, j, c, t);
  if (look.off) OFF[look.off](ctx, j.armB.ex, j.armB.ey, c);
  if (extra && extra.carry) circle(ctx, j.armB.ex + 1, j.armB.ey, 3.4, '#ffd34d');
  strokeLimb(ctx, j.armF, b.limb * 0.92, c.body);
  if (look.hand) {
    ctx.save();
    ctx.translate(j.armF.ex, j.armF.ey);
    ctx.rotate(-j.armF.a2);
    HAND[look.hand](ctx, c, j);
    ctx.restore();
  }
  ctx.restore();
}
