import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as PN from "../src/pn-counter.js";
import { arbPeer, checkMergeLaws } from "./laws.js";

const arbState = fc
  .array(fc.tuple(arbPeer, fc.integer({ min: -20, max: 20 })), { maxLength: 10 })
  .map((pairs) =>
    pairs.reduce(
      (s, [p, n]) => (n >= 0 ? PN.increment(s, p, n) : PN.decrement(s, p, -n)),
      PN.empty(),
    ),
  );

describe("PN-Counter", () => {
  it("goes up and down", () => {
    let s = PN.empty();
    s = PN.increment(s, "alice", 10);
    s = PN.decrement(s, "bob", 3);
    expect(PN.value(s)).toBe(7);
  });

  it("keeps both a concurrent increment and a concurrent decrement", () => {
    const base = PN.increment(PN.empty(), "alice", 5);
    const a = PN.increment(base, "alice", 1);
    const b = PN.decrement(base, "bob", 2);
    expect(PN.value(PN.merge(a, b))).toBe(4);
    expect(PN.value(PN.merge(b, a))).toBe(4);
  });

  it("satisfies the merge laws", () => {
    checkMergeLaws(arbState, PN.merge, (s) =>
      JSON.stringify([Object.entries(s.p).sort(), Object.entries(s.n).sort()]),
    );
  });
});
