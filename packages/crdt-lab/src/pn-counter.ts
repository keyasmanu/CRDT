import * as G from "./g-counter.js";
import type { PeerId } from "./types.js";

/**
 * PN-Counter — a counter that can also go down.
 *
 * Two G-Counters: one for increments, one for decrements. Value is P − N.
 *
 * Why can't decrements just be negative increments in a single G-Counter?
 * Because merge is `max`, and max would discard the decrement the moment any
 * replica reported a higher value. The sign has to live in a separate lattice.
 */
export interface PNCounterState {
  readonly p: G.GCounterState;
  readonly n: G.GCounterState;
}

export const empty = (): PNCounterState => ({ p: G.empty(), n: G.empty() });

export const increment = (s: PNCounterState, me: PeerId, by = 1): PNCounterState => ({
  ...s,
  p: G.increment(s.p, me, by),
});

export const decrement = (s: PNCounterState, me: PeerId, by = 1): PNCounterState => ({
  ...s,
  n: G.increment(s.n, me, by),
});

export const merge = (a: PNCounterState, b: PNCounterState): PNCounterState => ({
  p: G.merge(a.p, b.p),
  n: G.merge(a.n, b.n),
});

export const value = (s: PNCounterState): number => G.value(s.p) - G.value(s.n);
