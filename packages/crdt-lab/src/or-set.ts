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
 * ── THE SHAPE ───────────────────────────────────────────────────────────────
 * `Map<T, Set<Tag>>`. `merge` is a per-element union of TAG SETS — not a union
 * of elements. Getting that wrong makes remove a no-op.
 *
 * Note that a shallow `new Map(s.tags)` copies the map but leaves the inner
 * Sets shared by reference, so mutating one corrupts the state you derived
 * from. Every write below builds a fresh Set for the element it touches.
 *
 * ── WHERE THIS ONE STOPS SHORT ──────────────────────────────────────────────
 * This implementation can RESURRECT a removed element. Alice removes `x`,
 * leaving `{x: {}}`. Bob has not heard about the remove yet and still holds
 * `{x: {alice:0}}`. They merge, the union restores `alice:0`, and `x` is back —
 * though nobody re-added it.
 *
 * The cause: clearing a tag set is indistinguishable, after the fact, from
 * never having seen that tag. Production OR-Sets close the gap by keeping
 * tombstones of REMOVED tags, or by carrying a version vector so "I removed
 * this tag" can be told apart from "I never saw this tag" — that is ORSWOT, as
 * shipped in Riak.
 *
 * None of the five tests cover this. It is left in deliberately: knowing why a
 * bare tag union is not sufficient on its own is the interesting part.
 */
export type Tag = string;

export interface OrSetState<T> {
  readonly tags: ReadonlyMap<T, ReadonlySet<Tag>>;
  /** Monotonic per-replica counter used to mint unique tags. */
  readonly seq: number;
  readonly me: PeerId;
}

export const empty = <T>(me: PeerId): OrSetState<T> => ({ tags: new Map(), seq: 0, me });

export const add = <T>(s: OrSetState<T>, el: T): OrSetState<T> => {
  const tags = new Map(s.tags);
  tags.set(el, new Set([...(s.tags.get(el) ?? []), `${s.me}:${s.seq}`]));
  return { ...s, tags, seq: s.seq + 1 };
};

/** Drops only the tags this replica has OBSERVED. A concurrent add survives. */
export const remove = <T>(s: OrSetState<T>, el: T): OrSetState<T> => {
  const tags = new Map(s.tags);
  tags.set(el, new Set<Tag>());
  return { ...s, tags };
};

export const merge = <T>(a: OrSetState<T>, b: OrSetState<T>): OrSetState<T> => {
  const tags = new Map<T, ReadonlySet<Tag>>();
  for (const el of new Set([...a.tags.keys(), ...b.tags.keys()])) {
    tags.set(el, new Set([...(a.tags.get(el) ?? []), ...(b.tags.get(el) ?? [])]));
  }
  // max, never min: a replica must not rewind its counter and re-mint a tag.
  return { ...a, tags, seq: Math.max(a.seq, b.seq) };
};

export const has = <T>(s: OrSetState<T>, el: T): boolean => (s.tags.get(el)?.size ?? 0) > 0;

export const value = <T>(s: OrSetState<T>): T[] =>
  [...s.tags.entries()].filter(([, tags]) => tags.size > 0).map(([el]) => el);
