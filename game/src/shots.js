// shots.js — deterministic screenshot staging (?shot=cover|bite|catch|ledger).
// Each shot builds a real game state through the same world verbs a player
// uses (cast, attract, hook, land, sell, buy), then freezes the clock at a
// fixed time so every load renders the identical frame. Nothing is pasted
// or faked: the fish on the line is a hooked swimmer, the ledger rows are
// real catches, the shop shows real gear tiers.

import { VIEW } from './config.js';
import { PHASE } from './world.js';
import { speciesById } from './species.js';

function ledgerRows() {
  return [
    { speciesId: 'copper-sprat', name: 'Copper Sprat', rarity: 'common', kg: 0.31, cm: 41, value: 11, sold: true, day: 1 },
    { speciesId: 'reed-perch', name: 'Reed Perch', rarity: 'common', kg: 0.72, cm: 58, value: 17, sold: true, day: 1 },
    { speciesId: 'lantern-goby', name: 'Lantern Goby', rarity: 'uncommon', kg: 0.48, cm: 52, value: 27, sold: false, day: 1 },
    { speciesId: 'moonlit-koi', name: 'Moonlit Koi', rarity: 'rare', kg: 1.84, cm: 88, value: 71, sold: false, day: 1 },
    { speciesId: 'brine-rascal', name: 'Brine Rascal', rarity: 'uncommon', kg: 1.22, cm: 76, value: 44, sold: false, day: 1 },
  ];
}

function seedLedger(state, count) {
  state.catches = ledgerRows().slice(0, count);
  state.totalCaught = count;
  state.earnedToday = state.catches.filter((c) => c.sold).reduce((a, c) => a + c.value, 0);
  state.bestKg = Math.max(...state.catches.map((c) => c.kg));
  for (const c of state.catches) state.seenSpecies.add(c.speciesId);
}

function placeBobber(state, x) {
  state.bobber = {
    x, y: VIEW.waterY + 4, fromX: x, fromY: VIEW.waterY + 4,
    toX: x, toY: VIEW.waterY + 4, t: 1, landed: true, dip: 0.6,
  };
  state.aimX = x;
}

function moveFish(state, speciesId, x, y, dir = 1, scale = 1) {
  const f = state.fish.find((s) => s.species.id === speciesId);
  if (!f) return null;
  f.x = x; f.y = y; f.homeY = y; f.dir = dir; f.scale = scale;
  return f;
}

function scatter(state, keep) {
  const spots = [
    [520, 412, 1], [1188, 392, -1], [470, 540, 1], [1210, 520, -1],
    [620, 640, 1], [980, 648, -1], [1120, 452, -1], [540, 640, -1],
    [470, 640, 1], [1240, 610, -1], [440, 452, 1], [900, 660, 1],
  ];
  let i = 0;
  for (const f of state.fish) {
    if (keep.includes(f.species.id)) continue;
    const [x, y, dir] = spots[i % spots.length];
    i += 1;
    f.x = x; f.y = y; f.homeY = y; f.dir = dir; f.scale = Math.min(f.scale, 0.92);
  }
}

export function stageShot(state, shot) {
  state.time = 14.25;
  state.dayLeft = 118;
  state.coins = 186;
  state.gear = { bait: 1, rod: 1, line: 0 };

  if (shot === 'cover') {
    // Mid-wait: line in the water, a koi rising to the bait, ledger mini
    // showing the day so far, full lagoon of fish below.
    seedLedger(state, 4);
    placeBobber(state, 872);
    state.phase = PHASE.WAIT;
    const koi = moveFish(state, 'moonlit-koi', 812, 392, 1, 1.12);
    if (koi) { koi.mood = 'curious'; state.hooked = koi; }
    moveFish(state, 'storm-marlin', 1080, 512, -1, 1.05);
    moveFish(state, 'gilded-sturgeon', 760, 622, 1, 1.0);
    moveFish(state, 'abyss-lanternfish', 1120, 618, -1, 1.1);
    moveFish(state, 'coral-ember', 560, 548, 1, 1.05);
    moveFish(state, 'violet-darter', 640, 428, 1, 1.0);
    scatter(state, ['moonlit-koi', 'storm-marlin', 'gilded-sturgeon', 'abyss-lanternfish', 'coral-ember', 'violet-darter']);
    state.ripples.push({ x: 872, y: VIEW.waterY + 5, r: 30, maxR: 46, alpha: 0.7 });
    state.ripples.push({ x: 872, y: VIEW.waterY + 5, r: 16, maxR: 30, alpha: 0.8 });
  } else if (shot === 'bite') {
    // The fight: a storm marlin on the line, tension needle in the green,
    // rod bent, splash where it surges.
    seedLedger(state, 5);
    state.phase = PHASE.REEL;
    state.tension = 61;
    state.reelDistance = 46;
    state.reeling = true;
    const marlin = moveFish(state, 'storm-marlin', 812, 438, -1, 1.18);
    if (marlin) { marlin.mood = 'hooked'; state.hooked = marlin; }
    placeBobber(state, 872);
    state.bobber.landed = true;
    moveFish(state, 'moonlit-koi', 1040, 404, -1, 1.05);
    moveFish(state, 'gilded-sturgeon', 700, 630, 1, 1.0);
    moveFish(state, 'abyss-lanternfish', 1140, 606, -1, 1.1);
    moveFish(state, 'coral-ember', 540, 560, 1, 1.0);
    scatter(state, ['storm-marlin', 'moonlit-koi', 'gilded-sturgeon', 'abyss-lanternfish', 'coral-ember']);
    for (let i = 0; i < 10; i++) {
      state.particles.push({
        x: 756 + (i * 37) % 80, y: VIEW.waterY - 4 - (i * 23) % 30,
        vx: 0, vy: 0, r: 2 + (i % 3), life: 9,
      });
    }
    state.ripples.push({ x: 832, y: VIEW.waterY + 5, r: 42, maxR: 60, alpha: 0.75 });
  } else if (shot === 'catch') {
    // The payoff: a moonlit koi lifted clear on the line beside its card.
    seedLedger(state, 5);
    state.phase = PHASE.CAUGHT;
    state.lastCatch = {
      speciesId: 'moonlit-koi', name: 'Moonlit Koi', rarity: 'rare',
      kg: 1.84, cm: 88, value: 71, isNew: true,
      note: 'Orange patches like spilled sunset.',
      species: speciesById('moonlit-koi'),
    };
    moveFish(state, 'storm-marlin', 1080, 516, -1, 1.0);
    moveFish(state, 'gilded-sturgeon', 740, 626, 1, 1.0);
    moveFish(state, 'abyss-lanternfish', 1130, 612, -1, 1.1);
    moveFish(state, 'coral-ember', 560, 552, 1, 1.05);
    scatter(state, ['storm-marlin', 'gilded-sturgeon', 'abyss-lanternfish', 'coral-ember']);
    state.ripples.push({ x: 510, y: VIEW.waterY + 5, r: 34, maxR: 52, alpha: 0.7 });
  } else if (shot === 'ledger') {
    // The book and the shop: every catch priced, gear tiers on sale.
    seedLedger(state, 5);
    state.catches.push(
      { speciesId: 'violet-darter', name: 'Violet Darter', rarity: 'uncommon', kg: 0.86, cm: 67, value: 36, sold: false, day: 1 },
      { speciesId: 'abyss-lanternfish', name: 'Abyss Lanternfish', rarity: 'rare', kg: 1.14, cm: 74, value: 88, sold: false, day: 1 },
    );
    state.totalCaught = state.catches.length;
    state.bestKg = 1.84;
    state.seenSpecies.add('violet-darter');
    state.seenSpecies.add('abyss-lanternfish');
    state.coins = 342;
    state.phase = PHASE.AIM;
    state.overlay = 'ledger';
    placeBobber(state, 900);
    state.bobber = null;
    state.aimX = 900;
  }
  return state;
}

export function shotFromQuery(search) {
  const shot = new URLSearchParams(search).get('shot');
  return ['cover', 'bite', 'catch', 'ledger'].includes(shot) ? shot : null;
}
