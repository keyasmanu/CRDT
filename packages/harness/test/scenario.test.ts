import { Rga, type RgaOp, rgaToString } from "@keya/crdt-lab";
import { describe, expect, it } from "vitest";
import { type Rng, SCENARIOS, invariants, runScenario } from "../src/index.js";

/**
 * The harness driving the hand-written RGA.
 *
 * These fail until packages/crdt-lab/src/rga.ts is implemented — which is the
 * point. Once green, swap `makeReplica` for a Loro document in week 6 and this
 * exact file keeps working.
 */
const makeRgaReplica = (id: string) => {
  const doc = new Rga<string>(id);
  return {
    doc,
    adapter: {
      id,
      apply: (op: RgaOp<string>) => doc.apply(op),
      ops: () => doc.ops(),
      snapshot: () => doc.snapshot(),
    },
  };
};

const randomEdit = (doc: Rga<string>, rng: Rng): RgaOp<string>[] => {
  const alphabet = "abcdefghij";
  if (doc.length > 0 && rng.chance(0.25)) {
    return [doc.deleteAt(rng.int(0, doc.length))];
  }
  const ch = alphabet[rng.int(0, alphabet.length)] ?? "x";
  return [doc.insertAt(rng.int(0, doc.length + 1), ch)];
};

describe("convergence harness", () => {
  for (const [name, conditions] of Object.entries(SCENARIOS)) {
    it(`converges under "${name}" network conditions`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const { adapters } = runScenario<RgaOp<string>, Rga<string>>({
          seed,
          replicaCount: 3,
          steps: 40,
          conditions,
          makeReplica: makeRgaReplica,
          step: randomEdit,
        });

        const result = invariants.convergence(adapters);
        if (!result.ok) {
          throw new Error(`scenario="${name}" seed=${seed}\n${result.detail}`);
        }
        expect(result.ok).toBe(true);
      }
    });
  }

  it("converges across flapping partitions", () => {
    for (let seed = 100; seed < 108; seed++) {
      const { adapters } = runScenario<RgaOp<string>, Rga<string>>({
        seed,
        replicaCount: 4,
        steps: 80,
        conditions: SCENARIOS.flaky,
        partitionEvery: 7,
        makeReplica: makeRgaReplica,
        step: randomEdit,
      });
      invariants.assertAll([invariants.convergence(adapters)]);
    }
  });

  it("is idempotent and order-independent", () => {
    const { adapters, docs } = runScenario<RgaOp<string>, Rga<string>>({
      seed: 42,
      replicaCount: 3,
      steps: 50,
      conditions: SCENARIOS.chaotic,
      makeReplica: makeRgaReplica,
      step: randomEdit,
    });

    const first = adapters[0];
    const doc = docs[0];
    if (first === undefined || doc === undefined) throw new Error("no replicas");

    invariants.assertAll([
      invariants.convergence(adapters),
      invariants.idempotence(first),
      // NOTE: identity "shuffle" for now. A true random shuffle needs causal
      // delivery — an insert whose origin hasn't arrived must be BUFFERED, not
      // dropped. Loro does this for you (import() reports `pending` ranges).
      // Stretch exercise: add a pending-op buffer to Rga.apply, then shuffle here.
      invariants.orderIndependence(
        first,
        () => makeRgaReplica("fresh").adapter,
        (ops) => [...ops],
      ),
      invariants.noContentLoss(rgaToString(doc), []),
    ]);
  });
});
