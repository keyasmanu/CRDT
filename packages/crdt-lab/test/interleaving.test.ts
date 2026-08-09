import { describe, expect, it } from "vitest";
import { Rga, rgaToString } from "../src/rga.js";
import { syncAll } from "./rga-helpers.js";

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║  THE INTERLEAVING ANOMALY                                                 ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 *
 * Kleppmann, Gomes, Mulligan & Beresford, "Interleaving anomalies in
 * collaborative text editors" (PaPoC 2019).
 *
 * Run this once your RGA works. It is the most valuable output of weeks 2-3:
 * proof that CONVERGENCE IS NOT ENOUGH.
 *
 * The paper's result is more precise than "CRDTs interleave". RGA is actually
 * fine for FORWARD typing — the common case, where each character is inserted
 * after the previous one. It breaks on BACKWARD insertion: when a user builds
 * text by repeatedly inserting *before* what they've already typed.
 *
 * Both tests below are real. The first shows RGA behaving well. The second
 * shows it producing garbage that both replicas nonetheless agree on.
 *
 * Fugue (Weidner, Gentle & Kleppmann) closes the gap with a formal guarantee of
 * MAXIMAL NON-INTERLEAVING for both directions. Loro implements Fugue; Yjs
 * (YATA) does not. That is the concrete reason the handbook picks Loro — and
 * this file is the evidence you cite when someone asks why.
 *
 * SCREENSHOT THE OUTPUT. It's the opening figure of your blog post and the
 * answer to "tell me something surprising you learned building this".
 */

/** Type left-to-right: each char inserted after the previous one. */
const typeForward = (doc: Rga<string>, text: string): void => {
  [...text].forEach((ch, i) => doc.insertAt(i, ch));
};

/** Build the same string right-to-left: every char inserted at position 0. */
const typeBackward = (doc: Rga<string>, text: string): void => {
  [...text].reverse().forEach((ch) => doc.insertAt(0, ch));
};

describe("interleaving — forward insertion (RGA handles this)", () => {
  it("keeps concurrently typed runs contiguous", () => {
    const alice = new Rga<string>("alice");
    const bob = new Rga<string>("bob");
    typeForward(alice, "Hello");
    typeForward(bob, "World");
    syncAll([alice, bob]);

    const merged = rgaToString(alice);
    console.log(`\n  forward:  "Hello" + "World"  =>  "${merged}"`);

    expect(alice.snapshot()).toBe(bob.snapshot());
    expect(merged === "HelloWorld" || merged === "WorldHello").toBe(true);
  });
});

describe("interleaving — backward insertion (RGA breaks here)", () => {
  const run = () => {
    const alice = new Rga<string>("alice");
    const bob = new Rga<string>("bob");
    typeBackward(alice, "Hello");
    typeBackward(bob, "World");
    syncAll([alice, bob]);
    return { alice, bob, merged: rgaToString(alice) };
  };

  it("still converges — the CRDT is doing exactly what it promised", () => {
    const { alice, bob, merged } = run();
    console.log(`\n  backward: "Hello" + "World"  =>  "${merged}"   <-- the anomaly\n`);
    expect(alice.snapshot()).toBe(bob.snapshot());
  });

  it("loses no characters", () => {
    const { merged } = run();
    expect([...merged].sort().join("")).toBe([..."HelloWorld"].sort().join(""));
  });

  /**
   * `it.fails` asserts the body DOES throw.
   *
   * So this test passing means "your RGA interleaves on backward insertion" —
   * the anomaly, reproduced against code you wrote. If it fails, your
   * integration rule differs from textbook RGA; read the merged string above
   * and work out why.
   */
  it.fails("does NOT keep the runs contiguous — this is the anomaly", () => {
    const { merged } = run();
    expect(merged === "HelloWorld" || merged === "WorldHello").toBe(true);
  });
});
