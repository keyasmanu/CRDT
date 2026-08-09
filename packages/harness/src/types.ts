export type PeerId = string;

/**
 * The only thing the harness needs to know about a replicated document.
 *
 * Deliberately minimal so the same harness works for the hand-written RGA in
 * week 3 and for a real Loro document from week 6 onward.
 */
export interface ReplicaAdapter<Op> {
  readonly id: PeerId;
  /** Apply an op. MUST be idempotent and order-independent. */
  apply(op: Op): void;
  /** Every op this replica can share. */
  ops(): readonly Op[];
  /** Canonical serialisation of VISIBLE state. Convergence is equality here. */
  snapshot(): string;
}

export interface NetworkConditions {
  /** Inclusive range, milliseconds of simulated delay. */
  readonly latencyMs: readonly [number, number];
  /** 0..1 probability a frame is dropped entirely. */
  readonly lossRate: number;
  /** 0..1 probability a frame is delivered twice. */
  readonly duplicateRate: number;
  /** 0..1 probability a frame is held back and released later. */
  readonly reorderRate: number;
  /** Peers currently cut off from everyone else. */
  readonly partitioned: ReadonlySet<PeerId>;
}

export const PERFECT: NetworkConditions = {
  latencyMs: [0, 0],
  lossRate: 0,
  duplicateRate: 0,
  reorderRate: 0,
  partitioned: new Set(),
};

/** The six scenarios the handbook (§25) recommends running nightly. */
export const SCENARIOS = {
  perfect: PERFECT,
  flaky: {
    latencyMs: [50, 400],
    lossRate: 0.05,
    duplicateRate: 0.02,
    reorderRate: 0.1,
    partitioned: new Set(),
  },
  lossy: {
    latencyMs: [10, 100],
    lossRate: 0.25,
    duplicateRate: 0.05,
    reorderRate: 0.2,
    partitioned: new Set(),
  },
  slow: {
    latencyMs: [500, 2000],
    lossRate: 0,
    duplicateRate: 0,
    reorderRate: 0.3,
    partitioned: new Set(),
  },
  duplicating: {
    latencyMs: [0, 20],
    lossRate: 0,
    duplicateRate: 0.5,
    reorderRate: 0,
    partitioned: new Set(),
  },
  chaotic: {
    latencyMs: [0, 800],
    lossRate: 0.15,
    duplicateRate: 0.15,
    reorderRate: 0.4,
    partitioned: new Set(),
  },
} satisfies Record<string, NetworkConditions>;
