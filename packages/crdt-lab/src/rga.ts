import { TODO } from "./todo.js";
import { type OpId, type PeerId, compareOpId, opId, opIdEq, opIdKey } from "./types.js";

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║  RGA — Replicated Growable Array.  THIS IS THE ONE THAT MATTERS.          ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 *
 * Every sequence CRDT you will ever use — Yjs's YATA, Loro's Fugue, Automerge's
 * RGA variant — is a refinement of the idea below. Implement this once by hand
 * and the libraries stop being magic.
 *
 * ── THE CORE IDEA ───────────────────────────────────────────────────────────
 * "Insert at index 3" is meaningless across replicas, because indices shift when
 * other people edit. So we never say that. Instead:
 *
 *     "insert element X immediately after the element with identity (alice, 2)"
 *
 * Identities never change, so the operation means the same thing on every
 * replica, forever, in any order. That single substitution — identity for index
 * — is the entire trick.
 *
 * ── REPRESENTATION (fixed for you; don't change it) ─────────────────────────
 * A flat array of elements in *document order*, including deleted ones.
 * Deleted elements stay as TOMBSTONES because a late-arriving operation may
 * still reference them as an origin.
 *
 * ── THE INTEGRATION RULE (this is what you implement) ───────────────────────
 * To apply `insert(id, value, originLeft)`:
 *
 *   1. Find the index just after `originLeft`  (or 0 if originLeft is null).
 *   2. Scan RIGHT while the element at the cursor has an id GREATER than `id`
 *      under `compareOpId`. Stop at the first element with a smaller id.
 *   3. Splice in at the cursor.
 *
 * Step 2 is what makes concurrent inserts at the same position converge:
 * every replica sorts the concurrent siblings by the same total order, so every
 * replica lands on the same arrangement.
 *
 * ── WHAT THIS RULE GETS WRONG (the point of the exercise) ───────────────────
 * It converges — but it does NOT preserve intent. When two peers each type a
 * *run* of characters at the same spot, this rule can interleave them
 * character-by-character into unreadable output that both replicas agree on:
 *
 *     Alice types "Hello",  Bob types "World"   ->   "HWeolrllod"
 *
 * That is the INTERLEAVING ANOMALY (Kleppmann et al., PaPoC 2019).
 * `test/interleaving.test.ts` reproduces it against your implementation.
 * Fugue — which Loro implements — is the algorithm that fixes it, and this is
 * exactly why the handbook recommends Loro over Yjs for this project.
 *
 * ── IDEMPOTENCE ─────────────────────────────────────────────────────────────
 * `apply` WILL be called with the same op more than once. Networks duplicate,
 * retries duplicate, reconnection resends. If applying twice inserts twice,
 * you do not have a CRDT. The `seen` set is there for this; use it.
 *
 * ── CAUSAL DEPENDENCIES (don't skip this — it's where the harness will bite) ─
 * An op can arrive BEFORE the op it depends on. An insert whose `originLeft`
 * you have never seen, or a delete whose target hasn't arrived, cannot be
 * placed yet.
 *
 * The wrong fix is to guess (e.g. treat a missing origin as "insert at 0").
 * That converges on a single replica and diverges across replicas the moment
 * delivery orders differ — you will see it as "works locally, breaks under
 * packet loss", which is the worst kind of bug to debug.
 *
 * The right fix is to BUFFER the op in `this.pending` and retry every time
 * something new integrates. Keep draining until no further progress is made.
 *
 * This is not a toy concern. It is exactly what Loro surfaces in production:
 * `doc.import()` returns a `pending` field listing op ranges it received but
 * could not apply. Handbook §17 has you send REQUEST_MISSING in response.
 * You are implementing that mechanism by hand, once, so you recognise it later.
 */

export type RgaOp<T> =
  | {
      readonly kind: "insert";
      readonly id: OpId;
      readonly value: T;
      readonly originLeft: OpId | null;
    }
  | { readonly kind: "delete"; readonly id: OpId; readonly target: OpId };

interface Elem<T> {
  readonly id: OpId;
  readonly value: T;
  readonly originLeft: OpId | null;
  deleted: boolean;
}

export class Rga<T> {
  /** Document order, tombstones included. */
  private elems: Elem<T>[] = [];
  /** Op ids already applied. Guards idempotence. */
  private seen = new Set<string>();
  /** Local Lamport-ish counter used to mint op ids. */
  private counter = 0;
  /** Ops in the order this replica learned them. This is your sync payload. */
  private history: RgaOp<T>[] = [];
  /** Ops received but not yet placeable — their causal dependencies are missing. */
  protected pending: RgaOp<T>[] = [];

  constructor(readonly peer: PeerId) {}

  // ─── local edits ──────────────────────────────────────────────────────────
  // These mint an op, apply it locally, and return it so a test (or a network)
  // can ship it elsewhere.

  /** Insert `value` at a *visible* index (tombstones don't count). */
  insertAt(_index: number, _value: T): RgaOp<T> {
    return TODO(
      "Rga.insertAt — mint id via this.nextId(), resolve originLeft = id of the visible " +
        "element at (index - 1) or null if index === 0, build the op, this.apply(op), return it",
    );
  }

  /** Delete the element at a *visible* index. */
  deleteAt(_index: number): RgaOp<T> {
    return TODO(
      "Rga.deleteAt — resolve the visible element at index, build a delete op targeting " +
        "its id, this.apply(op), return it",
    );
  }

  // ─── the integration point ────────────────────────────────────────────────

  /**
   * Apply an op from anywhere — local or remote, first time or fifth time.
   * MUST be idempotent. MUST NOT depend on delivery order.
   */
  apply(_op: RgaOp<T>): void {
    TODO(
      `Rga.apply
  (1) return early if !this.markSeen(op.id)
  (2) this.record(op)
  (3) try to integrate it
  (4) if its causal dependency is missing (an insert whose originLeft is unknown,
      or a delete whose target is unknown) push it to this.pending instead
  (5) after any successful integration, drain this.pending repeatedly until no
      further progress is made

  INTEGRATION RULE (insert):
      i = indexOfId(originLeft) + 1
      while compareOpId(elems[i].id, op.id) > 0: i++
      splice the new element in at i

  INTEGRATION RULE (delete):
      find the target and set deleted = true.
      Tombstone it — do NOT splice it out. A later op may still name it as an origin.`,
    );
  }

  // ─── reads (implemented for you) ──────────────────────────────────────────

  /** Every op this replica knows, for shipping to a peer. */
  ops(): readonly RgaOp<T>[] {
    return this.history;
  }

  /** Visible values, in document order. */
  toArray(): T[] {
    return this.elems.filter((e) => !e.deleted).map((e) => e.value);
  }

  /** Serialised visible state. Two replicas converge iff these strings match. */
  snapshot(): string {
    return JSON.stringify(this.toArray());
  }

  get length(): number {
    return this.elems.reduce((n, e) => (e.deleted ? n : n + 1), 0);
  }

  // ─── helpers you'll want (implemented for you) ────────────────────────────

  protected nextId(): OpId {
    this.counter += 1;
    return opId(this.peer, this.counter);
  }

  /** Physical index of the element with this id, or -1. */
  protected indexOfId(id: OpId | null): number {
    if (id === null) return -1;
    return this.elems.findIndex((e) => opIdEq(e.id, id));
  }

  /** Physical index of the nth *visible* element, or -1. */
  protected physicalIndexOfVisible(visibleIndex: number): number {
    let seenVisible = -1;
    for (let i = 0; i < this.elems.length; i++) {
      const e = this.elems[i];
      if (e === undefined || e.deleted) continue;
      seenVisible += 1;
      if (seenVisible === visibleIndex) return i;
    }
    return -1;
  }

  /** Exposed so your `apply` can splice. Kept protected to discourage misuse. */
  protected insertElemAt(index: number, elem: Elem<T>): void {
    this.elems.splice(index, 0, elem);
  }

  protected elemAt(index: number): Elem<T> | undefined {
    return this.elems[index];
  }

  protected get size(): number {
    return this.elems.length;
  }

  protected markSeen(id: OpId): boolean {
    const key = opIdKey(id);
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    return true;
  }

  protected record(op: RgaOp<T>): void {
    this.history.push(op);
    this.counter = Math.max(this.counter, op.id.counter);
  }

  /** Total order over concurrent siblings. Re-exported for convenience. */
  protected static readonly cmp = compareOpId;
}

/** Convenience for string documents: build an Rga<string> of single characters. */
export const rgaFromString = (peer: PeerId, s: string): Rga<string> => {
  const doc = new Rga<string>(peer);
  [...s].forEach((ch, i) => doc.insertAt(i, ch));
  return doc;
};

export const rgaToString = (doc: Rga<string>): string => doc.toArray().join("");
