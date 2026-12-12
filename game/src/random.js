// Seeded randomness for Emberhedge. Every garden is grown from a seed, so a
// run can be replayed exactly (?seed=N) and the screenshot scenes are stable.

/** Hash any seed value (number or string) down to a 32-bit integer. */
export function hashSeed(seed) {
  const text = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: a tiny, fast, well-distributed PRNG. Returns floats in [0, 1). */
export function makeRng(seed) {
  let state = hashSeed(seed) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.int = (n) => Math.floor(next() * n);
  next.pick = (items) => items[next.int(items.length)];
  next.chance = (p) => next() < p;
  /** A child stream for a named purpose, so decor never shifts the maze. */
  next.fork = (label) => makeRng(`${hashSeed(seed)}:${label}`);
  next.shuffle = (items) => {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = next.int(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
  return next;
}
