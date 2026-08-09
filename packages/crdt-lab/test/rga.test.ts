import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Rga, rgaToString } from "../src/rga.js";
import { NUM_RUNS } from "./laws.js";
import { deliverHostile, snapshots, syncAll } from "./rga-helpers.js";

/**
 * EXERCISE — these fail until you implement src/rga.ts.
 * Work down the file. Each test isolates one property of the integration rule.
 */
describe("RGA — local behaviour", () => {
  it("inserts in order", () => {
    const a = new Rga<string>("alice");
    a.insertAt(0, "c");
    a.insertAt(0, "a");
    a.insertAt(1, "b");
    expect(rgaToString(a)).toBe("abc");
  });

  it("deletes by visible index", () => {
    const a = new Rga<string>("alice");
    [..."hello"].forEach((ch, i) => a.insertAt(i, ch));
    a.deleteAt(1); // remove 'e'
    expect(rgaToString(a)).toBe("hllo");
    expect(a.length).toBe(4);
  });

  it("keeps tombstones so late ops can still reference them", () => {
    const a = new Rga<string>("alice");
    a.insertAt(0, "x");
    a.deleteAt(0);
    a.insertAt(0, "y");
    expect(rgaToString(a)).toBe("y");
  });
});

describe("RGA — replication", () => {
  it("converges when ops arrive in opposite orders", () => {
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    a.insertAt(0, "A");
    b.insertAt(0, "B");
    syncAll([a, b]);
    expect(a.snapshot()).toBe(b.snapshot());
  });

  it("is idempotent under duplicate and reordered delivery", () => {
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    [..."hello"].forEach((ch, i) => a.insertAt(i, ch));
    deliverHostile(a, b);
    expect(rgaToString(b)).toBe("hello");
    deliverHostile(a, b); // again, for good measure
    expect(rgaToString(b)).toBe("hello");
  });

  it("orders concurrent inserts at the same position deterministically", () => {
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    const c = new Rga<string>("carol");
    a.insertAt(0, "A");
    b.insertAt(0, "B");
    c.insertAt(0, "C");
    syncAll([a, b, c]);
    const [sa, sb, sc] = snapshots([a, b, c]);
    expect(sa).toBe(sb);
    expect(sb).toBe(sc);
    expect(rgaToString(a).split("").sort().join("")).toBe("ABC"); // nothing lost
  });

  it("buffers an insert whose origin has not arrived yet", () => {
    // Delivery is out of causal order: the second character shows up first.
    // Guessing a position here (e.g. "origin unknown, insert at 0") converges
    // locally and DIVERGES across replicas. Buffer instead. See rga.ts §CAUSAL.
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    const first = a.insertAt(0, "x");
    const second = a.insertAt(1, "y");

    b.apply(second); // dependency missing -> must be held, not guessed
    expect(rgaToString(b)).toBe("");

    b.apply(first); // now both can be placed
    expect(rgaToString(b)).toBe("xy");
    expect(a.snapshot()).toBe(b.snapshot());
  });

  it("buffers a delete whose target has not arrived yet", () => {
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    const ins = a.insertAt(0, "z");
    const del = a.deleteAt(0);

    b.apply(del);
    b.apply(ins);
    expect(rgaToString(b)).toBe("");
    expect(a.snapshot()).toBe(b.snapshot());
  });

  it("survives deleting an element another replica concurrently inserted after", () => {
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    [..."xy"].forEach((ch, i) => a.insertAt(i, ch));
    syncAll([a, b]);

    a.deleteAt(0); // alice removes 'x'
    b.insertAt(1, "z"); // bob inserts after 'x'
    syncAll([a, b]);

    expect(a.snapshot()).toBe(b.snapshot());
    expect(rgaToString(a)).toContain("z");
  });
});

describe("RGA — the convergence invariant", () => {
  it("all replicas converge under arbitrary interleavings", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 4 }),
        fc.array(
          fc.record({
            replica: fc.nat(),
            kind: fc.constantFrom("insert" as const, "delete" as const),
            index: fc.nat(),
            value: fc.constantFrom(..."abcdefg"),
          }),
          { minLength: 1, maxLength: 60 },
        ),
        fc.array(fc.nat(), { minLength: 60, maxLength: 60 }),
        (n, ops, entropy) => {
          const docs = Array.from({ length: n }, (_, i) => new Rga<string>(`p${i}`));

          ops.forEach((op, i) => {
            const doc = docs[op.replica % n];
            if (doc === undefined) return;
            if (op.kind === "insert") {
              doc.insertAt(op.index % (doc.length + 1), op.value);
            } else if (doc.length > 0) {
              doc.deleteAt(op.index % doc.length);
            }
            // partial, lossy gossip — some updates propagate early, some don't
            if ((entropy[i] ?? 0) % 3 === 0) {
              const other = docs[(entropy[i] ?? 0) % n];
              if (other !== undefined && other !== doc) {
                for (const o of doc.ops()) other.apply(o);
              }
            }
          });

          syncAll(docs);
          expect(new Set(snapshots(docs)).size).toBe(1);
        },
      ),
      { numRuns: Math.min(NUM_RUNS, 300) },
    );
  });

  it("never loses a character that was inserted and not deleted", () => {
    const a = new Rga<string>("alice");
    const b = new Rga<string>("bob");
    [..."shared"].forEach((ch, i) => a.insertAt(i, ch));
    syncAll([a, b]);

    a.insertAt(6, "!");
    b.insertAt(0, ">");
    syncAll([a, b]);

    expect(rgaToString(a)).toContain("shared");
    expect(rgaToString(a)).toContain("!");
    expect(rgaToString(a)).toContain(">");
    expect(a.snapshot()).toBe(b.snapshot());
  });
});
