import type { PeerId } from "./types.js";

/**
 * LWW-Register — last-write-wins single value.
 *
 * This is what backs scalar map values in most CRDT libraries (Loro's LoroMap
 * included). It is the right structure for "what colour is this block" and the
 * WRONG structure for "what is the text of this paragraph".
 *
 * LWW is LOSSY BY DESIGN: of two concurrent writes, one is discarded. That is
 * fine when the user wouldn't notice, and catastrophic when they would.
 *
 * Rule of thumb: if losing a concurrent write would make someone say
 * "where did my work go?", you need a sequence CRDT, not this.
 *
 * Note the tie-break on peer id. Timestamps collide (same millisecond, or a
 * skewed clock). Without a deterministic tie-break, two replicas can pick
 * different winners and never converge.
 */
export interface LwwState<T> {
  readonly value: T;
  readonly ts: number;
  readonly peer: PeerId;
}

export const init = <T>(value: T, peer: PeerId, ts = 0): LwwState<T> => ({ value, ts, peer });

export const set = <T>(s: LwwState<T>, value: T, me: PeerId, now: number): LwwState<T> =>
  // Never let a local write appear older than what we already hold.
  ({ value, ts: Math.max(now, s.ts + 1), peer: me });

/**
 * Merge must be a TOTAL order, not just "usually decides".
 *
 * The first two rules (timestamp, then peer) are the textbook ones. The third —
 * falling back to comparing the serialised value — looks redundant, because in a
 * correct system a given (peer, ts) pair is written exactly once.
 *
 * It is not redundant. A replica with a reset clock, a duplicated peer id, or a
 * bug upstream can produce two states with the same (peer, ts) and different
 * values. Without a final tie-break, merge(a,b) returns `a` and merge(b,a)
 * returns `b` — commutativity is broken and the replicas never converge.
 *
 * The property test in test/lww-register.ts finds this in about 30 runs.
 * Worth remembering: "it can't happen" is not the same as "the law holds".
 */
export const merge = <T>(a: LwwState<T>, b: LwwState<T>): LwwState<T> => {
  if (a.ts !== b.ts) return a.ts > b.ts ? a : b;
  if (a.peer !== b.peer) return a.peer > b.peer ? a : b;
  const av = JSON.stringify(a.value) ?? "";
  const bv = JSON.stringify(b.value) ?? "";
  return av >= bv ? a : b;
};

export const value = <T>(s: LwwState<T>): T => s.value;
