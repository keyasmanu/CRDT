import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as LWW from "../src/lww-register.js";
import { arbPeer, checkMergeLaws } from "./laws.js";

const arbState = fc
  .tuple(fc.string(), fc.integer({ min: 0, max: 1000 }), arbPeer)
  .map(([v, ts, p]) => LWW.init(v, p, ts));

describe("LWW-Register", () => {
  it("keeps the later write", () => {
    const a = LWW.init("old", "alice", 1);
    const b = LWW.init("new", "bob", 2);
    expect(LWW.value(LWW.merge(a, b))).toBe("new");
    expect(LWW.value(LWW.merge(b, a))).toBe("new");
  });

  it("breaks timestamp ties deterministically, both directions", () => {
    // Without this, two replicas can pick different winners and never converge.
    const a = LWW.init("from-alice", "alice", 7);
    const b = LWW.init("from-bob", "bob", 7);
    expect(LWW.value(LWW.merge(a, b))).toBe(LWW.value(LWW.merge(b, a)));
  });

  it("is lossy — and that is the point", () => {
    // Exactly one concurrent write survives. Correct for a block's colour.
    // Catastrophic for a block's text. This is the modelling decision that
    // section 16 of the handbook warns about.
    const a = LWW.init("alice wrote a paragraph", "alice", 5);
    const b = LWW.init("bob wrote a different paragraph", "bob", 6);
    const merged = LWW.merge(a, b);
    expect([a.value, b.value]).toContain(merged.value);
    expect(merged.value).not.toContain("alice wrote");
  });

  it("satisfies the merge laws", () => {
    checkMergeLaws(arbState, LWW.merge, (s) => JSON.stringify([s.value, s.ts, s.peer]));
  });

  it("never lets a local write look older than known state", () => {
    fc.assert(
      fc.property(arbState, fc.string(), (s, v) => {
        const next = LWW.set(s, v, "alice", 0);
        expect(next.ts).toBeGreaterThan(s.ts);
      }),
    );
  });
});
