import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as OR from "../src/or-set.js";
import { checkMergeLaws } from "./laws.js";

/**
 * EXERCISE — these fail until you implement src/or-set.ts.
 */
const arbState = fc
  .array(fc.tuple(fc.constantFrom("add", "remove"), fc.constantFrom("a", "b", "c")), {
    maxLength: 10,
  })
  .map((ops) =>
    ops.reduce(
      (s, [kind, el]) => (kind === "add" ? OR.add(s, el) : OR.remove(s, el)),
      OR.empty<string>("alice"),
    ),
  );

describe("OR-Set", () => {
  it("adds and removes", () => {
    let s = OR.empty<string>("alice");
    s = OR.add(s, "x");
    expect(OR.has(s, "x")).toBe(true);
    s = OR.remove(s, "x");
    expect(OR.has(s, "x")).toBe(false);
  });

  it("supports re-adding after removal (unlike 2P-Set)", () => {
    let s = OR.add(OR.empty<string>("alice"), "x");
    s = OR.remove(s, "x");
    s = OR.add(s, "x");
    expect(OR.has(s, "x")).toBe(true);
  });

  it("ADD WINS over a concurrent remove", () => {
    // Alice removes the tags she has observed. Bob's concurrent add mints a
    // brand new tag that Alice never saw, so it survives the merge.
    const base = OR.add(OR.empty<string>("alice"), "x");
    const alice = OR.remove(base, "x");
    const bob = OR.add({ ...base, me: "bob" }, "x");

    expect(OR.has(OR.merge(alice, bob), "x")).toBe(true);
    expect(OR.has(OR.merge(bob, alice), "x")).toBe(true);
  });

  it("a remove that observed every tag really does remove", () => {
    let s = OR.add(OR.add(OR.empty<string>("alice"), "x"), "x"); // two tags
    s = OR.remove(s, "x");
    expect(OR.has(s, "x")).toBe(false);
  });

  it("satisfies the merge laws", () => {
    checkMergeLaws(arbState, OR.merge, (s) =>
      JSON.stringify(
        [...s.tags.entries()]
          .map(([k, v]) => [k, [...v].sort()])
          .sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1)),
      ),
    );
  });
});
