/**
 * Wire protocol — shared by client and sync server.
 *
 * Handbook §17. This file is written ahead of week 6 deliberately: designing the
 * protocol before you need it is what makes the sync layer feel obvious when you
 * get there, and it's the part interviewers dig into hardest.
 *
 * Everything here is transport-agnostic. Binary payloads are opaque to the
 * server — it authenticates, appends to a log, and fans out. That single
 * constraint is what keeps end-to-end encryption a later feature rather than a
 * rewrite (§34).
 */

export const PROTOCOL_VERSION = 1;

export type PeerId = string;
export type DocId = string;
export type Permission = "read" | "write" | "admin";

/** peerId -> highest contiguous op counter seen from that peer. */
export type VersionVector = Readonly<Record<PeerId, number>>;

/** Ranges of ops known but not yet applicable (missing causal dependencies). */
export type PeerRanges = Readonly<Record<PeerId, { start: number; end: number }>>;

// ─── client → server ────────────────────────────────────────────────────────

export interface Hello {
  readonly type: "HELLO";
  readonly protocol: number;
  readonly token: string;
  readonly docId: DocId;
  readonly vv: VersionVector;
}

export interface RequestMissing {
  readonly type: "REQUEST_MISSING";
  readonly docId: DocId;
  readonly ranges: PeerRanges;
}

// ─── server → client ────────────────────────────────────────────────────────

export interface Welcome {
  readonly type: "WELCOME";
  readonly protocol: number;
  readonly vv: VersionVector;
  readonly permission: Permission;
  readonly peerId: PeerId;
  /** Server wall clock at send time. Client uses it to estimate offset. */
  readonly serverTime: number;
}

export interface Ack {
  readonly type: "ACK";
  /** Everything up to here is durably persisted server-side. Drives the UI. */
  readonly durableUpTo: VersionVector;
}

export type ErrorCode =
  | "AUTH_FAILED"
  | "PERMISSION_DENIED"
  | "DOC_NOT_FOUND"
  | "PROTOCOL_MISMATCH"
  | "RATE_LIMITED"
  | "INTERNAL";

export interface ProtocolError {
  readonly type: "ERROR";
  readonly code: ErrorCode;
  readonly message: string;
  /** Whether the client should attempt to reconnect. */
  readonly retryable: boolean;
}

// ─── both directions ────────────────────────────────────────────────────────

/** Everything the receiver is missing, computed from exchanged version vectors. */
export interface SyncDelta {
  readonly type: "SYNC_DELTA";
  readonly docId: DocId;
  readonly payload: Uint8Array;
}

/** An incremental update emitted on local commit. */
export interface Update {
  readonly type: "UPDATE";
  readonly docId: DocId;
  readonly payload: Uint8Array;
}

/** Presence. Never persisted, never enters the document history. */
export interface Ephemeral {
  readonly type: "EPHEMERAL";
  readonly docId: DocId;
  readonly payload: Uint8Array;
}

export type ClientMessage = Hello | RequestMissing | SyncDelta | Update | Ephemeral;
export type ServerMessage = Welcome | Ack | ProtocolError | SyncDelta | Update | Ephemeral;
export type Message = ClientMessage | ServerMessage;

// ─── tuning ─────────────────────────────────────────────────────────────────

/**
 * Document updates get debounced; cursor movement gets throttled and DROPPED
 * when saturated. A stale cursor is worthless — never queue them.
 */
export const TIMING = {
  updateDebounceMs: 50,
  ephemeralThrottleMs: 30,
  ephemeralExpiryMs: 30_000,
  reconnectBaseMs: 100,
  reconnectMaxMs: 30_000,
  reconnectJitter: 0.3,
} as const;

/** Exponential backoff with jitter. §17. */
export function reconnectDelay(attempt: number, rand: () => number = Math.random): number {
  const raw = Math.min(TIMING.reconnectBaseMs * 2 ** attempt, TIMING.reconnectMaxMs);
  const jitter = raw * TIMING.reconnectJitter * (rand() * 2 - 1);
  return Math.max(0, Math.round(raw + jitter));
}

/**
 * Does `a` dominate `b`? (i.e. has `a` seen everything `b` has?)
 * If neither dominates, the two states are CONCURRENT — which is exactly the
 * case where a merge policy is required. §7.
 */
export function dominates(a: VersionVector, b: VersionVector): boolean {
  for (const peer of Object.keys(b)) {
    if ((a[peer] ?? 0) < (b[peer] ?? 0)) return false;
  }
  return true;
}

export function isConcurrent(a: VersionVector, b: VersionVector): boolean {
  return !dominates(a, b) && !dominates(b, a);
}
