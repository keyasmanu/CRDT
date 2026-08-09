/**
 * G-Set — grow-only set. The simplest possible CRDT.
 *
 * Merge is union. Union is commutative, associative and idempotent, so this is
 * correct with no further argument. Everything harder in this package is a
 * variation on "how do we get removal without breaking these three properties".
 */
export type GSetState<T> = ReadonlySet<T>;

export const empty = <T>(): GSetState<T> => new Set<T>();

export const add = <T>(s: GSetState<T>, el: T): GSetState<T> => new Set([...s, el]);

export const merge = <T>(a: GSetState<T>, b: GSetState<T>): GSetState<T> => new Set([...a, ...b]);

export const has = <T>(s: GSetState<T>, el: T): boolean => s.has(el);

export const value = <T>(s: GSetState<T>): T[] => [...s];
