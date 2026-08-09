import type { Rga, RgaOp } from "../src/rga.js";

/** Push every op `from` knows into `to`. Safe to call repeatedly (idempotent). */
export function deliver<T>(from: Rga<T>, to: Rga<T>): void {
  for (const op of from.ops()) to.apply(op);
}

/** Exchange until every replica has every op. */
export function syncAll<T>(docs: readonly Rga<T>[]): void {
  for (let round = 0; round < docs.length + 1; round++) {
    for (const a of docs) for (const b of docs) if (a !== b) deliver(a, b);
  }
}

export function snapshots<T>(docs: readonly Rga<T>[]): string[] {
  return docs.map((d) => d.snapshot());
}

/** Deliver ops in a deliberately awkward order: reversed, then duplicated. */
export function deliverHostile<T>(from: Rga<T>, to: Rga<T>): void {
  const ops: RgaOp<T>[] = [...from.ops()];
  for (const op of ops) to.apply(op);
  for (const op of [...ops].reverse()) to.apply(op);
  for (const op of ops) to.apply(op);
}
