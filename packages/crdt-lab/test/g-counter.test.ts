import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as G from "../src/g-counter.js";
import { NUM_RUNS, arbPeer, checkMergeLaws } from "./laws.js";

const arbState = fc
  .array(fc.tuple(arbPeer, fc.integer({ min: 0, max: 50 })), { maxLength: 8 })
  .map((pairs) => pairs.reduce((s, [p, n]) => G.increment(s, p, n), G.empty()));

describe("G-Counter", () => {
  it("counts local increments", () => {
    let s = G.empty();
    s = G.increment(s, "alice");
    s = G.increment(s, "alice", 4);
    expect(G.value(s)).toBe(5);
  });

  it("does not lose concurrent increments", () => {
    // The whole reason a plain shared integer doesn't work.
    let a = G.increment(G.empty(), "alice");
    let b = G.increment(G.empty(), "bob");
    a = G.merge(a, b);
    b = G.merge(b, a);
    expect(G.value(a)).toBe(2);
    expect(G.value(b)).toBe(2);
  });

  it("refuses to decrease", () => {
    expect(() => G.increment(G.empty(), "alice", -1)).toThrow(RangeError);
  });

  it("satisfies commutativity, associativity and idempotence", () => {
    checkMergeLaws(arbState, G.merge, (s) => JSON.stringify(Object.entries(s).sort()));
  });

  it("converges regardless of delivery order", () => {
    fc.assert(
      fc.property(fc.array(arbState, { minLength: 2, maxLength: 6 }), (states) => {
        const forward = states.reduce(G.merge);
        const backward = [...states].reverse().reduce(G.merge);
        expect(G.value(forward)).toBe(G.value(backward));
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
