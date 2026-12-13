// render.js — paints Lantern Tide onto a 1280x720 canvas.
// The scene is a dusk cross-section: gradient sky, moon and far islands
// above the surface; pier, angler and lanterns at the waterline; and the
// lit lagoon below it, so the player always sees the fish, the line and
// what is about to bite. HUD, ledger, shop and catch card are drawn here
// too — the whole interface is canvas, no DOM, no external assets.

import { VIEW, RARITY, PALETTE, SHOP } from './config.js';
import { PHASE, tensionZone, unsoldValue, instructionFor } from './world.js';
import { clamp } from './rng.js';

const W = VIEW.width;
const H = VIEW.height;
const WY = VIEW.waterY;

// Clickable regions, shared with main.js so hit-testing matches pixels.
export const BUTTONS = [
  { id: 'ledger', label: 'Ledger [L]', x: 872, y: 12, w: 118, h: 34 },
  { id: 'help', label: 'Help [H]', x: 998, y: 12, w: 104, h: 34 },
  { id: 'mute', label: 'Sound [M]', x: 1110, y: 12, w: 112, h: 34 },
];

export function ledgerLayout() {
  const panel = { x: 168, y: 66, w: 944, h: 588 };
  const sell = { id: 'sell', x: panel.x + 36, y: panel.y + panel.h - 74, w: 240, h: 48 };
  const cards = SHOP.map((track, i) => ({
    id: 'buy:' + track.id,
    trackId: track.id,
    x: panel.x + 512,
    y: panel.y + 118 + i * 142,
    w: 396, h: 128,
  }));
  const close = { id: 'close', x: panel.x + panel.w - 52, y: panel.y + 14, w: 38, h: 38 };
  return { panel, sell, cards, close };
}

export function dayEndLayout() {
  const panel = { x: 340, y: 128, w: 600, h: 464 };
  const next = { id: 'nextday', x: panel.x + 170, y: panel.y + panel.h - 84, w: 260, h: 54 };
  return { panel, next };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill, stroke) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,6,28,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

const SERIF = "Georgia, 'Times New Roman', serif";

// ---- the fish painter -------------------------------------------------------
// One parametric fish: body from length/depth, tail by kind, pattern by
// name. The same painter draws swimmers, the hooked fish, the catch card
// and the little ledger icons, so a species always looks like itself.

export function drawFish(ctx, species, x, y, scale, dir, phase, opts = {}) {
  const L = species.length * scale;
  const D = L * species.depth;
  const wag = Math.sin(phase) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(opts.tilt || 0);

  // tail
  ctx.save();
  ctx.translate(-L * 0.46, 0);
  ctx.rotate(wag);
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  if (species.tail === 'fork') {
    ctx.moveTo(0, 0); ctx.lineTo(-L * 0.3, -D * 0.72); ctx.lineTo(-L * 0.2, 0);
    ctx.lineTo(-L * 0.3, D * 0.72); ctx.closePath();
  } else if (species.tail === 'sickle') {
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(-L * 0.34, -D * 0.9, -L * 0.4, -D * 1.05);
    ctx.quadraticCurveTo(-L * 0.18, -D * 0.2, -L * 0.16, 0);
    ctx.quadraticCurveTo(-L * 0.18, D * 0.2, -L * 0.4, D * 1.05);
    ctx.quadraticCurveTo(-L * 0.34, D * 0.9, 0, 0); ctx.closePath();
  } else if (species.tail === 'veil') {
    ctx.moveTo(0, -D * 0.2);
    ctx.quadraticCurveTo(-L * 0.42, -D * 0.95, -L * 0.46, -D * 0.4);
    ctx.quadraticCurveTo(-L * 0.3, 0, -L * 0.46, D * 0.55);
    ctx.quadraticCurveTo(-L * 0.4, D * 1.0, 0, D * 0.2);
    ctx.closePath();
  } else if (species.tail === 'shark') {
    ctx.moveTo(0, 0); ctx.lineTo(-L * 0.3, -D * 0.95); ctx.lineTo(-L * 0.14, -D * 0.1);
    ctx.lineTo(-L * 0.24, D * 0.55); ctx.closePath();
  } else {
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-L * 0.32, -D * 0.75, -L * 0.3, 0);
    ctx.quadraticCurveTo(-L * 0.32, D * 0.75, 0, 0);
    ctx.closePath();
  }
  ctx.globalAlpha = 0.92;
  ctx.fill();
  ctx.restore();

  // the storm marlin's bill and sail fin
  if (species.id === 'storm-marlin') {
    ctx.fillStyle = species.fin;
    ctx.beginPath();
    ctx.moveTo(L * 0.08, -D * 0.4);
    ctx.quadraticCurveTo(-L * 0.05, -D * 1.5, -L * 0.34, -D * 0.42);
    ctx.quadraticCurveTo(-L * 0.1, -D * 0.3, L * 0.08, -D * 0.4);
    ctx.fill();
    ctx.strokeStyle = '#1d3257';
    ctx.lineWidth = Math.max(2.4, L * 0.03);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(L * 0.46, -D * 0.06);
    ctx.lineTo(L * 0.86, -D * 0.16);
    ctx.stroke();
  }

  // body
  const grad = ctx.createLinearGradient(0, -D / 2, 0, D / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.62, species.body);
  grad.addColorStop(1, species.belly);
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.28, -D * 0.58, -L * 0.12, -D * 0.5);
  ctx.quadraticCurveTo(-L * 0.44, -D * 0.34, -L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.44, D * 0.34, -L * 0.12, D * 0.5);
  ctx.quadraticCurveTo(L * 0.28, D * 0.58, L * 0.5, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  paintPattern(ctx, species, L, D);
  // sheen along the back
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.ellipse(L * 0.05, -D * 0.3, L * 0.34, D * 0.16, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // dorsal + pectoral fins
  ctx.fillStyle = species.fin;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(-L * 0.16, -D * 0.44);
  ctx.quadraticCurveTo(L * 0.02, -D * 0.95, L * 0.2, -D * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -D * 0.34, -L * 0.16, -D * 0.44);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.16, D * 0.18);
  ctx.quadraticCurveTo(L * 0.02, D * 0.62, -L * 0.1, D * 0.6);
  ctx.quadraticCurveTo(L * 0.02, D * 0.3, L * 0.16, D * 0.18);
  ctx.fill();
  ctx.globalAlpha = 1;

  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,16,40,0.35)';
  ctx.lineWidth = Math.max(1.4, L * 0.02);
  ctx.beginPath();
  ctx.arc(L * 0.24, 0, D * 0.36, -1.15, 1.15);
  ctx.stroke();
  ctx.fillStyle = '#17122b';
  ctx.beginPath(); ctx.arc(L * 0.335, -D * 0.15, Math.max(2.2, L * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(L * 0.35, -D * 0.2, Math.max(0.9, L * 0.016), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,40,0.5)';
  ctx.lineWidth = Math.max(1.2, L * 0.016);
  ctx.beginPath();
  ctx.arc(L * 0.47, D * 0.05, L * 0.05, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

function paintPattern(ctx, species, L, D) {
  ctx.save();
  if (species.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-L * 0.5, -D * 0.1, L, D * 0.17);
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-L * 0.5, D * 0.12, L, D * 0.08);
  } else if (species.pattern === 'bars') {
    ctx.fillStyle = 'rgba(18,30,24,0.4)';
    for (let i = 0; i < 4; i++) {
      const bx = L * (0.18 - i * 0.19);
      ctx.beginPath();
      ctx.ellipse(bx, 0, L * 0.045, D * 0.52, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = 'rgba(255,250,230,0.75)';
    const spots = [[0.24, -0.2], [0.05, 0.12], [-0.14, -0.24], [-0.3, 0.08], [0.12, -0.32], [-0.05, -0.05]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * L, sy * D, L * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'blotch') {
    ctx.fillStyle = '#e07856';
    const blobs = [[0.2, -0.22, 0.16], [-0.08, 0.14, 0.2], [-0.32, -0.16, 0.13]];
    for (const [sx, sy, r] of blobs) {
      ctx.beginPath();
      ctx.ellipse(sx * L, sy * D, r * L, r * L * 0.62, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'glowdots') {
    ctx.fillStyle = '#ffe9a3';
    ctx.shadowColor = '#ffd34d';
    ctx.shadowBlur = 9;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(L * (0.3 - i * 0.13), D * 0.16, Math.max(1.8, L * 0.026), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(L * 0.42, -D * 0.34, Math.max(2.4, L * 0.036), 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === 'ridge') {
    ctx.fillStyle = 'rgba(90,64,20,0.55)';
    for (let i = 0; i < 6; i++) {
      const bx = L * (0.3 - i * 0.14);
      ctx.beginPath();
      ctx.moveTo(bx, -D * 0.3);
      ctx.lineTo(bx - L * 0.05, 0);
      ctx.lineTo(bx, D * 0.3);
      ctx.lineTo(bx + L * 0.04, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---- scenery ----------------------------------------------------------------

function drawSky(ctx, state) {
  const t = state.time;
  const grad = ctx.createLinearGradient(0, 0, 0, WY);
  grad.addColorStop(0, '#241a4d');
  grad.addColorStop(0.42, '#5b3a7d');
  grad.addColorStop(0.74, '#c65d7b');
  grad.addColorStop(1, '#f2a65a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WY + 2);

  // early stars up top
  ctx.fillStyle = 'rgba(255,246,220,0.85)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % W;
    const sy = (i * 97.7) % 150;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.9 + i * 1.7));
    ctx.globalAlpha = tw * (1 - sy / 170);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // moon with halo
  const mx = 700, my = 122;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 92);
  halo.addColorStop(0, 'rgba(255,240,200,0.5)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 96, my - 96, 192, 192);
  ctx.fillStyle = '#fdf3d8';
  ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(214,192,150,0.55)';
  for (const [cx, cy, r] of [[-9, -6, 6], [10, 8, 4.5], [4, -14, 3.4]]) {
    ctx.beginPath(); ctx.arc(mx + cx, my + cy, r, 0, Math.PI * 2); ctx.fill();
  }

  // drifting dusk clouds
  ctx.fillStyle = 'rgba(84,48,104,0.42)';
  const clouds = [[180, 74, 150], [520, 52, 190], [830, 104, 130], [1160, 168, 170], [330, 140, 120]];
  for (const [cx, cy, cw] of clouds) {
    const x = ((cx + t * 4) % (W + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(x, cy, cw * 0.42, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(x - cw * 0.3, cy + 6, cw * 0.3, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(x + cw * 0.3, cy + 5, cw * 0.32, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(x - cw * 0.08, cy - 10, cw * 0.26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(242,166,90,0.35)';
  for (const [cx, cy, cw] of clouds) {
    const x = ((cx + t * 4) % (W + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(x, cy + 13, cw * 0.46, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // far islands, two parallax ridges
  ridge(ctx, '#4a2f6e', 238, [0, 210, 420, 640, 880, 1100, 1280], [34, 62, 30, 74, 40, 58, 36]);
  ridge(ctx, '#33204f', 272, [0, 260, 520, 780, 1040, 1280], [26, 48, 22, 52, 30, 40]);
  // tiny lighthouse on the far ridge
  ctx.fillStyle = '#2a1a44';
  ctx.fillRect(1018, 196, 13, 44);
  ctx.fillStyle = '#ffd34d';
  const blink = 0.55 + 0.45 * Math.sin(t * 1.4);
  ctx.globalAlpha = blink;
  ctx.beginPath(); ctx.arc(1024, 192, 5, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function ridge(ctx, color, baseY, xs, hs) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, WY + 2);
  for (let i = 0; i < xs.length; i++) {
    ctx.lineTo(xs[i], baseY - hs[i]);
    if (i < xs.length - 1) ctx.lineTo((xs[i] + xs[i + 1]) / 2, baseY - Math.min(hs[i], hs[i + 1]) * 0.45);
  }
  ctx.lineTo(W, WY + 2);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, state) {
  const t = state.time;
  const grad = ctx.createLinearGradient(0, WY, 0, H);
  grad.addColorStop(0, '#2e8fa8');
  grad.addColorStop(0.28, '#1d6d94');
  grad.addColorStop(0.65, '#144a75');
  grad.addColorStop(1, '#0b2f57');
  ctx.fillStyle = grad;
  ctx.fillRect(0, WY, W, H - WY);

  // lantern light shafts slanting into the lagoon
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const sx = 470 + i * 185 + Math.sin(t * 0.35 + i * 2.1) * 26;
    const shaft = ctx.createLinearGradient(sx, WY, sx - 90, H);
    shaft.addColorStop(0, 'rgba(255,196,110,0.10)');
    shaft.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(sx - 34, WY);
    ctx.lineTo(sx + 34, WY);
    ctx.lineTo(sx - 40, H);
    ctx.lineTo(sx - 150, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // moon glitter path
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 26; i++) {
    const gy = WY + 8 + i * 7.5;
    const spread = 14 + i * 3.4;
    const gx = 700 + Math.sin(t * 2 + i * 2.7) * spread * 0.55;
    ctx.globalAlpha = 0.34 * (1 - i / 30);
    ctx.fillRect(gx - spread / 2, gy, spread, 2.4);
  }
  ctx.globalAlpha = 1;

  // distant silhouette school, far side of the lagoon
  ctx.fillStyle = 'rgba(10,44,74,0.5)';
  for (let i = 0; i < 9; i++) {
    const fx = 120 + i * 46 + Math.sin(t * 0.5 + i) * 10;
    const fy = 420 + (i % 3) * 44 + Math.sin(t * 0.8 + i * 1.3) * 6;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 17, 6, 0, 0, Math.PI * 2);
    ctx.moveTo(fx - 16, fy); ctx.lineTo(fx - 27, fy - 7); ctx.lineTo(fx - 27, fy + 7);
    ctx.closePath(); ctx.fill();
  }

  drawBed(ctx, state);

  // bubbles
  ctx.strokeStyle = 'rgba(220,245,255,0.65)';
  ctx.lineWidth = 1.2;
  for (const b of state.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(b.wobble) * 3, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBed(ctx, state) {
  const t = state.time;
  // sand
  const sand = ctx.createLinearGradient(0, VIEW.bedY - 46, 0, H);
  sand.addColorStop(0, '#c9a86a');
  sand.addColorStop(1, '#8a6c42');
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, VIEW.bedY - 8);
  for (let x = 0; x <= W; x += 80) {
    ctx.quadraticCurveTo(x + 40, VIEW.bedY - 26 - Math.sin(x * 0.011) * 12, x + 80, VIEW.bedY - 10);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // rocks
  const rocks = [[452, 688, 54], [700, 698, 72], [968, 690, 60], [1188, 700, 80], [580, 706, 44]];
  for (const [rx, ry, rw] of rocks) {
    ctx.fillStyle = '#4c5a72';
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw / 2, rw / 3.4, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(rx - rw * 0.14, ry - rw * 0.16, rw / 3.4, rw / 7, -0.2, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // eelgrass swaying
  for (let i = 0; i < 26; i++) {
    const gx = 404 + i * 34 + ((i * 53) % 17);
    const gh = 52 + ((i * 37) % 58);
    const sway = Math.sin(t * 1.15 + i * 0.9) * 9;
    ctx.strokeStyle = i % 3 ? 'rgba(46,160,110,0.85)' : 'rgba(32,128,96,0.9)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, VIEW.bedY - 6);
    ctx.quadraticCurveTo(gx + sway * 0.4, VIEW.bedY - gh * 0.6, gx + sway, VIEW.bedY - gh);
    ctx.stroke();
  }

  // coral fans
  coral(ctx, 640, VIEW.bedY - 14, '#ff7a59', 1);
  coral(ctx, 1058, VIEW.bedY - 10, '#c792ff', 0.8);
  coral(ctx, 872, VIEW.bedY - 16, '#ffb84d', 0.66);
  // starfish + shells
  star(ctx, 540, 706, 11, '#ff9d6b');
  star(ctx, 1010, 710, 9, '#e0789b');
  ctx.fillStyle = '#f2d8c9';
  for (const [sx, sy] of [[760, 708], [1140, 706], [470, 712]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 8, Math.PI, Math.PI * 2);
    ctx.fill();
  }
}

function coral(ctx, x, y, color, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const branch = (bx, by, ang, len, wdt, depth) => {
    if (depth === 0 || len < 6) return;
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    ctx.lineWidth = wdt;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
    branch(ex, ey, ang - 0.42, len * 0.72, wdt * 0.72, depth - 1);
    branch(ex, ey, ang + 0.38, len * 0.74, wdt * 0.72, depth - 1);
  };
  branch(0, 0, -Math.PI / 2, 34, 7, 4);
  ctx.restore();
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSurface(ctx, state) {
  const t = state.time;
  // wave crest line
  ctx.strokeStyle = 'rgba(190,240,250,0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = WY + Math.sin(x * 0.021 + t * 1.7) * 3 + Math.sin(x * 0.047 - t * 2.6) * 1.6;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,220,240,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = WY + 13 + Math.sin(x * 0.017 - t * 1.3 + 2) * 3;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // ripples
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(210,245,255,${clamp(r.alpha, 0, 1) * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // splash particles
  ctx.fillStyle = 'rgba(225,248,255,0.92)';
  for (const p of state.particles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

// ---- pier, lanterns, angler --------------------------------------------------

function lantern(ctx, x, y, t, s = 1) {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 66 * s);
  glow.addColorStop(0, 'rgba(255,196,92,0.55)');
  glow.addColorStop(1, 'rgba(255,196,92,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 70 * s, y - 70 * s, 140 * s, 140 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(-11, -16, 22, 5);
  ctx.fillRect(-11, 12, 22, 5);
  const flicker = 0.9 + 0.1 * Math.sin(t * 11 + x);
  ctx.fillStyle = `rgba(255,${Math.round(196 * flicker)},92,0.96)`;
  rr(ctx, -8, -11, 16, 23, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,214,0.95)';
  ctx.beginPath(); ctx.ellipse(0, 1, 3.6, 6.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,28,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(-8, 12); ctx.moveTo(8, -11); ctx.lineTo(8, 12); ctx.stroke();
  ctx.restore();
}

function drawPier(ctx, state) {
  const t = state.time;
  // posts into the water
  ctx.fillStyle = '#4a3421';
  for (const px of [36, 150, 262, 348]) {
    ctx.fillRect(px, WY - 6, 17, 150);
    ctx.fillStyle = 'rgba(20,60,80,0.35)';
    ctx.fillRect(px, WY + 26, 17, 124);
    ctx.fillStyle = '#4a3421';
  }
  // deck planks
  for (let i = 0; i < 9; i++) {
    const px = i * 44 - 6;
    ctx.fillStyle = i % 2 ? '#7d5732' : '#8a6338';
    ctx.fillRect(px, VIEW.dockY - 14, 42, 15);
    ctx.strokeStyle = 'rgba(46,30,16,0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 0.7, VIEW.dockY - 13.3, 40.6, 13.6);
    ctx.fillStyle = 'rgba(46,30,16,0.7)';
    ctx.beginPath(); ctx.arc(px + 7, VIEW.dockY - 6.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 35, VIEW.dockY - 6.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#5f4126';
  ctx.fillRect(0, VIEW.dockY + 1, VIEW.dockRight, 9);

  // crates, bucket, coiled rope, spare rod
  ctx.fillStyle = '#96693c';
  ctx.fillRect(58, VIEW.dockY - 52, 44, 38);
  ctx.strokeStyle = '#5f4126'; ctx.lineWidth = 2.4;
  ctx.strokeRect(58, VIEW.dockY - 52, 44, 38);
  ctx.beginPath(); ctx.moveTo(58, VIEW.dockY - 52); ctx.lineTo(102, VIEW.dockY - 14);
  ctx.moveTo(102, VIEW.dockY - 52); ctx.lineTo(58, VIEW.dockY - 14); ctx.stroke();
  ctx.fillStyle = '#a97848';
  ctx.fillRect(70, VIEW.dockY - 82, 34, 30);
  ctx.strokeRect(70, VIEW.dockY - 82, 34, 30);
  // bucket with a fish tail sticking out
  ctx.fillStyle = '#5d7d8c';
  ctx.beginPath();
  ctx.moveTo(196, VIEW.dockY - 34); ctx.lineTo(232, VIEW.dockY - 34);
  ctx.lineTo(227, VIEW.dockY - 13); ctx.lineTo(201, VIEW.dockY - 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9fc6d8';
  ctx.beginPath();
  ctx.moveTo(214, VIEW.dockY - 34); ctx.lineTo(204, VIEW.dockY - 52); ctx.lineTo(220, VIEW.dockY - 50);
  ctx.closePath(); ctx.fill();
  // rope coil
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(146, VIEW.dockY - 16 - i * 3, 17 - i * 3, 5.5 - i, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // lantern posts
  for (const lx of [30, 356]) {
    ctx.fillStyle = '#3f2c1a';
    ctx.fillRect(lx - 3.5, VIEW.dockY - 118, 7, 104);
    ctx.fillRect(lx - 3.5, VIEW.dockY - 122, 26, 6);
    lantern(ctx, lx + 18, VIEW.dockY - 98, t, 1);
  }
  // string of small bulbs along the pier edge
  for (let i = 0; i < 8; i++) {
    const bx = 52 + i * 42;
    const by = VIEW.dockY - 108 + Math.sin(i * 0.9) * 5 + 8;
    ctx.strokeStyle = 'rgba(30,20,40,0.6)';
    ctx.lineWidth = 1.2;
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(bx - 42, VIEW.dockY - 108 + Math.sin((i - 1) * 0.9) * 5 + 8);
      ctx.quadraticCurveTo(bx - 21, by + 7, bx, by);
      ctx.stroke();
    }
    ctx.fillStyle = i % 2 ? '#ffd34d' : '#ff9d6b';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(bx, by + 4, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function rodBend(state) {
  if (state.phase === PHASE.CHARGE) return -state.charge * 26;
  if (state.phase === PHASE.REEL) return state.tension * 0.34;
  if (state.phase === PHASE.BITE) return 16;
  if (state.phase === PHASE.WAIT) return 5;
  return 0;
}

export function rodTip(state) {
  const bend = rodBend(state);
  return { x: VIEW.rodTipX - bend * 0.55, y: VIEW.rodTipY + bend * 0.8 };
}

function drawAngler(ctx, state) {
  const t = state.time;
  const ax = VIEW.anglerX;
  const ay = VIEW.dockY - 14;
  const bob = Math.sin(t * 1.6) * 1.6;
  const lean = state.phase === PHASE.REEL ? -7 : state.phase === PHASE.CHARGE ? 5 : 0;
  ctx.save();
  ctx.translate(ax + lean * 0.4, ay + bob);

  // boots + legs
  ctx.fillStyle = '#2e2440';
  ctx.fillRect(-13, -52, 11, 44);
  ctx.fillRect(4, -52, 11, 44);
  ctx.fillStyle = '#1d1730';
  ctx.fillRect(-16, -10, 17, 9);
  ctx.fillRect(2, -10, 17, 9);
  // long coat
  const coat = ctx.createLinearGradient(0, -128, 0, -40);
  coat.addColorStop(0, '#37506e');
  coat.addColorStop(1, '#24374f');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-19, -44);
  ctx.quadraticCurveTo(-23, -96, -14, -122);
  ctx.quadraticCurveTo(0, -132, 15, -122);
  ctx.quadraticCurveTo(24, -94, 20, -44);
  ctx.quadraticCurveTo(0, -36, -19, -44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-17, -78, 36, 6); // belt
  ctx.fillStyle = '#f7ead2';
  ctx.fillRect(-3, -120, 7, 40); // shirt V
  // scarf, fluttering
  ctx.strokeStyle = '#ff7a59';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -124);
  ctx.quadraticCurveTo(-30, -118 + Math.sin(t * 3.2) * 4, -44, -104 + Math.sin(t * 3.2 + 1) * 6);
  ctx.stroke();
  // head + wide hat
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(2, -138, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5b4326';
  ctx.beginPath(); ctx.ellipse(2, -148, 27, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, -148);
  ctx.quadraticCurveTo(-12, -168, 2, -169);
  ctx.quadraticCurveTo(16, -168, 18, -148);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-14, -152, 32, 5);
  // lantern hanging at the hip
  lantern(ctx, -24, -64, t, 0.62);

  // arms to the rod grip
  const gripX = 34, gripY = -96;
  ctx.strokeStyle = '#2c425e';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(12, -116); ctx.quadraticCurveTo(30, -108, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -112); ctx.quadraticCurveTo(24, -96, gripX - 7, gripY + 8); ctx.stroke();
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(gripX, gripY, 5.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 7, gripY + 8, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // the rod itself, bending with charge / tension
  const grip = { x: ax + 34 + lean * 0.4, y: ay - 96 + bob };
  const tip = rodTip(state);
  const midX = (grip.x + tip.x) / 2 + 12;
  const midY = (grip.y + tip.y) / 2 - 14 + rodBend(state) * 0.35;
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 12);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 10);
  ctx.quadraticCurveTo(midX, midY - 2, tip.x, tip.y);
  ctx.stroke();
  // reel spool
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.arc(grip.x - 4, grip.y + 12, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6420';
  ctx.beginPath(); ctx.arc(grip.x - 4, grip.y + 12, 3, 0, Math.PI * 2); ctx.fill();
}

function drawLineAndBobber(ctx, state) {
  const tip = rodTip(state);
  const b = state.bobber;
  ctx.strokeStyle = 'rgba(250,246,230,0.92)';
  ctx.lineWidth = 1.7;

  if (state.phase === PHASE.CAUGHT && state.lastCatch) {
    // fish lifted clear of the water on the line, dripping
    const fx = VIEW.dockRight + 138;
    const fy = 252 + Math.sin(state.time * 2.4) * 5;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + fx) / 2, Math.min(tip.y, fy) - 26, fx, fy - 34);
    ctx.stroke();
    drawFish(ctx, state.lastCatch.species, fx, fy, 1.05, 1, state.time * 9, { tilt: 0.5 });
    ctx.fillStyle = 'rgba(225,248,255,0.85)';
    for (let i = 0; i < 7; i++) {
      const dy = ((state.time * 130 + i * 23) % 54);
      ctx.beginPath();
      ctx.arc(fx - 34 + i * 11, fy + 18 + dy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (!b) {
    // idle: lure dangling from the tip, aim marker on the water
    const sway = Math.sin(state.time * 1.8) * 7;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 16 + sway, tip.y + 44, tip.x + 22 + sway, tip.y + 76);
    ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(tip.x + 22 + sway, tip.y + 80, 4.6, 0, Math.PI * 2); ctx.fill();
    if (state.phase === PHASE.AIM || state.phase === PHASE.CHARGE) {
      const ax = state.aimX;
      ctx.strokeStyle = 'rgba(255,211,77,0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(ax, WY + 6, 30 + Math.sin(state.time * 3) * 4, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax, WY - 16); ctx.lineTo(ax, WY + 2);
      ctx.stroke();
      // dotted cast arc preview
      ctx.strokeStyle = 'rgba(255,240,200,0.4)';
      ctx.setLineDash([3, 8]);
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + ax) / 2, Math.min(tip.y, WY) - 118, ax, WY + 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    return;
  }

  const dipY = b.landed ? b.dip * 7 : 0;
  const bx = b.x;
  const by = b.y + dipY + (b.landed ? Math.sin(state.time * 2.6) * 2.4 : 0);
  const hookedFish = state.phase === PHASE.REEL ? state.hooked : null;
  const endX = hookedFish ? hookedFish.x + hookedFish.dir * hookedFish.species.length * hookedFish.scale * 0.46 : bx;
  const endY = hookedFish ? hookedFish.y - 6 : by;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  const sag = hookedFish ? 6 : 44;
  ctx.quadraticCurveTo((tip.x + endX) / 2, (tip.y + endY) / 2 + sag, endX, endY);
  ctx.stroke();

  if (!hookedFish) {
    // bobber: red/white, with the baited hook hanging below the surface
    if (b.landed) {
      ctx.strokeStyle = 'rgba(250,246,230,0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(bx, by + 6);
      ctx.quadraticCurveTo(bx + 4, by + 20, bx, by + 32);
      ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      ctx.shadowColor = '#ffd34d';
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(bx, by + 36, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#f4f1e8';
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.arc(bx, by, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,40,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#3a2a1c';
    ctx.beginPath(); ctx.moveTo(bx, by - 9); ctx.lineTo(bx, by - 17); ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(bx, by - 19, 3, 0, Math.PI * 2); ctx.fill();
  }

  if (state.phase === PHASE.BITE) {
    const pop = 1 + Math.sin(state.time * 18) * 0.12;
    ctx.save();
    ctx.translate(bx + 26, by - 56);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#ffd34d';
    ctx.strokeStyle = '#7a4d12';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, '!', 0, 2, 34, '#5c3808', 'center', '900');
    ctx.restore();
  }
}

// ---- HUD ---------------------------------------------------------------------

function coinIcon(ctx, x, y, r = 9) {
  ctx.fillStyle = '#ffd34d';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, 'c', x, y + 0.5, r * 1.15, '#8a6420', 'center', '900', SERIF);
}

function drawHud(ctx, state, muted) {
  // top bar
  const grad = ctx.createLinearGradient(0, 0, 0, 58);
  grad.addColorStop(0, 'rgba(26,17,48,0.92)');
  grad.addColorStop(1, 'rgba(26,17,48,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = 'rgba(217,164,65,0.85)';
  ctx.fillRect(0, 58, W, 2.4);

  lantern(ctx, 34, 29, state.time, 0.72);
  text(ctx, 'LANTERN TIDE', 58, 22, 21, PALETTE.brassBright, 'left', '800', SERIF);
  text(ctx, "The Dusk Angler's Ledger", 59, 43, 12.5, '#cbb8e8', 'left', '500', SERIF);

  coinIcon(ctx, 322, 29);
  text(ctx, `${state.coins}`, 338, 29, 21, '#ffffff', 'left', '800');
  text(ctx, 'coins', 338 + String(state.coins).length * 13 + 6, 31, 12.5, '#cbb8e8', 'left', '500');

  text(ctx, `Caught ${state.totalCaught}`, 470, 29, 17, '#ffffff', 'left', '700');
  const unsold = unsoldValue(state);
  text(ctx, `in creel ${unsold}c`, 470, 47, 12, '#9fd8c9', 'left', '600');

  text(ctx, `Day ${state.day}`, 612, 22, 17, '#ffffff', 'left', '800');
  const mins = Math.floor(state.dayLeft / 60);
  const secs = Math.floor(state.dayLeft % 60);
  const clock = `${mins}:${String(secs).padStart(2, '0')}`;
  text(ctx, clock, 612, 43, 15, state.dayLeft < 30 ? PALETTE.bad : '#cbb8e8', 'left', '700');
  // day progress + target
  rr(ctx, 682, 16, 168, 11, 5.5);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  const dayFrac = clamp(1 - state.dayLeft / 180, 0, 1);
  rr(ctx, 682, 16, 168 * dayFrac, 11, 5.5);
  ctx.fillStyle = '#f2a65a';
  ctx.fill();
  const earned = state.earnedToday + unsold;
  text(ctx, `Target ${earned} / ${state.target}c`, 682, 43, 13.5,
    earned >= state.target ? PALETTE.good : '#ffffff', 'left', '700');

  for (const btn of BUTTONS) {
    const active = (btn.id === 'ledger' && state.overlay === 'ledger')
      || (btn.id === 'help' && state.overlay === 'help');
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 9);
    ctx.fillStyle = active ? '#d9a441' : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const label = btn.id === 'mute' ? (muted ? 'Muted [M]' : 'Sound [M]') : btn.label;
    text(ctx, label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5, 14.5,
      active ? '#3a2a08' : '#f7ead2', 'center', '700');
  }

  // mini ledger, top-right under the bar: the day's worth at a glance
  if (!state.overlay && state.phase !== PHASE.CAUGHT) drawMiniLedger(ctx, state);

  // instruction ribbon
  const instr = instructionFor(state);
  if (instr && !state.overlay) {
    ctx.font = '600 16.5px system-ui, sans-serif';
    const wdt = ctx.measureText(instr).width + 44;
    const x = (W - wdt) / 2;
    rr(ctx, x, H - 46, wdt, 34, 17);
    ctx.fillStyle = state.phase === PHASE.BITE ? 'rgba(180,60,30,0.92)' : 'rgba(22,15,42,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.4)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    text(ctx, instr, W / 2, H - 28.5, 16.5, '#fdf6e3', 'center', '600');
  }

  if (state.toastTimer > 0 && state.toast) {
    ctx.globalAlpha = clamp(state.toastTimer, 0, 1);
    ctx.font = '700 16px system-ui, sans-serif';
    const wdt = ctx.measureText(state.toast).width + 40;
    rr(ctx, (W - wdt) / 2, 70, wdt, 36, 10);
    ctx.fillStyle = 'rgba(38,28,64,0.94)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.brass;
    ctx.stroke();
    text(ctx, state.toast, W / 2, 88.5, 16, PALETTE.parchment, 'center', '700');
    ctx.globalAlpha = 1;
  }

  if (state.phase === PHASE.MESSAGE && state.message) {
    ctx.font = `700 30px ${SERIF}`;
    const wdt = ctx.measureText(state.message).width + 64;
    panel(ctx, (W - wdt) / 2, 128, wdt, 62, 'rgba(30,20,56,0.92)', PALETTE.brass);
    text(ctx, state.message, W / 2, 160, 30, PALETTE.parchment, 'center', '700', SERIF);
  }

  if (state.paused) {
    ctx.fillStyle = 'rgba(14,9,30,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2 - 14, 54, PALETTE.parchment, 'center', '800', SERIF);
    text(ctx, 'Press P to keep fishing', W / 2, H / 2 + 30, 18, '#cbb8e8', 'center', '600');
  }
}

function drawMiniLedger(ctx, state) {
  const x = 1012, y = 70, w = 252;
  const rows = state.catches.slice(-3).reverse();
  const h = 64 + Math.max(1, rows.length) * 27;
  panel(ctx, x, y, w, h, 'rgba(247,234,210,0.94)', '#b08a4a');
  text(ctx, "TODAY'S LEDGER", x + 16, y + 21, 13.5, '#7a5a24', 'left', '800');
  text(ctx, `${state.catches.length} fish`, x + w - 16, y + 21, 13, '#7a5a24', 'right', '700');
  ctx.strokeStyle = 'rgba(150,110,60,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x + 14, y + 34); ctx.lineTo(x + w - 14, y + 34); ctx.stroke();
  if (rows.length === 0) {
    text(ctx, 'No catch yet — cast!', x + 16, y + 54, 14.5, '#5c4a2e', 'left', '600', SERIF);
  }
  rows.forEach((c, i) => {
    const ry = y + 52 + i * 27;
    const sp = state.lastCatch && c === state.catches[state.catches.length - 1]
      ? state.lastCatch.species : null;
    ctx.fillStyle = RARITY[c.rarity].color;
    ctx.beginPath(); ctx.arc(x + 22, ry, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,20,0.6)';
    ctx.stroke();
    text(ctx, c.name, x + 36, ry, 14.5, '#3d2c14', 'left', '700');
    text(ctx, `${c.kg.toFixed(2)}kg`, x + 158, ry, 12.5, '#7a5a24', 'left', '600');
    text(ctx, c.sold ? 'sold' : `${c.value}c`, x + w - 14, ry, 14.5,
      c.sold ? '#9a8a6a' : '#2e7d4f', 'right', '800');
    void sp;
  });
  const totalY = y + h - 15;
  text(ctx, `Day's worth ${state.earnedToday + unsoldValue(state)}c`, x + 16, totalY, 13.5, '#3d2c14', 'left', '800');
}

// ---- meters + catch card ------------------------------------------------------

function drawChargeMeter(ctx, state) {
  if (state.phase !== PHASE.CHARGE) return;
  const x = 470, y = 596, w = 340, h = 26;
  panel(ctx, x - 14, y - 34, w + 28, 78, 'rgba(24,16,46,0.9)', PALETTE.brass);
  text(ctx, 'CAST POWER', x + w / 2, y - 16, 14, PALETTE.brassBright, 'center', '800');
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57d977');
  grad.addColorStop(0.65, '#ffd34d');
  grad.addColorStop(1, '#ff7a59');
  rr(ctx, x, y, w * state.charge, h, 8);
  ctx.fillStyle = grad;
  ctx.fill();
  text(ctx, state.charge > 0.82 ? 'DEEP WATER!' : state.charge > 0.45 ? 'mid-lagoon' : 'the shallows',
    x + w / 2, y + h + 16, 13, '#cbb8e8', 'center', '600');
}

function drawTensionMeter(ctx, state) {
  if (state.phase !== PHASE.REEL || !state.hooked) return;
  const zone = tensionZone(state);
  const x = 330, y = 588, w = 620, h = 30;
  panel(ctx, x - 18, y - 52, w + 36, 122, 'rgba(24,16,46,0.92)', PALETTE.brass);
  const fish = state.hooked;
  text(ctx, `ON THE LINE: ${fish.species.name}`, x, y - 32, 17, '#ffffff', 'left', '800', SERIF);
  text(ctx, RARITY[fish.species.rarity].label.toUpperCase(), x + w, y - 32, 14,
    RARITY[fish.species.rarity].color, 'right', '800');
  // track with zones
  const maxT = zone.snap + 8;
  const tx = (v) => x + (clamp(v, 0, maxT) / maxT) * w;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = '#3d5a80';
  ctx.fill();
  ctx.fillStyle = '#57d977';
  ctx.fillRect(tx(zone.low), y, tx(zone.high) - tx(zone.low), h);
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(tx(zone.high), y, tx(zone.snap - 10) - tx(zone.high), h);
  ctx.fillStyle = '#ff5d5d';
  ctx.fillRect(tx(zone.snap - 10), y, tx(maxT) - tx(zone.snap - 10), h);
  rr(ctx, x, y, w, h, 9);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, 'SLACK', tx(zone.low / 2), y + h / 2 + 0.5, 12, '#dceeff', 'center', '800');
  text(ctx, 'GREEN — REEL!', (tx(zone.low) + tx(zone.high)) / 2, y + h / 2 + 0.5, 13, '#10381c', 'center', '900');
  text(ctx, 'SNAP!', tx(zone.snap + 2), y + h / 2 + 0.5, 12, '#ffffff', 'center', '900');
  // needle
  const nx = tx(state.tension);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#241a3d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nx, y - 9); ctx.lineTo(nx - 8, y - 22); ctx.lineTo(nx + 8, y - 22);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(nx - 2, y, 4, h);
  // distance-to-pier bar
  const dy = y + h + 14;
  text(ctx, 'To the pier', x, dy + 8, 12.5, '#cbb8e8', 'left', '600');
  rr(ctx, x + 86, dy, w - 86, 15, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  rr(ctx, x + 86, dy, (w - 86) * clamp(1 - state.reelDistance / 100, 0, 1), 15, 7);
  ctx.fillStyle = '#5ec8ff';
  ctx.fill();
}

function drawCatchCard(ctx, state) {
  if (state.phase !== PHASE.CAUGHT || !state.lastCatch) return;
  const c = state.lastCatch;
  const rarity = RARITY[c.rarity];
  const x = 660, y = 150, w = 470, h = 330;
  panel(ctx, x, y, w, h, 'rgba(247,234,210,0.97)', rarity.color);
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = 3.4;
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 11);
  ctx.stroke();
  text(ctx, c.isNew ? 'NEW SPECIES FOR THE LEDGER!' : 'CAUGHT!', x + w / 2, y + 38, 17, '#8a6420', 'center', '900');
  drawFish(ctx, c.species, x + w / 2, y + 118, 1.9, 1, state.time * 6);
  text(ctx, c.name, x + w / 2, y + 196, 34, '#33240f', 'center', '800', SERIF);
  const stars = '★'.repeat(rarity.stars) + '☆'.repeat(5 - rarity.stars);
  text(ctx, `${stars}  ${rarity.label}`, x + w / 2, y + 228, 17, '#8a6420', 'center', '800');
  text(ctx, `${c.kg.toFixed(2)} kg   ·   ${c.cm} cm`, x + w / 2, y + 258, 19, '#5c4a2e', 'center', '700');
  coinIcon(ctx, x + w / 2 - 52, y + 292, 11);
  text(ctx, `worth ${c.value} coins`, x + w / 2 - 34, y + 293, 19, '#2e7d4f', 'left', '800');
  text(ctx, `“${c.note}”`, x + w / 2, y + h - 22, 14.5, '#7a5a24', 'center', '500', SERIF);
}

// ---- overlays -----------------------------------------------------------------

function drawLedger(ctx, state) {
  ctx.fillStyle = 'rgba(12,8,28,0.62)';
  ctx.fillRect(0, 0, W, H);
  const { panel: p, sell, cards, close } = ledgerLayout();
  panel(ctx, p.x, p.y, p.w, p.h, '#f7ead2', '#b08a4a');
  // ruled lines
  ctx.strokeStyle = 'rgba(176,138,74,0.28)';
  ctx.lineWidth = 1;
  for (let ly = p.y + 118; ly < p.y + p.h - 96; ly += 34) {
    ctx.beginPath(); ctx.moveTo(p.x + 28, ly); ctx.lineTo(p.x + 476, ly); ctx.stroke();
  }
  text(ctx, "The Angler's Ledger", p.x + 36, p.y + 44, 34, '#33240f', 'left', '800', SERIF);
  text(ctx, `Day ${state.day} · target ${state.target}c · earned ${state.earnedToday}c · in creel ${unsoldValue(state)}c`,
    p.x + 38, p.y + 78, 15.5, '#7a5a24', 'left', '600');
  coinIcon(ctx, p.x + 742, p.y + 44, 12);
  text(ctx, `${state.coins} coins`, p.x + 762, p.y + 45, 20, '#33240f', 'left', '800');
  rr(ctx, close.x, close.y, close.w, close.h, 9);
  ctx.fillStyle = '#e3d0ac'; ctx.fill();
  text(ctx, '×', close.x + close.w / 2, close.y + close.h / 2 + 1, 24, '#5c4a2e', 'center', '800');

  // catch rows
  const rows = state.catches.slice(-11).reverse();
  if (rows.length === 0) {
    text(ctx, 'No fish yet today. The page waits…', p.x + 38, p.y + 140, 17, '#7a5a24', 'left', '500', SERIF);
  }
  rows.forEach((c, i) => {
    const ry = p.y + 128 + i * 34;
    ctx.fillStyle = RARITY[c.rarity].color;
    ctx.beginPath(); ctx.arc(p.x + 50, ry, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,20,0.65)'; ctx.stroke();
    text(ctx, c.name, p.x + 68, ry, 17, '#3d2c14', 'left', '700');
    text(ctx, `${c.kg.toFixed(2)}kg · ${c.cm}cm`, p.x + 252, ry, 14, '#7a5a24', 'left', '600');
    text(ctx, c.sold ? 'sold' : `${c.value}c`, p.x + 462, ry, 17,
      c.sold ? '#9a8a6a' : '#2e7d4f', 'right', '800');
  });
  const total = state.earnedToday + unsoldValue(state);
  text(ctx, `Day's worth so far: ${total}c  ·  best fish ${state.bestKg.toFixed(2)}kg  ·  species seen ${state.seenSpecies.size}/12`,
    p.x + 38, p.y + p.h - 104, 14.5, '#5c4a2e', 'left', '700');

  // sell button
  const canSell = unsoldValue(state) > 0;
  rr(ctx, sell.x, sell.y, sell.w, sell.h, 11);
  ctx.fillStyle = canSell ? '#2e7d4f' : '#b8a888';
  ctx.fill();
  text(ctx, canSell ? `SELL ALL  (+${unsoldValue(state)}c)` : 'SELL ALL', sell.x + sell.w / 2,
    sell.y + sell.h / 2 + 0.5, 18, '#ffffff', 'center', '900');
  text(ctx, 'Keys: L ledger · H help · M mute · P pause', p.x + 300, sell.y + sell.h / 2, 13.5, '#7a5a24', 'left', '600');

  // shop column
  text(ctx, 'Tackle Shop', p.x + 512, p.y + 44, 30, '#33240f', 'left', '800', SERIF);
  text(ctx, 'Gear changes the cast, the wait and the fight.', p.x + 514, p.y + 78, 14.5, '#7a5a24', 'left', '600');
  for (const card of cards) {
    const track = SHOP.find((t) => t.id === card.trackId);
    const tier = state.gear[card.trackId];
    const current = track.tiers[tier];
    const next = tier + 1 < track.tiers.length ? track.tiers[tier + 1] : null;
    panel(ctx, card.x, card.y, card.w, card.h, '#fff6e0', '#c9a86a');
    text(ctx, track.name.toUpperCase(), card.x + 18, card.y + 24, 13, '#8a6420', 'left', '900');
    // tier pips
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i <= tier ? '#d9a441' : '#e3d0ac';
      ctx.beginPath(); ctx.arc(card.x + card.w - 66 + i * 24, card.y + 24, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b08a4a'; ctx.stroke();
    }
    text(ctx, current.name, card.x + 18, card.y + 52, 20, '#33240f', 'left', '800', SERIF);
    text(ctx, current.blurb, card.x + 18, card.y + 78, 14, '#7a5a24', 'left', '500');
    if (next) {
      const afford = state.coins >= next.price;
      rr(ctx, card.x + 18, card.y + card.h - 40, card.w - 36, 32, 8);
      ctx.fillStyle = afford ? '#d9a441' : '#d8c9a8';
      ctx.fill();
      text(ctx, `Upgrade to ${next.name} — ${next.price}c`, card.x + card.w / 2,
        card.y + card.h - 23.5, 15.5, afford ? '#3a2a08' : '#8a7a5a', 'center', '800');
    } else {
      text(ctx, 'Finest in the shop — fully upgraded.', card.x + 18, card.y + card.h - 24, 14.5, '#2e7d4f', 'left', '700');
    }
  }
}

function drawDayEnd(ctx, state) {
  ctx.fillStyle = 'rgba(12,8,28,0.66)';
  ctx.fillRect(0, 0, W, H);
  const { panel: p, next } = dayEndLayout();
  panel(ctx, p.x, p.y, p.w, p.h, '#f7ead2', '#b08a4a');
  lantern(ctx, p.x + 64, p.y + 62, state.time, 0.9);
  lantern(ctx, p.x + p.w - 64, p.y + 62, state.time, 0.9);
  text(ctx, `Day ${state.day} — the ledger closes`, p.x + p.w / 2, p.y + 58, 31, '#33240f', 'center', '800', SERIF);
  const total = state.earnedToday + unsoldValue(state);
  text(ctx, state.targetMet ? 'Target met. The lagoon approves.' : 'Short of the target — tomorrow, then.',
    p.x + p.w / 2, p.y + 98, 17, state.targetMet ? '#2e7d4f' : '#a8542e', 'center', '700', SERIF);
  const lines = [
    ['Fish caught today', `${state.catches.length}`],
    ['Sold for', `${state.earnedToday}c`],
    ['Still in the creel', `${unsoldValue(state)}c`],
    ["Day's worth", `${total}c  (target ${state.target}c)`],
    ['Best fish', `${state.bestKg.toFixed(2)} kg`],
    ['Species in the ledger', `${state.seenSpecies.size} of 12`],
    ['New today', state.newToday.length ? state.newToday.join(', ') : '—'],
    ['Coins in pocket', `${state.coins}c`],
  ];
  lines.forEach(([label, value], i) => {
    const ly = p.y + 142 + i * 33;
    text(ctx, label, p.x + 84, ly, 16.5, '#7a5a24', 'left', '600');
    text(ctx, value, p.x + p.w - 84, ly, 16.5, '#33240f', 'right', '800');
    ctx.strokeStyle = 'rgba(176,138,74,0.35)';
    ctx.beginPath(); ctx.moveTo(p.x + 84, ly + 15); ctx.lineTo(p.x + p.w - 84, ly + 15); ctx.stroke();
  });
  rr(ctx, next.x, next.y, next.w, next.h, 12);
  ctx.fillStyle = '#d9a441';
  ctx.fill();
  text(ctx, `Begin Day ${state.day + 1} →`, next.x + next.w / 2, next.y + next.h / 2 + 0.5, 19, '#3a2a08', 'center', '900');
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(12,8,28,0.66)';
  ctx.fillRect(0, 0, W, H);
  const p = { x: 290, y: 92, w: 700, h: 536 };
  panel(ctx, p.x, p.y, p.w, p.h, '#f7ead2', '#b08a4a');
  text(ctx, 'How to fish Lantern Tide', p.x + p.w / 2, p.y + 48, 32, '#33240f', 'center', '800', SERIF);
  const rows = [
    ['Aim', 'Move the mouse — the gold ring is your cast spot.'],
    ['Cast', 'Hold Space or mouse to charge power, release to throw.'],
    ['Depth', 'Far casts reach deep water: rarer, heavier fish.'],
    ['Bite', 'Watch the bobber dip. On “!” click / Space at once.'],
    ['Reel', 'Hold to reel. Keep tension in the GREEN zone.'],
    ['Danger', 'Red strains the line until it snaps; slack lets it escape.'],
    ['Ledger', 'L opens the ledger & shop. Sell the catch, buy gear.'],
    ['Gear', 'Bait = faster, rarer bites. Rod = wider green. Line = stronger.'],
    ['Day', 'Three minutes of dusk. Beat the coin target, then sleep.'],
    ['Keys', 'X reel in · P pause · M mute · H help · Esc close.'],
  ];
  rows.forEach(([k, v], i) => {
    const ly = p.y + 102 + i * 40;
    rr(ctx, p.x + 44, ly - 15, 92, 30, 8);
    ctx.fillStyle = '#e9d9b8';
    ctx.fill();
    text(ctx, k, p.x + 90, ly + 0.5, 15, '#5c4a2e', 'center', '800');
    text(ctx, v, p.x + 156, ly, 16, '#3d2c14', 'left', '600');
  });
  text(ctx, 'Twelve species live in the lagoon. The Tidewyrm is one of them.',
    p.x + p.w / 2, p.y + p.h - 34, 15.5, '#7a5a24', 'center', '600', SERIF);
  void state;
}

// ---- frame ---------------------------------------------------------------------

export function render(ctx, state, opts = {}) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, state);
  drawWater(ctx, state);
  // fish under the surface, hooked one last so it reads on top
  const sorted = [...state.fish].sort((a, b) => (a.mood === 'hooked') - (b.mood === 'hooked'));
  for (const f of sorted) {
    const tilt = f.mood === 'hooked' ? Math.sin(state.time * 7 + f.phase) * 0.22 - 0.12 : Math.sin(f.phase * 0.7) * 0.05;
    if (f.mood === 'hooked') {
      ctx.save();
      ctx.shadowColor = 'rgba(255,211,77,0.8)';
      ctx.shadowBlur = 22;
      drawFish(ctx, f.species, f.x, f.y, f.scale * 1.12, f.dir, f.phase * 2.4, { tilt });
      ctx.restore();
    } else {
      drawFish(ctx, f.species, f.x, f.y, f.scale, f.dir, f.phase, { tilt });
    }
  }
  drawSurface(ctx, state);
  drawPier(ctx, state);
  drawAngler(ctx, state);
  drawLineAndBobber(ctx, state);
  drawHud(ctx, state, !!opts.muted);
  drawChargeMeter(ctx, state);
  drawTensionMeter(ctx, state);
  drawCatchCard(ctx, state);
  if (state.overlay === 'ledger') drawLedger(ctx, state);
  if (state.overlay === 'dayend') drawDayEnd(ctx, state);
  if (state.overlay === 'help') drawHelp(ctx, state);
}
