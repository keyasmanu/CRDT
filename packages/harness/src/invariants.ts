import type { ReplicaAdapter } from "./types.js";

export interface InvariantResult {
  readonly name: string;
  readonly ok: boolean;
  readonly detail?: string;
}

const ok = (name: string): InvariantResult => ({ name, ok: true });
const fail = (name: string, detail: string): InvariantResult => ({ name, ok: false, detail });

/**
 * THE invariant. Everything else is a refinement of it.
 *
 * "Any two replicas that have received the same SET of updates are in the same
 * state" — strong eventual consistency. Order irrelevant, duplicates irrelevant.
 */
export function convergence<Op>(replicas: readonly ReplicaAdapter<Op>[]): InvariantResult {
  const snaps = replicas.map((r) => [r.id, r.snapshot()] as const);
  const distinct = new Set(snaps.map(([, s]) => s));
  if (distinct.size <= 1) return ok("convergence");

  const lines = snaps.map(([id, s]) => `    ${id}: ${s.slice(0, 200)}`).join("\n");
  return fail(
    "convergence",
    `${distinct.size} distinct states across ${replicas.length} replicas:\n${lines}`,
  );
}

/** Applying an op a second time must change nothing. Networks duplicate. */
export function idempotence<Op>(replica: ReplicaAdapter<Op>): InvariantResult {
  const before = replica.snapshot();
  for (const op of replica.ops()) replica.apply(op);
  const after = replica.snapshot();
  return before === after
    ? ok("idempotence")
    : fail(
        "idempotence",
        `replaying own history changed state\n    before: ${before.slice(0, 120)}\n    after:  ${after.slice(0, 120)}`,
      );
}

/**
 * A fresh replica fed the same ops in a different order must reach the same
 * state. Catches accidental order dependence in an intent layer.
 */
export function orderIndependence<Op>(
  reference: ReplicaAdapter<Op>,
  makeFresh: () => ReplicaAdapter<Op>,
  shuffle: (ops: readonly Op[]) => Op[],
): InvariantResult {
  const target = reference.snapshot();
  const fresh = makeFresh();
  for (const op of shuffle(reference.ops())) fresh.apply(op);
  return fresh.snapshot() === target
    ? ok("order-independence")
    : fail(
        "order-independence",
        `shuffled replay diverged\n    expected: ${target.slice(0, 120)}\n    actual:   ${fresh.snapshot().slice(0, 120)}`,
      );
}

/** Every value inserted and never deleted must survive. Catches LWW-on-text. */
export function noContentLoss(
  finalText: string,
  expectedSubstrings: readonly string[],
): InvariantResult {
  const missing = expectedSubstrings.filter((s) => !finalText.includes(s));
  return missing.length === 0
    ? ok("no-content-loss")
    : fail(
        "no-content-loss",
        `missing: ${JSON.stringify(missing)} in ${JSON.stringify(finalText.slice(0, 200))}`,
      );
}

/**
 * The Fugue property. A run of characters typed consecutively by one replica
 * should appear contiguously in the merged result.
 *
 * Naive RGA FAILS this — that is the interleaving anomaly. Loro passes it.
 * Assert it explicitly rather than assuming your library provides it.
 */
export function nonInterleaving(finalText: string, runs: readonly string[]): InvariantResult {
  const broken = runs.filter((run) => run.length > 1 && !finalText.includes(run));
  return broken.length === 0
    ? ok("non-interleaving")
    : fail(
        "non-interleaving",
        `runs were interleaved: ${JSON.stringify(broken)} not contiguous in ${JSON.stringify(finalText)}`,
      );
}

export function assertAll(results: readonly InvariantResult[]): void {
  const failures = results.filter((r) => !r.ok);
  if (failures.length > 0) {
    const detail = failures.map((f) => `  ✗ ${f.name}\n${f.detail ?? ""}`).join("\n");
    throw new Error(`\n${failures.length} invariant(s) violated:\n${detail}`);
  }
}
