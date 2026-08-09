import fc from "fast-check";
import { expect } from "vitest";

export const NUM_RUNS = Number(process.env.FC_NUM_RUNS ?? 200);

/**
 * The three algebraic laws every state-based CRDT merge must satisfy.
 * If a merge fails any of these, the data type is not convergent — full stop.
 *
 * Pass an arbitrary that produces states, plus merge and a canonical
 * serialiser so we can compare by value rather than reference.
 */
export function checkMergeLaws<S>(
  arb: fc.Arbitrary<S>,
  merge: (a: S, b: S) => S,
  ser: (s: S) => string,
): void {
  const eq = (a: S, b: S) => expect(ser(a)).toBe(ser(b));

  fc.assert(
    fc.property(arb, arb, (a, b) => {
      eq(merge(a, b), merge(b, a));
    }),
    { numRuns: NUM_RUNS },
  );

  fc.assert(
    fc.property(arb, arb, arb, (a, b, c) => {
      eq(merge(merge(a, b), c), merge(a, merge(b, c)));
    }),
    { numRuns: NUM_RUNS },
  );

  fc.assert(
    fc.property(arb, (a) => {
      eq(merge(a, a), a);
    }),
    { numRuns: NUM_RUNS },
  );
}

export const peers = ["alice", "bob", "carol"] as const;
export const arbPeer = fc.constantFrom(...peers);
