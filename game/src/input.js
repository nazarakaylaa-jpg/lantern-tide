// input.js — keyboard + mouse, translated into game verbs.
// One "press" concept covers Space and the mouse button: press charges a
// cast / strikes a bite / holds the reel; release throws / eases off.
// Clicks on HUD buttons and overlay cards are routed first, so pressing
// Ledger never also charges a cast underneath it.

import { VIEW } from './config.js';
import { BUTTONS, ledgerLayout, dayEndLayout } from './render.js';
import {
  PHASE, setAim, beginCharge, releaseCast, strike, setReeling,
  dismissCatch, toggleOverlay, sellCatch, buyGear, nextDay, cancelCast,
} from './world.js';

function inside(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function attachInput(canvas, state, hooks) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  let pressHeld = false;

  function pressDown(x, y) {
    hooks.onGesture();
    // overlay clicks first
    if (state.overlay === 'ledger') {
      const layout = ledgerLayout();
      if (inside(x, y, layout.close)) { toggleOverlay(state, 'ledger'); return; }
      if (inside(x, y, layout.sell)) { sellCatch(state); return; }
      for (const card of layout.cards) {
        if (inside(x, y, card)) { buyGear(state, card.trackId); return; }
      }
      return;
    }
    if (state.overlay === 'dayend') {
      if (inside(x, y, dayEndLayout().next)) nextDay(state);
      return;
    }
    if (state.overlay === 'help') { toggleOverlay(state, 'help'); return; }

    for (const btn of BUTTONS) {
      if (inside(x, y, btn)) {
        if (btn.id === 'ledger') toggleOverlay(state, 'ledger');
        else if (btn.id === 'help') toggleOverlay(state, 'help');
        else if (btn.id === 'mute') hooks.onMuteToggle();
        return;
      }
    }

    pressHeld = true;
    if (state.phase === PHASE.BITE) { strike(state); setReeling(state, true); return; }
    if (state.phase === PHASE.CAUGHT) { dismissCatch(state); return; }
    if (state.phase === PHASE.REEL) { setReeling(state, true); return; }
    if (state.phase === PHASE.AIM) { setAim(state, x); beginCharge(state); }
  }

  function pressUp() {
    if (!pressHeld) return;
    pressHeld = false;
    if (state.phase === PHASE.CHARGE) releaseCast(state);
    setReeling(state, false);
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    if (state.phase === PHASE.AIM || state.phase === PHASE.CHARGE) setAim(state, p.x);
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const p = toGame(event);
    if (event.button === 2) { cancelCast(state); return; }
    pressDown(p.x, p.y);
  });
  canvas.addEventListener('pointerup', () => pressUp());
  canvas.addEventListener('pointercancel', () => pressUp());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    hooks.onGesture();
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      pressDown(state.aimX, VIEW.waterY);
    } else if (key === 'arrowleft' || key === 'a') {
      setAim(state, state.aimX - 36);
    } else if (key === 'arrowright' || key === 'd') {
      setAim(state, state.aimX + 36);
    } else if (key === 'l' || key === 'b') {
      if (state.overlay !== 'dayend') toggleOverlay(state, 'ledger');
    } else if (key === 'h') {
      if (state.overlay !== 'dayend') toggleOverlay(state, 'help');
    } else if (key === 'm') {
      hooks.onMuteToggle();
    } else if (key === 'p') {
      state.paused = !state.paused;
    } else if (key === 'x') {
      cancelCast(state);
    } else if (key === 'escape') {
      if (state.overlay && state.overlay !== 'dayend') state.overlay = null;
      else if (state.paused) state.paused = false;
    }
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') pressUp();
  });
  window.addEventListener('blur', () => pressUp());
}
