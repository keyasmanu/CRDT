import { TODO } from "./todo.js";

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
 * ── EXERCISE ────────────────────────────────────────────────────────────────
 * Implement all five functions. They are each one or two lines.
 * Then look at the failing test `re-add after remove is impossible` — it asserts
 * the *limitation*, not a bug. Make sure you understand why before moving on.
 */
export interface TwoPhaseSetState<T> {
  readonly added: ReadonlySet<T>;
  readonly removed: ReadonlySet<T>;
}

export const empty = <T>(): TwoPhaseSetState<T> => ({ added: new Set(), removed: new Set() });

export const add = <T>(_s: TwoPhaseSetState<T>, _el: T): TwoPhaseSetState<T> =>
  TODO("TwoPhaseSet.add — add to `added`, leave `removed` alone");

export const remove = <T>(_s: TwoPhaseSetState<T>, _el: T): TwoPhaseSetState<T> =>
  TODO("TwoPhaseSet.remove — add to `removed`. Should you check it's in `added` first?");

export const merge = <T>(_a: TwoPhaseSetState<T>, _b: TwoPhaseSetState<T>): TwoPhaseSetState<T> =>
  TODO("TwoPhaseSet.merge — union both halves independently");

export const has = <T>(_s: TwoPhaseSetState<T>, _el: T): boolean =>
  TODO("TwoPhaseSet.has — in `added` AND NOT in `removed`");

export const value = <T>(_s: TwoPhaseSetState<T>): T[] =>
  TODO("TwoPhaseSet.value — every element that `has` returns true for");
