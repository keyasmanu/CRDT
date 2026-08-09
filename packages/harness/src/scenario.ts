import { SimulatedNetwork } from "./network.js";
import { Rng } from "./rng.js";
import type { NetworkConditions, PeerId, ReplicaAdapter } from "./types.js";
import { PERFECT } from "./types.js";

export interface ScenarioConfig<Op, Doc> {
  readonly seed: number;
  readonly replicaCount: number;
  readonly steps: number;
  readonly conditions?: NetworkConditions | undefined;
  /** Build a replica and its adapter. */
  readonly makeReplica: (id: PeerId) => { doc: Doc; adapter: ReplicaAdapter<Op> };
  /** Perform one random local edit; return the ops it produced. */
  readonly step: (doc: Doc, rng: Rng) => readonly Op[];
  /** Optional: flip partitions on/off as the scenario runs. */
  readonly partitionEvery?: number | undefined;
}

export interface ScenarioResult<Op, Doc> {
  readonly docs: readonly Doc[];
  readonly adapters: readonly ReplicaAdapter<Op>[];
  readonly network: SimulatedNetwork<Op>;
  readonly seed: number;
}

/**
 * Drive N replicas through `steps` random edits under hostile network
 * conditions, then heal and settle.
 *
 * Fully deterministic given `seed`. Print the seed on failure and you can
 * replay the exact history that broke.
 */
export function runScenario<Op, Doc>(cfg: ScenarioConfig<Op, Doc>): ScenarioResult<Op, Doc> {
  const rng = new Rng(cfg.seed);
  const built = Array.from({ length: cfg.replicaCount }, (_, i) => cfg.makeReplica(`p${i}`));
  const adapters = built.map((b) => b.adapter);
  const registry = new Map(adapters.map((a) => [a.id, a] as const));

  const net = new SimulatedNetwork<Op>(registry, cfg.conditions ?? PERFECT, rng);

  for (let i = 0; i < cfg.steps; i++) {
    const idx = rng.int(0, built.length);
    const target = built[idx];
    if (target === undefined) continue;

    for (const op of cfg.step(target.doc, rng)) {
      net.broadcast(target.adapter.id, op);
    }
    net.tick(rng.int(1, 120));

    if (cfg.partitionEvery && i > 0 && i % cfg.partitionEvery === 0) {
      const victim = rng.pick(adapters.map((a) => a.id));
      const base = cfg.conditions ?? PERFECT;
      const currently = base.partitioned.has(victim ?? "");
      net.setConditions({
        ...base,
        partitioned: currently || victim === undefined ? new Set() : new Set([victim]),
      });
    }
  }

  net.healAndSettle();

  return { docs: built.map((b) => b.doc), adapters, network: net, seed: cfg.seed };
}
