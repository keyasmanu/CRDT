# Sync protocol

Handbook §17. Types live in `packages/protocol/src/messages.ts`.

## Messages

| Message | Direction | Payload / purpose |
|---|---|---|
| `HELLO` | C → S | Auth token, docId, client version vector, protocol version |
| `WELCOME` | S → C | Server VV, permission, assigned peer id, server time |
| `SYNC_DELTA` | both | Binary update covering everything the receiver lacks |
| `UPDATE` | both | Incremental update from a local commit |
| `EPHEMERAL` | both | Presence. Never persisted |
| `ACK` | S → C | Server-durable watermark; drives the sync indicator |
| `REQUEST_MISSING` | C → S | Sent when `import()` reports `pending` ranges |
| `ERROR` | S → C | Auth failure, permission revoked, protocol mismatch |

## Lifecycle

```
open
 ├─► HELLO { token, docId, vv }
 ◄─┤ WELCOME { vv, permission, peerId }
 ◄─┤ SYNC_DELTA   (server → client)
 ├─► SYNC_DELTA   (client → server)
 │      ══ steady state ══
 ├─► UPDATE      (per local commit, 50ms debounce)
 ◄─┤ UPDATE      (fan-out)
 ├─► EPHEMERAL   (30ms throttle, dropped when saturated)
 ◄─┤ ACK
close
 └─► reconnect: exponential backoff + jitter, then HELLO again
```

## Rules

1. **The handshake is idempotent.** Reconnection is just the handshake again —
   there is no separate resume path to get wrong. This is the biggest
   simplification CRDTs buy you.
2. **Buffer local updates while disconnected.** Queue in IndexedDB, flush on
   reconnect. Updates are idempotent, so re-sending is always safe.
3. **Never persist ephemeral data.** Presence has a 30s expiry, which also
   handles "laptop lid closed, cursor stuck forever".
4. **Handle `pending`.** Ignoring it produces a client that looks fine and is
   silently missing data.
5. **Throttle per channel.** Updates debounce; cursors throttle and *drop*.

## Open questions

<!-- Keep this section honest. Unanswered questions here are better interview
     material than pretending you solved everything. -->

- [ ] Server-side rate limiting per connection?
- [ ] How large can a single `SYNC_DELTA` get before it needs chunking?
- [ ] Do we need per-document sequence numbers for the ACK watermark, or is a VV enough?
