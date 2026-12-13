// main.js — boot, canvas scaling, the fixed-step loop and sound wiring.
// The simulation advances in fixed 1/120 steps from an accumulator, so
// gameplay speed is identical on 60Hz and 144Hz displays. In ?shot= mode
// the world is staged once and never stepped: the same frame every load.

import { VIEW } from './config.js';
import { seedFromQuery } from './rng.js';
import { createWorld, update, drainEvents, instructionFor } from './world.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot, shotFromQuery } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const seed = seedFromQuery(window.location.search);
const shot = shotFromQuery(window.location.search);
const state = createWorld(seed);
if (shot) stageShot(state, shot);

const sound = new SoundBank();
let muted = false;

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * dpr);
  canvas.height = Math.round(VIEW.height * scale * dpr);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  canvas.style.position = 'fixed';
  canvas.style.left = `${Math.round((window.innerWidth - VIEW.width * scale) / 2)}px`;
  canvas.style.top = `${Math.round((window.innerHeight - VIEW.height * scale) / 2)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

attachInput(canvas, state, {
  onGesture: () => sound.ensure(),
  onMuteToggle: () => {
    muted = !muted;
    sound.ensure();
    sound.setMuted(muted);
  },
});

const STEP = 1 / 120;
let accumulator = 0;
let last = performance.now();
let lastInstruction = '';

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min((now - last) / 1000, 0.1);
  last = now;

  if (!shot) {
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 16) {
      update(state, STEP);
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 16) accumulator = 0;
    for (const cue of drainEvents(state)) sound.play(cue);
    const instr = instructionFor(state);
    if (instr !== lastInstruction) {
      lastInstruction = instr;
      status.textContent = instr;
    }
  }

  const sx = canvas.width / VIEW.width;
  const sy = canvas.height / VIEW.height;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  render(ctx, state, { muted });
}
requestAnimationFrame(frame);
