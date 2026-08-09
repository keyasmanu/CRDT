import { TODO } from "./todo.js";
import type { PeerId } from "./types.js";

/**
 * OR-Set (Observed-Remove Set) — removal that can be undone by a concurrent add.
 *
 * ── THE IDEA ────────────────────────────────────────────────────────────────
 * Every `add` attaches a fresh unique TAG. The element is present iff it has at
 * least one live tag. `remove` deletes only the tags the remover has ACTUALLY
 * OBSERVED — hence the name.
 *
 * The payoff: if Alice removes an element while Bob concurrently adds it, Bob's
 * add carries a brand new tag that Alice never saw and therefore could not have
 * removed. The element survives. This is "add-wins" semantics.
 *
 * ── THE POLICY DECISION HIDING IN HERE ──────────────────────────────────────
 * Add-wins is a CHOICE, not a theorem. Remove-wins is equally implementable and
 * equally correct. CRDT design is full of these forced product decisions, and
 * recognising that is a genuinely senior thing to say in an interview.
 *
 * ── EXERCISE ────────────────────────────────────────────────────────────────
 * Implement using `Map<T, Set<Tag>>`. Watch out: `merge` is a per-element union
 * of tag sets — NOT a union of elements. Getting that wrong makes remove a no-op
 * and the test suite will tell you exactly that.
 *
 * Tags must be globally unique. `${peer}:${counter++}` is fine.
 */
export type Tag = string;

export interface OrSetState<T> {
  readonly tags: ReadonlyMap<T, ReadonlySet<Tag>>;
  /** Monotonic per-replica counter used to mint unique tags. */
  readonly seq: number;
  readonly me: PeerId;
}

export const empty = <T>(me: PeerId): OrSetState<T> => ({ tags: new Map(), seq: 0, me });

export const add = <T>(_s: OrSetState<T>, _el: T): OrSetState<T> =>
  TODO("OrSet.add — mint a fresh tag `${me}:${seq}`, union it into tags(el), bump seq");

export const remove = <T>(_s: OrSetState<T>, _el: T): OrSetState<T> =>
  TODO("OrSet.remove — drop ONLY the tags currently observed for el (i.e. clear its tag set)");

export const merge = <T>(_a: OrSetState<T>, _b: OrSetState<T>): OrSetState<T> =>
  TODO("OrSet.merge — for each element, union the two tag sets. seq = max(seq)");

export const has = <T>(_s: OrSetState<T>, _el: T): boolean =>
  TODO("OrSet.has — element has at least one live tag");

export const value = <T>(_s: OrSetState<T>): T[] =>
  TODO("OrSet.value — every element with a non-empty tag set");
