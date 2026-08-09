import type { Rng } from "./rng.js";
import type { NetworkConditions, PeerId, ReplicaAdapter } from "./types.js";

interface InFlight<Op> {
  readonly to: PeerId;
  readonly op: Op;
  readonly deliverAt: number;
}

/**
 * A deterministic, seeded simulation of a hostile network.
 *
 * Time is virtual — `tick()` advances the clock. No real timers, so a 60-second
 * flapping-partition scenario runs in milliseconds and reproduces exactly.
 */
export class SimulatedNetwork<Op> {
  private queue: InFlight<Op>[] = [];
  private held: InFlight<Op>[] = [];
  private clock = 0;
  readonly delivered: number[] = [];
  readonly dropped: { count: number } = { count: 0 };

  constructor(
    private readonly replicas: ReadonlyMap<PeerId, ReplicaAdapter<Op>>,
    private conditions: NetworkConditions,
    private readonly rng: Rng,
  ) {}

  setConditions(c: NetworkConditions): void {
    this.conditions = c;
  }

  /** Broadcast an op from `from` to every other replica, subject to conditions. */
  broadcast(from: PeerId, op: Op): void {
    for (const to of this.replicas.keys()) {
      if (to === from) continue;
      this.send(from, to, op);
    }
  }

  private send(from: PeerId, to: PeerId, op: Op): void {
    const { partitioned, lossRate, duplicateRate, reorderRate, latencyMs } = this.conditions;
    if (partitioned.has(from) || partitioned.has(to)) {
      this.dropped.count += 1;
      return;
    }
    if (this.rng.chance(lossRate)) {
      this.dropped.count += 1;
      return;
    }

    const [lo, hi] = latencyMs;
    const frame: InFlight<Op> = { to, op, deliverAt: this.clock + this.rng.int(lo, hi + 1) };

    if (this.rng.chance(reorderRate)) this.held.push(frame);
    else this.queue.push(frame);

    if (this.rng.chance(duplicateRate)) this.queue.push({ ...frame });
  }

  /** Advance virtual time and deliver everything now due. */
  tick(ms = 100): void {
    this.clock += ms;

    // Release a portion of held (reordered) frames back into the queue.
    const release = this.held.filter(() => this.rng.chance(0.5));
    this.held = this.held.filter((f) => !release.includes(f));
    this.queue.push(...release);

    const due = this.queue.filter((f) => f.deliverAt <= this.clock);
    this.queue = this.queue.filter((f) => f.deliverAt > this.clock);

    for (const frame of this.rng.shuffled(due)) {
      this.replicas.get(frame.to)?.apply(frame.op);
      this.delivered.push(this.clock);
    }
  }

  /**
   * Heal every partition and deliver everything, including ops lost earlier,
   * by re-gossiping full histories. Call this before asserting convergence —
   * SEC only promises replicas agree once they have seen the SAME SET of ops.
   */
  healAndSettle(): void {
    this.setConditions({
      latencyMs: [0, 0],
      lossRate: 0,
      duplicateRate: 0,
      reorderRate: 0,
      partitioned: new Set(),
    });
    for (let i = 0; i < 10; i++) this.tick(10_000);

    const all = [...this.replicas.values()];
    for (let round = 0; round < all.length + 1; round++) {
      for (const a of all) {
        for (const b of all) {
          if (a === b) continue;
          for (const op of a.ops()) b.apply(op);
        }
      }
    }
  }
}
