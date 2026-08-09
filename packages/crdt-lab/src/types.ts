/** A replica identity. Stable for the lifetime of a device. */
export type PeerId = string;

/**
 * A globally unique, immutable identifier for a single operation.
 *
 * This is the whole trick behind sequence CRDTs: operations refer to *identities*,
 * never to indices. Indices shift when other people edit; identities never do.
 */
export interface OpId {
  readonly peer: PeerId;
  readonly counter: number;
}

export const opId = (peer: PeerId, counter: number): OpId => ({ peer, counter });

export const opIdEq = (a: OpId | null, b: OpId | null): boolean =>
  a === b || (a !== null && b !== null && a.peer === b.peer && a.counter === b.counter);

export const opIdKey = (id: OpId): string => `${id.peer}:${id.counter}`;

/**
 * Total order over OpIds. Used to break ties between *concurrent* operations.
 *
 * The rule itself is arbitrary — what matters is that every replica applies the
 * same rule, so every replica reaches the same answer. Higher counter wins;
 * peer id breaks the remaining tie lexicographically.
 *
 * Returns > 0 if a should sort after b.
 */
export const compareOpId = (a: OpId, b: OpId): number =>
  a.counter !== b.counter ? a.counter - b.counter : a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0;

/**
 * The contract every CRDT in this package must satisfy.
 *
 * `merge` must be:
 *   commutative   merge(a,b) === merge(b,a)          — messages arrive out of order
 *   associative   merge(merge(a,b),c) === merge(a,merge(b,c))  — updates get batched
 *   idempotent    merge(a,a) === a                   — networks duplicate
 *
 * If any of those three fail, you do not have a CRDT — you have a race condition
 * with extra steps.
 */
export interface StateCrdt<S, V> {
  readonly state: S;
  merge(other: S): void;
  value(): V;
}
