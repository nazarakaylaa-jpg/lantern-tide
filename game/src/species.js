// species.js — the twelve original fish of Lantern Lagoon.
// Each species carries its own silhouette numbers (length, depth of body,
// tail shape), a two-tone palette, a pattern the renderer paints, the
// depth band it swims in, how hard it fights on the line, and what the
// ledger pays for it. Nothing here is borrowed from a commercial game:
// names, shapes and colours were invented for this lagoon.

export const SPECIES = [
  {
    id: 'dusk-minnow', name: 'Dusk Minnow', rarity: 'common',
    body: '#9fc6d8', belly: '#e8f3f0', fin: '#6fa8bd', pattern: 'plain',
    length: 44, depth: 0.34, tail: 'fork', band: [0.08, 0.3],
    weightKg: [0.08, 0.3], baseValue: 6, fight: 0.55, speed: 46,
    note: 'Arrives with the first lantern light.',
  },
  {
    id: 'copper-sprat', name: 'Copper Sprat', rarity: 'common',
    body: '#d9905a', belly: '#f6ddba', fin: '#b56c3a', pattern: 'stripe',
    length: 52, depth: 0.36, tail: 'fork', band: [0.1, 0.38],
    weightKg: [0.12, 0.45], baseValue: 9, fight: 0.65, speed: 54,
    note: 'Scales the colour of old coins.',
  },
  {
    id: 'reed-perch', name: 'Reed Perch', rarity: 'common',
    body: '#7fae6d', belly: '#e6efc8', fin: '#577d49', pattern: 'bars',
    length: 66, depth: 0.48, tail: 'round', band: [0.25, 0.55],
    weightKg: [0.3, 0.9], baseValue: 14, fight: 0.8, speed: 40,
    note: 'Hides vertical in the eelgrass.',
  },
  {
    id: 'lantern-goby', name: 'Lantern Goby', rarity: 'uncommon',
    body: '#e8b64c', belly: '#fdf0c4', fin: '#c98f2e', pattern: 'spots',
    length: 58, depth: 0.42, tail: 'round', band: [0.45, 0.75],
    weightKg: [0.2, 0.7], baseValue: 22, fight: 0.85, speed: 38,
    note: 'Its spots glow when the pier lamps do.',
  },
  {
    id: 'violet-darter', name: 'Violet Darter', rarity: 'uncommon',
    body: '#8a6fd6', belly: '#d9cffb', fin: '#6448b3', pattern: 'stripe',
    length: 72, depth: 0.32, tail: 'sickle', band: [0.2, 0.5],
    weightKg: [0.35, 1.1], baseValue: 30, fight: 1.05, speed: 72,
    note: 'Darts first, thinks later.',
  },
  {
    id: 'brine-rascal', name: 'Brine Rascal', rarity: 'uncommon',
    body: '#4fa8a0', belly: '#d2f0e6', fin: '#33756e', pattern: 'bars',
    length: 84, depth: 0.44, tail: 'fork', band: [0.35, 0.65],
    weightKg: [0.6, 1.8], baseValue: 38, fight: 1.15, speed: 58,
    note: 'Steals bait for the sport of it.',
  },
  {
    id: 'moonlit-koi', name: 'Moonlit Koi', rarity: 'rare',
    body: '#f2e7da', belly: '#ffffff', fin: '#e07856', pattern: 'blotch',
    length: 96, depth: 0.46, tail: 'veil', band: [0.15, 0.45],
    weightKg: [0.9, 2.6], baseValue: 64, fight: 1.1, speed: 42,
    note: 'Orange patches like spilled sunset.',
  },
  {
    id: 'abyss-lanternfish', name: 'Abyss Lanternfish', rarity: 'rare',
    body: '#2e4a7a', belly: '#7fa8d8', fin: '#1d3257', pattern: 'glowdots',
    length: 78, depth: 0.5, tail: 'round', band: [0.65, 0.92],
    weightKg: [0.5, 1.6], baseValue: 78, fight: 1.25, speed: 44,
    note: 'Carries its own small harbour light.',
  },
  {
    id: 'coral-ember', name: 'Coral Ember', rarity: 'rare',
    body: '#ff7a59', belly: '#ffd9b8', fin: '#d84f35', pattern: 'spots',
    length: 88, depth: 0.52, tail: 'veil', band: [0.5, 0.8],
    weightKg: [0.8, 2.2], baseValue: 92, fight: 1.35, speed: 50,
    note: 'Warm to the touch, or so the ledger claims.',
  },
  {
    id: 'storm-marlin', name: 'Storm Marlin', rarity: 'epic',
    body: '#3a6ea8', belly: '#cfe6f7', fin: '#274b78', pattern: 'stripe',
    length: 138, depth: 0.3, tail: 'sickle', band: [0.3, 0.6],
    weightKg: [3.2, 8.5], baseValue: 175, fight: 1.7, speed: 86,
    note: 'A bill like a thrown spear. Hold on.',
  },
  {
    id: 'gilded-sturgeon', name: 'Gilded Sturgeon', rarity: 'epic',
    body: '#c9a24d', belly: '#f3e3b0', fin: '#9c7a30', pattern: 'ridge',
    length: 150, depth: 0.36, tail: 'shark', band: [0.7, 0.95],
    weightKg: [4.5, 11], baseValue: 230, fight: 1.85, speed: 40,
    note: 'Armoured in brass-coloured plates.',
  },
  {
    id: 'tidewyrm', name: 'The Tidewyrm', rarity: 'legendary',
    body: '#5b3a9e', belly: '#b79ced', fin: '#ffd34d', pattern: 'glowdots',
    length: 188, depth: 0.34, tail: 'veil', band: [0.55, 0.9],
    weightKg: [7, 16], baseValue: 520, fight: 2.3, speed: 62,
    note: 'One per lagoon. The ledger has a page waiting.',
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// Roll which species takes the bait. Rarity weights come from config's
// RARITY table; bait upgrades and a far cast both lift the roll, and the
// depth of the cast spot favours species whose band matches it.
export function rollSpecies(rng, rarityTable, rarityBonus, castDepth01) {
  const pool = SPECIES.map((s) => {
    const base = rarityTable[s.rarity].weight;
    const lift = 1 + rarityBonus * (rarityTable[s.rarity].stars - 1);
    const mid = (s.band[0] + s.band[1]) / 2;
    const depthFit = 1.35 - Math.abs(mid - castDepth01);
    return { species: s, weight: Math.max(0.05, base * lift * depthFit) };
  });
  return rng.weighted(pool).species;
}

// A caught fish is an individual: weight rolled inside the species range,
// length derived from it, value scaled by how heavy it is for its kind.
export function rollCatch(rng, species) {
  const t = 0.5 + rng.bell() * 0.5;
  const kg = species.weightKg[0] + (species.weightKg[1] - species.weightKg[0]) * t;
  const cm = Math.round(species.length * (0.72 + t * 0.55));
  const value = Math.max(2, Math.round(species.baseValue * (0.55 + t * 1.15)));
  return {
    speciesId: species.id,
    name: species.name,
    rarity: species.rarity,
    kg: Math.round(kg * 100) / 100,
    cm,
    value,
    note: species.note,
  };
}
