import type { PeerId } from "./types.js";

/**
 * G-Counter — grow-only counter.
 *
 * State is one independent count per replica. You only ever touch your own entry,
 * so there is nothing to conflict over. Merge takes the element-wise maximum.
 *
 * Why not a single shared integer? Two concurrent `+1`s would merge to `+1` and
 * you'd silently lose one. The per-peer decomposition is what makes it mergeable.
 */
export type GCounterState = Readonly<Record<PeerId, number>>;

export const empty = (): GCounterState => ({});

export const increment = (s: GCounterState, me: PeerId, n = 1): GCounterState => {
  if (n < 0) throw new RangeError("G-Counter cannot decrease; use a PN-Counter");
  return { ...s, [me]: (s[me] ?? 0) + n };
};

export const merge = (a: GCounterState, b: GCounterState): GCounterState => {
  const out: Record<PeerId, number> = { ...a };
  for (const peer of Object.keys(b)) {
    out[peer] = Math.max(out[peer] ?? 0, b[peer] ?? 0);
  }
  return out;
};

export const value = (s: GCounterState): number => Object.values(s).reduce((sum, n) => sum + n, 0);
