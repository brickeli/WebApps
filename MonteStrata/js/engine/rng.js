// js/engine/rng.js
// Small seeded-PRNG helpers. Seeded streams let the what-if analysis replay the
// exact same personas and the exact same random draws, so a before/after
// difference is caused by the design change, not by sampling noise.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(a, b = 0, c = 0, d = 0) {
  let h = 2166136261 >>> 0;
  for (const x of [a, b, c, d]) {
    h ^= ((x | 0) + 0x9e3779b9) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export function randn(rng) {
  let u = 0;
  while (!u) u = rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const sigmoid = (x) => 1 / (1 + Math.exp(-x));
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
