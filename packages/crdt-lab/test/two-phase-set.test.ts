import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as TP from "../src/two-phase-set.js";
import { checkMergeLaws } from "./laws.js";

/**
 * EXERCISE — these fail until you implement src/two-phase-set.ts.
 */
const arbState = fc
  .array(fc.tuple(fc.constantFrom("add", "remove"), fc.constantFrom("a", "b", "c")), {
    maxLength: 10,
  })
  .map((ops) =>
    ops.reduce(
      (s, [kind, el]) => (kind === "add" ? TP.add(s, el) : TP.remove(s, el)),
      TP.empty<string>(),
    ),
  );

describe("2P-Set", () => {
  it("adds and removes", () => {
    let s = TP.empty<string>();
    s = TP.add(s, "x");
    expect(TP.has(s, "x")).toBe(true);
    s = TP.remove(s, "x");
    expect(TP.has(s, "x")).toBe(false);
  });

  it("re-add after remove is impossible — this is the limitation, not a bug", () => {
    // Understand WHY before you move on to the OR-Set, which fixes it.
    let s = TP.add(TP.empty<string>(), "x");
    s = TP.remove(s, "x");
    s = TP.add(s, "x");
    expect(TP.has(s, "x")).toBe(false);
  });

  it("remove wins over a concurrent add", () => {
    const base = TP.add(TP.empty<string>(), "x");
    const removed = TP.remove(base, "x");
    const readded = TP.add(base, "x");
    expect(TP.has(TP.merge(removed, readded), "x")).toBe(false);
    expect(TP.has(TP.merge(readded, removed), "x")).toBe(false);
  });

  it("keeps tombstones forever — the space cost of CRDTs", () => {
    let s = TP.empty<string>();
    for (const el of ["a", "b", "c"]) s = TP.remove(TP.add(s, el), el);
    expect(TP.value(s)).toEqual([]);
    expect(s.removed.size).toBe(3); // nothing is ever forgotten
  });

  it("satisfies the merge laws", () => {
    checkMergeLaws(arbState, TP.merge, (s) =>
      JSON.stringify([[...s.added].sort(), [...s.removed].sort()]),
    );
  });
});
