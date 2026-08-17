/**
 * 2P-Set — a set that supports removal, at a price.
 *
 * ── THE IDEA ────────────────────────────────────────────────────────────────
 * Keep two grow-only sets: `added` and `removed`. An element is present when it
 * is in `added` and not in `removed`. Merge is a pairwise union.
 *
 * ── THE TWO CONSEQUENCES YOU MUST UNDERSTAND ────────────────────────────────
 * 1. Removal is PERMANENT. Once an element is in `removed`, re-adding does
 *    nothing — the removal set still contains it. (OR-Set fixes this.)
 * 2. Removed elements are NEVER FORGOTTEN. `removed` only grows. Those retained
 *    markers are TOMBSTONES, and they are the fundamental space cost of CRDTs.
 *    Everything in the handbook about snapshot compaction exists because of them.
 *
 * ── THE DECISION HIDING IN `remove` ─────────────────────────────────────────
 * `remove` adds to `removed` UNCONDITIONALLY. It does not first check that the
 * element is in `added`. That guard looks harmless and quietly breaks
 * convergence:
 *
 *     add then remove  ->  added={x} removed={x}  ->  absent
 *     remove then add  ->  added={x} removed={}   ->  present
 *
 * Same two operations, two different answers — because the guard makes an
 * operation's effect depend on what this replica happened to have observed
 * locally. Merge cannot repair that afterwards; the information is already
 * gone. The precondition stated in the literature ("remove only what is in the
 * set") is a contract on the CALLER, not a runtime check in here.
 *
 * Note the test suite does NOT discriminate: every test adds before removing,
 * so a guarded version passes all five. This one has to be reasoned through.
 */
export interface TwoPhaseSetState<T> {
  readonly added: ReadonlySet<T>;
  readonly removed: ReadonlySet<T>;
}

export const empty = <T>(): TwoPhaseSetState<T> => ({ added: new Set(), removed: new Set() });

export const add = <T>(s: TwoPhaseSetState<T>, el: T): TwoPhaseSetState<T> => ({
  ...s,
  added: new Set([...s.added, el]),
});

export const remove = <T>(s: TwoPhaseSetState<T>, el: T): TwoPhaseSetState<T> => ({
  ...s,
  removed: new Set([...s.removed, el]),
});

export const merge = <T>(a: TwoPhaseSetState<T>, b: TwoPhaseSetState<T>): TwoPhaseSetState<T> => ({
  added: new Set([...a.added, ...b.added]),
  removed: new Set([...a.removed, ...b.removed]),
});

export const has = <T>(s: TwoPhaseSetState<T>, el: T): boolean =>
  s.added.has(el) && !s.removed.has(el);

export const value = <T>(s: TwoPhaseSetState<T>): T[] => [...s.added].filter((el) => has(s, el));
