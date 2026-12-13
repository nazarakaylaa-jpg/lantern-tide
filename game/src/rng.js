// rng.js — a tiny seeded random source (mulberry32).
// Every random choice in the game flows through one Rng instance, so a
// ?seed= in the URL reproduces the exact same lagoon, fish and bites.
// That is what makes the screenshot staging in shots.js deterministic.

export class Rng {
  constructor(seed = 1) {
    this.state = (seed >>> 0) || 1;
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(lo, hi) {
    return lo + this.next() * (hi - lo);
  }

  int(lo, hi) {
    return Math.floor(this.range(lo, hi + 1));
  }

  chance(p) {
    return this.next() < p;
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  // Weighted pick over [{weight, ...}] entries.
  weighted(list) {
    let total = 0;
    for (const item of list) total += item.weight;
    let roll = this.next() * total;
    for (const item of list) {
      roll -= item.weight;
      if (roll <= 0) return item;
    }
    return list[list.length - 1];
  }

  // A normal-ish value in [-1, 1], used for fish weight around the mean.
  bell() {
    return (this.next() + this.next() + this.next()) / 1.5 - 1;
  }
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search);
  const raw = params.get('seed');
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) && n !== 0 ? Math.floor(Math.abs(n)) : 20261213;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}
