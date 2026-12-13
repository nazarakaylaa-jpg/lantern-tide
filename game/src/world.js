// world.js — the simulation: lagoon state, fish, the cast/bite/reel
// state machine, the day clock, the ledger and the shop rules.
// Rendering lives in render.js and only reads this state; input lives in
// main.js and only calls the verbs exported here (beginCharge, releaseCast,
// strike, setReeling, buyGear, sellCatch, nextDay...).

import { VIEW, DAY, CAST, BITE, REEL, RARITY, SHOP, shopTier, nextTier } from './config.js';
import { Rng, clamp, lerp } from './rng.js';
import { SPECIES, rollSpecies, rollCatch, speciesById } from './species.js';

export const PHASE = {
  AIM: 'aim', CHARGE: 'charge', CAST: 'cast', WAIT: 'wait',
  BITE: 'bite', REEL: 'reel', CAUGHT: 'caught', MESSAGE: 'message',
};

let fishSeq = 0;

function makeSwimmer(rng, species) {
  const depth01 = rng.range(species.band[0], species.band[1]);
  const dir = rng.chance(0.5) ? 1 : -1;
  return {
    id: ++fishSeq,
    species,
    x: rng.range(430, 1220),
    y: VIEW.waterY + 40 + depth01 * (VIEW.bedY - VIEW.waterY - 90),
    homeY: 0,
    dir,
    speed: species.speed * rng.range(0.75, 1.2),
    phase: rng.range(0, Math.PI * 2),
    scale: rng.range(0.8, 1.15),
    mood: 'swim', // swim | curious | nibble | hooked | flee
    turnTimer: rng.range(3, 9),
  };
}

export function createWorld(seed) {
  const rng = new Rng(seed);
  const state = {
    rng,
    seed,
    time: 0,
    phase: PHASE.AIM,
    paused: false,
    overlay: null, // null | 'ledger' | 'dayend' | 'help'
    day: 1,
    dayLeft: DAY.seconds,
    target: DAY.firstTarget,
    coins: DAY.startCoins,
    earnedToday: 0,
    catches: [],        // today's ledger rows (unsold + sold flagged)
    totalCaught: 0,
    bestKg: 0,
    seenSpecies: new Set(),
    newToday: [],
    gear: { bait: 0, rod: 0, line: 0 },
    aimX: 860,
    charge: 0,
    chargeDir: 1,
    bobber: null,       // {x, y, vx, vy, landed, splash}
    biteTimer: 0,
    biteWindow: 0,
    nibbleAt: 0,
    hooked: null,       // swimmer currently on the line
    tension: 0,
    reelDistance: 100,  // 100 = far, 0 = at the pier
    slackTime: 0,
    strainTime: 0,
    reeling: false,
    struggle: 0,        // -1..1 surge signal, drives tension + visuals
    lastCatch: null,
    message: '',
    messageTimer: 0,
    toast: '',
    toastTimer: 0,
    ripples: [],
    bubbles: [],
    particles: [],
    events: [],         // sound cues drained by main.js each frame
    fish: [],
    dayOver: false,
    targetMet: false,
  };
  stockLagoon(state);
  seedBubbles(state);
  return state;
}

export function stockLagoon(state) {
  state.fish = [];
  // A believable spread: mostly common, a few prizes deep down.
  const plan = [
    'dusk-minnow', 'dusk-minnow', 'copper-sprat', 'copper-sprat',
    'reed-perch', 'reed-perch', 'lantern-goby', 'violet-darter',
    'brine-rascal', 'moonlit-koi', 'abyss-lanternfish', 'coral-ember',
    'storm-marlin', 'gilded-sturgeon',
  ];
  for (const id of plan) state.fish.push(makeSwimmer(state.rng, speciesById(id)));
  for (const f of state.fish) f.homeY = f.y;
}

function seedBubbles(state) {
  state.bubbles = [];
  for (let i = 0; i < 42; i++) {
    state.bubbles.push({
      x: state.rng.range(390, 1260),
      y: state.rng.range(VIEW.waterY + 30, VIEW.bedY),
      r: state.rng.range(1.5, 4.5),
      speed: state.rng.range(9, 26),
      wobble: state.rng.range(0, Math.PI * 2),
    });
  }
}

function emit(state, cue) {
  state.events.push(cue);
}

export function drainEvents(state) {
  const out = state.events;
  state.events = [];
  return out;
}

function toast(state, text) {
  state.toast = text;
  state.toastTimer = 2.6;
}

function showMessage(state, text, seconds = 1.8) {
  state.message = text;
  state.messageTimer = seconds;
  state.phase = PHASE.MESSAGE;
}

// ---- verbs called by input -------------------------------------------------

export function setAim(state, x) {
  state.aimX = clamp(x, VIEW.castMinX, VIEW.castMaxX);
}

export function beginCharge(state) {
  if (state.phase !== PHASE.AIM || state.overlay || state.paused) return false;
  state.phase = PHASE.CHARGE;
  state.charge = 0;
  state.chargeDir = 1;
  return true;
}

export function releaseCast(state) {
  if (state.phase !== PHASE.CHARGE) return false;
  const power = 0.25 + state.charge * 0.75;
  const targetX = clamp(
    VIEW.rodTipX + (state.aimX - VIEW.rodTipX) * power,
    VIEW.castMinX - 40, VIEW.castMaxX,
  );
  state.bobber = {
    x: VIEW.rodTipX, y: VIEW.rodTipY,
    fromX: VIEW.rodTipX, fromY: VIEW.rodTipY,
    toX: targetX, toY: VIEW.waterY + 4,
    t: 0, landed: false, dip: 0,
  };
  state.phase = PHASE.CAST;
  emit(state, 'cast');
  return true;
}

export function cancelCast(state) {
  // Reel the bobber back in without a fish (right-click / X while waiting).
  if (state.phase !== PHASE.WAIT && state.phase !== PHASE.BITE) return false;
  for (const f of state.fish) {
    if (f.mood === 'curious' || f.mood === 'nibble') f.mood = 'flee';
  }
  state.bobber = null;
  state.phase = PHASE.AIM;
  emit(state, 'retrieve');
  return true;
}

export function strike(state) {
  if (state.phase !== PHASE.BITE) return false;
  const fish = state.hooked;
  if (!fish) return false;
  fish.mood = 'hooked';
  state.phase = PHASE.REEL;
  state.tension = 52;
  state.reelDistance = clamp((fish.x - VIEW.dockRight) / 8.2, 34, 100);
  state.slackTime = 0;
  state.strainTime = 0;
  emit(state, 'hook');
  addSplash(state, fish.x, VIEW.waterY + 6, 16);
  return true;
}

export function setReeling(state, held) {
  state.reeling = held;
}

export function dismissCatch(state) {
  if (state.phase !== PHASE.CAUGHT) return false;
  state.phase = PHASE.AIM;
  state.lastCatch = null;
  return true;
}

export function toggleOverlay(state, name) {
  state.overlay = state.overlay === name ? null : name;
  if (state.overlay) emit(state, 'page');
  return state.overlay;
}

export function sellCatch(state) {
  const unsold = state.catches.filter((c) => !c.sold);
  if (unsold.length === 0) { toast(state, 'Nothing to sell — the ledger is empty.'); return 0; }
  const sum = unsold.reduce((a, c) => a + c.value, 0);
  for (const c of unsold) c.sold = true;
  state.coins += sum;
  state.earnedToday += sum;
  toast(state, `Sold ${unsold.length} fish for ${sum} coins.`);
  emit(state, 'coins');
  return sum;
}

export function buyGear(state, trackId) {
  const next = nextTier(state, trackId);
  if (!next) { toast(state, 'Already the finest the shop stocks.'); return false; }
  if (state.coins < next.price) {
    toast(state, `Need ${next.price} coins — sell the catch first.`);
    emit(state, 'denied');
    return false;
  }
  state.coins -= next.price;
  state.gear[trackId] += 1;
  toast(state, `Bought ${next.name}.`);
  emit(state, 'buy');
  return true;
}

export function unsoldValue(state) {
  return state.catches.filter((c) => !c.sold).reduce((a, c) => a + c.value, 0);
}

export function nextDay(state) {
  state.day += 1;
  state.dayLeft = DAY.seconds;
  state.target = Math.round(state.target * DAY.targetGrowth);
  state.earnedToday = 0;
  state.catches = state.catches.filter((c) => !c.sold);
  state.newToday = [];
  state.dayOver = false;
  state.overlay = null;
  state.phase = PHASE.AIM;
  state.bobber = null;
  state.hooked = null;
  stockLagoon(state);
  toast(state, `Day ${state.day}: the lanterns are lit again.`);
  emit(state, 'day');
}

// ---- simulation step --------------------------------------------------------

export function update(state, dt) {
  if (state.paused) return;
  state.time += dt;
  if (state.toastTimer > 0) state.toastTimer -= dt;
  updateAmbient(state, dt);
  updateFish(state, dt);

  if (state.overlay === 'dayend') return;
  if (!state.dayOver && state.phase !== PHASE.CAUGHT) {
    state.dayLeft -= dt;
    if (state.dayLeft <= 0) {
      state.dayLeft = 0;
      endDay(state);
      return;
    }
  }

  switch (state.phase) {
    case PHASE.CHARGE: updateCharge(state, dt); break;
    case PHASE.CAST: updateCast(state, dt); break;
    case PHASE.WAIT: updateWait(state, dt); break;
    case PHASE.BITE: updateBite(state, dt); break;
    case PHASE.REEL: updateReel(state, dt); break;
    case PHASE.MESSAGE:
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.phase = PHASE.AIM;
      break;
    default: break;
  }
}

function endDay(state) {
  state.dayOver = true;
  state.targetMet = state.earnedToday + unsoldValue(state) >= state.target;
  state.overlay = 'dayend';
  state.bobber = null;
  state.hooked = null;
  emit(state, state.targetMet ? 'fanfare' : 'dusk');
}

function updateCharge(state, dt) {
  state.charge += (dt / CAST.chargeSeconds) * state.chargeDir;
  if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
  if (state.charge <= 0 && state.chargeDir < 0) { state.charge = 0; state.chargeDir = 1; }
}

function updateCast(state, dt) {
  const b = state.bobber;
  b.t += dt / CAST.arcSeconds;
  if (b.t >= 1) {
    b.x = b.toX; b.y = b.toY; b.landed = true;
    state.phase = PHASE.WAIT;
    const bait = shopTier(state, 'bait');
    state.biteTimer = state.rng.range(BITE.waitSeconds[0], BITE.waitSeconds[1]) * bait.waitMul;
    state.nibbleAt = state.biteTimer * state.rng.range(0.35, 0.7);
    addRipple(state, b.x, 46);
    addSplash(state, b.x, VIEW.waterY + 4, 8);
    emit(state, 'splash');
    attractFish(state);
    return;
  }
  const t = b.t;
  b.x = lerp(b.fromX, b.toX, t);
  b.y = lerp(b.fromY, b.toY, t) - Math.sin(t * Math.PI) * CAST.arcHeight;
}

// The fish that will bite is decided when the bobber lands: a species roll
// (bait + cast depth matter), then the nearest swimmer of that kind — or a
// fresh arrival if none is near — turns curious and swims to the bait.
function attractFish(state) {
  const bait = shopTier(state, 'bait');
  const castDepth01 = clamp((state.bobber.x - VIEW.castMinX) / (VIEW.castMaxX - VIEW.castMinX), 0, 1);
  const species = rollSpecies(state.rng, RARITY, bait.rarityBonus, castDepth01);
  let best = null;
  let bestDist = Infinity;
  for (const f of state.fish) {
    if (f.species.id !== species.id || f.mood === 'hooked') continue;
    const d = Math.abs(f.x - state.bobber.x);
    if (d < bestDist) { bestDist = d; best = f; }
  }
  if (!best) {
    best = makeSwimmer(state.rng, species);
    best.x = clamp(state.bobber.x + state.rng.range(-320, 320), 440, 1240);
    best.homeY = best.y;
    state.fish.push(best);
  }
  best.mood = 'curious';
  state.hooked = best;
}

function updateWait(state, dt) {
  const b = state.bobber;
  if (b) b.dip = Math.max(0, b.dip - dt * 3);
  state.biteTimer -= dt;
  if (state.nibbleAt > 0 && state.biteTimer <= state.nibbleAt) {
    state.nibbleAt = 0;
    if (b) { b.dip = 1; addRipple(state, b.x, 26); }
    if (state.hooked) state.hooked.mood = 'nibble';
    emit(state, 'nibble');
  }
  if (state.biteTimer <= 0 && state.hooked) {
    state.phase = PHASE.BITE;
    state.biteWindow = BITE.windowSeconds;
    if (b) { b.dip = 2.2; addRipple(state, b.x, 60); addSplash(state, b.x, VIEW.waterY + 4, 6); }
    emit(state, 'bite');
  }
}

function updateBite(state, dt) {
  state.biteWindow -= dt;
  if (state.bobber) state.bobber.dip = 2.2;
  if (state.biteWindow <= 0) {
    if (state.hooked) state.hooked.mood = 'flee';
    state.hooked = null;
    state.bobber = null;
    emit(state, 'escape');
    showMessage(state, 'It spat the hook… cast again.');
  }
}

export function tensionZone(state) {
  const rod = shopTier(state, 'rod');
  const line = shopTier(state, 'line');
  return {
    low: REEL.greenLow - rod.greenPad * 0.6,
    high: REEL.greenHigh + rod.greenPad,
    snap: REEL.snapAt + line.snapBonus,
  };
}

function updateReel(state, dt) {
  const fish = state.hooked;
  if (!fish) { state.phase = PHASE.AIM; return; }
  const rod = shopTier(state, 'rod');
  const line = shopTier(state, 'line');
  const zone = tensionZone(state);

  // The fish surges in pulses; bigger species surge harder and oftener.
  const surge = Math.sin(state.time * (1.6 + fish.species.fight * 0.55) + fish.phase);
  state.struggle = surge;
  const surgePush = Math.max(0, surge) * REEL.struggleBase * fish.species.fight;

  if (state.reeling) {
    state.tension += (REEL.holdRise * line.riseMul + surgePush) * dt;
  } else {
    state.tension += (surgePush * 0.55 - REEL.releaseFall) * dt;
  }
  state.tension = clamp(state.tension, 0, zone.snap + 6);

  const inGreen = state.tension >= zone.low && state.tension <= zone.high;
  if (state.reeling && inGreen) {
    state.reelDistance -= REEL.progressRate * rod.progressMul * dt;
    if (state.rng.chance(dt * 7)) emit(state, 'reelclick');
  } else if (!state.reeling && state.tension < zone.low) {
    state.reelDistance += 2.2 * dt; // it takes line back while slack
  }
  state.reelDistance = clamp(state.reelDistance, 0, 112);

  state.slackTime = state.tension < zone.low - 14 ? state.slackTime + dt : 0;
  state.strainTime = state.tension > zone.snap - 4 ? state.strainTime + dt : 0;

  // Position the hooked fish on the line between pier and open water.
  const farX = VIEW.castMaxX - 60;
  fish.x = lerp(VIEW.dockRight + 46, farX, state.reelDistance / 100);
  const depth01 = (fish.species.band[0] + fish.species.band[1]) / 2;
  const baseY = VIEW.waterY + 46 + depth01 * 300;
  fish.y = baseY + Math.sin(state.time * 3.1 + fish.phase) * 16 - (100 - state.reelDistance) * 0.55;
  fish.dir = -1;
  if (state.rng.chance(dt * 3)) addSplash(state, fish.x, VIEW.waterY + 5, 3);

  if (state.strainTime >= REEL.strainSnapSeconds) {
    fish.mood = 'flee';
    state.hooked = null;
    state.bobber = null;
    emit(state, 'snap');
    showMessage(state, 'The line snapped! Ease off in the red.');
    return;
  }
  if (state.slackTime >= REEL.slackEscapeSeconds || state.reelDistance >= 112) {
    fish.mood = 'flee';
    state.hooked = null;
    state.bobber = null;
    emit(state, 'escape');
    showMessage(state, 'Too much slack — it shook free.');
    return;
  }
  if (state.reelDistance <= 0) landFish(state, fish);
}

function landFish(state, fish) {
  const caught = rollCatch(state.rng, fish.species);
  caught.sold = false;
  caught.day = state.day;
  state.catches.push(caught);
  state.totalCaught += 1;
  state.bestKg = Math.max(state.bestKg, caught.kg);
  if (!state.seenSpecies.has(caught.speciesId)) {
    state.seenSpecies.add(caught.speciesId);
    state.newToday.push(caught.name);
    caught.isNew = true;
  }
  state.lastCatch = { ...caught, species: fish.species };
  state.fish = state.fish.filter((f) => f !== fish);
  // A replacement swims in so the lagoon never empties.
  const repl = makeSwimmer(state.rng, state.rng.pick(SPECIES.slice(0, 9)));
  repl.homeY = repl.y;
  state.fish.push(repl);
  state.hooked = null;
  state.bobber = null;
  state.phase = PHASE.CAUGHT;
  addSplash(state, VIEW.dockRight + 40, VIEW.waterY + 4, 22);
  emit(state, caught.rarity === 'legendary' || caught.rarity === 'epic' ? 'fanfare' : 'catch');
}

function updateFish(state, dt) {
  const b = state.bobber;
  for (const f of state.fish) {
    f.phase += dt * (2.2 + f.speed / 40);
    if (f.mood === 'hooked') continue;
    if ((f.mood === 'curious' || f.mood === 'nibble') && b && b.landed) {
      const tx = b.x - 26;
      const ty = VIEW.waterY + CAST.bobberSink + 14;
      const dx = tx - f.x;
      const dy = ty - f.y;
      const dist = Math.hypot(dx, dy) || 1;
      const sp = f.mood === 'nibble' ? 26 : BITE.approachSpeed;
      if (dist > 8) {
        f.x += (dx / dist) * Math.min(sp * dt, dist);
        f.y += (dy / dist) * Math.min(sp * dt, dist);
      }
      f.dir = dx >= 0 ? 1 : -1;
      continue;
    }
    if (f.mood === 'flee') {
      f.x += f.dir * 190 * dt;
      f.y += (f.homeY - f.y) * dt * 1.4;
      if (f.x < 410 || f.x > 1252) { f.mood = 'swim'; f.dir *= -1; }
      continue;
    }
    f.turnTimer -= dt;
    if (f.turnTimer <= 0) {
      f.turnTimer = state.rng.range(3.5, 9);
      if (state.rng.chance(0.55)) f.dir *= -1;
      f.homeY = clamp(f.homeY + state.rng.range(-46, 46), VIEW.waterY + 56, VIEW.bedY - 60);
    }
    f.x += f.dir * f.speed * dt;
    f.y += (f.homeY + Math.sin(f.phase * 0.7) * 9 - f.y) * dt * 1.6;
    if (f.x < 428) { f.x = 428; f.dir = 1; }
    if (f.x > 1246) { f.x = 1246; f.dir = -1; }
  }
}

function updateAmbient(state, dt) {
  for (const r of state.ripples) { r.r += dt * 46; r.alpha -= dt * 0.55; }
  state.ripples = state.ripples.filter((r) => r.alpha > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < VIEW.waterY + 26);
  for (const bub of state.bubbles) {
    bub.y -= bub.speed * dt;
    bub.wobble += dt * 2;
    if (bub.y < VIEW.waterY + 16) {
      bub.y = VIEW.bedY - state.rng.range(0, 60);
      bub.x = state.rng.range(400, 1256);
    }
  }
}

export function addRipple(state, x, r) {
  state.ripples.push({ x, y: VIEW.waterY + 5, r: r * 0.35, maxR: r, alpha: 0.75 });
}

export function addSplash(state, x, y, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + state.rng.range(-12, 12), y,
      vx: state.rng.range(-70, 70), vy: state.rng.range(-190, -60),
      r: state.rng.range(1.6, 3.6), life: state.rng.range(0.35, 0.8),
    });
  }
}

export function instructionFor(state) {
  if (state.overlay === 'ledger') return 'Ledger & shop — click SELL ALL or a gear card · L / Esc to close';
  if (state.overlay === 'help') return 'Esc to close help';
  if (state.paused) return 'Paused — P to resume';
  switch (state.phase) {
    case PHASE.AIM: return 'Move mouse to aim · HOLD Space / mouse to charge the cast';
    case PHASE.CHARGE: return 'Release to cast — farther water, deeper fish';
    case PHASE.CAST: return 'The bobber flies…';
    case PHASE.WAIT: return 'Wait for the bite…  (X reels in, L opens the ledger)';
    case PHASE.BITE: return 'BITE! Click or press Space NOW!';
    case PHASE.REEL: return 'HOLD to reel — keep tension in the GREEN, ease off in the red';
    case PHASE.CAUGHT: return 'Click / Space to keep fishing · L for ledger & shop';
    default: return '';
  }
}

export { SHOP };
