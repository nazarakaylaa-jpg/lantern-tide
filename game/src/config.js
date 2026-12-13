// config.js — every tunable number for Lantern Tide in one place.
// The renderer and the simulation both read from here so the picture on
// screen and the rules underneath it can never drift apart.

export const VIEW = {
  width: 1280,
  height: 720,
  waterY: 302,          // the surface line: sky above, cross-section below
  dockRight: 372,       // end of the wooden pier
  dockY: 300,
  anglerX: 296,
  anglerY: 300,
  rodTipX: 448,
  rodTipY: 196,
  castMinX: 500,
  castMaxX: 1196,
  bedY: 700,            // sandy floor of the lagoon
};

export const DAY = {
  seconds: 180,         // one dusk of fishing
  firstTarget: 220,     // coins of sold catch to make the day
  targetGrowth: 1.45,   // each new day asks this much more
  startCoins: 40,
};

export const CAST = {
  chargeSeconds: 1.15,  // hold this long for a full-power cast
  arcSeconds: 0.85,     // bobber flight time
  arcHeight: 150,
  bobberSink: 26,       // how deep the bait hangs under the bobber
};

export const BITE = {
  approachSpeed: 92,    // px/s a curious fish swims toward the bait
  nibbleSeconds: [0.7, 1.6],
  waitSeconds: [1.2, 4.2],
  windowSeconds: 0.85,  // time to click after the "!" before it spits the hook
  spookRadius: 54,      // reeling the bobber in scares fish inside this ring
};

export const REEL = {
  greenLow: 38,         // tension meter: below this the line is slack
  greenHigh: 78,        // above this the line is straining
  snapAt: 100,
  slackEscapeSeconds: 2.4,
  strainSnapSeconds: 0.9,
  holdRise: 46,         // tension gained per second while holding
  releaseFall: 58,      // tension shed per second while letting go
  progressRate: 15.5,   // distance closed per second inside the green
  struggleBase: 13,     // fish adds this much tension when it surges
};

export const RARITY = {
  common:    { label: 'Common',    color: '#b8c7d9', stars: 1, weight: 46 },
  uncommon:  { label: 'Uncommon',  color: '#7fe0a8', stars: 2, weight: 27 },
  rare:      { label: 'Rare',      color: '#5ec8ff', stars: 3, weight: 15 },
  epic:      { label: 'Epic',      color: '#c792ff', stars: 4, weight: 8 },
  legendary: { label: 'Legendary', color: '#ffd34d', stars: 5, weight: 4 },
};

// Shop stock. Each track has three tiers; tier 0 is what you start with.
// Effects are read live by world.js: bait shortens the wait and lifts the
// rarity roll, rod widens the green tension zone, line raises the snap
// threshold and slows tension build-up.
export const SHOP = [
  {
    id: 'bait', name: 'Bait', icon: 'bait',
    tiers: [
      { name: 'Bread Crumb', price: 0,   waitMul: 1.0,  rarityBonus: 0,    blurb: 'The lagoon tolerates it.' },
      { name: 'Glow Shrimp', price: 90,  waitMul: 0.68, rarityBonus: 0.10, blurb: 'Bites come sooner, rarer fish notice.' },
      { name: 'Moon Moth Lure', price: 240, waitMul: 0.45, rarityBonus: 0.24, blurb: 'It hums. Deep fish rise for it.' },
    ],
  },
  {
    id: 'rod', name: 'Rod', icon: 'rod',
    tiers: [
      { name: 'Bamboo Pole', price: 0,   greenPad: 0,  progressMul: 1.0,  blurb: 'Bends like a reed in wind.' },
      { name: 'Cedar Spinner', price: 120, greenPad: 7,  progressMul: 1.22, blurb: 'A wider green zone, faster retrieve.' },
      { name: 'Lanternwood Rod', price: 320, greenPad: 14, progressMul: 1.5,  blurb: 'Carved from pier timber. Forgiving.' },
    ],
  },
  {
    id: 'line', name: 'Line', icon: 'line',
    tiers: [
      { name: 'Twine', price: 0,   snapBonus: 0,  riseMul: 1.0,  blurb: 'Honest string. Snaps honestly.' },
      { name: 'Silk Braid', price: 80,  snapBonus: 10, riseMul: 0.85, blurb: 'Tension builds slower, holds longer.' },
      { name: 'Star-Silk Line', price: 260, snapBonus: 22, riseMul: 0.68, blurb: 'Nearly sings instead of snapping.' },
    ],
  },
];

export const PALETTE = {
  ink: '#241a3d',
  parchment: '#f7ead2',
  parchmentDim: '#e3d0ac',
  brass: '#d9a441',
  brassBright: '#ffd34d',
  teal: '#1d7a8c',
  deepTeal: '#0d3d5c',
  coral: '#ff7a59',
  good: '#57d977',
  warn: '#ffb84d',
  bad: '#ff5d5d',
};

export function shopTier(state, trackId) {
  const track = SHOP.find((t) => t.id === trackId);
  return track.tiers[state.gear[trackId]];
}

export function nextTier(state, trackId) {
  const track = SHOP.find((t) => t.id === trackId);
  const next = state.gear[trackId] + 1;
  return next < track.tiers.length ? track.tiers[next] : null;
}
