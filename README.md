# CRDT

A local-first collaborative knowledge tool. Block-structured documents, fully
usable offline, converging across concurrent editors with no conflict dialogs.

> **Status: week 1 scaffold.** The build plan lives in `docs/`. Weeks 2–3 are
> exercises with failing tests — that's intentional. See "Start here" below.

---

## Why local-first

Conventional collaborative apps put the source of truth on a server: your client
is a view, and when the network goes away so does the app. This project inverts
that.
Every client holds a complete copy of every document it can see. Edits apply
instantly to local state and reach other clients when the network allows.

Concretely:

- **No spinners.** Every interaction resolves against local state.
- **The network is optional.** Full editing offline — not read-only.
- **No merge conflicts.** Concurrent edits converge automatically via CRDTs.
- **The server is a relay.** It authenticates and fans out opaque bytes; it does
  not interpret document contents.

## Architecture at a glance

```
Browser
  React UI  ──intents──►  Web Worker  ──►  IndexedDB (snapshot + update log)
      ▲                   LoroDoc (WASM)
      └───deltas──────────  EphemeralStore (presence)
                                │
                          WebSocket (binary)
                                ▼
Sync server  ──  authN/authZ · append-only log · room fan-out · compaction
                 Postgres (users, docs, ACLs)  ·  S3/R2 (snapshots)
```

Full detail in [`docs/01-architecture.md`](docs/01-architecture.md) and
[`docs/02-sync-protocol.md`](docs/02-sync-protocol.md).

---

## Start here

```bash
corepack enable          # gets you pnpm
pnpm install
pnpm test                # some tests fail — see below
```

**Expected on a fresh clone:** the `g-counter`, `pn-counter`, `lww-register` and
`g-set` suites pass. Everything in `two-phase-set`, `or-set`, `rga` and the
harness fails. Those are the week 2–3 exercises.

Work in this order:

| Step | File | What you learn |
|---|---|---|
| 1 | read `packages/crdt-lab/src/g-counter.ts` | why per-replica decomposition makes merge safe |
| 2 | read `lww-register.ts` | why LWW is lossy and where that's acceptable |
| 3 | implement `two-phase-set.ts` | tombstones, and why removal is permanent |
| 4 | implement `or-set.ts` | observed-remove, add-wins, and policy choices |
| 5 | implement `rga.ts` | **the real one** — identities instead of indices |
| 6 | run `test/interleaving.test.ts` | convergence ≠ intent preservation |

Then `pnpm test` goes fully green and the harness in `@crdt/harness` starts
exercising your RGA under simulated packet loss and partitions.

> Don't let an LLM write `rga.ts` for you. The entire value of weeks 2–3 is
> being the person in the interview who has actually implemented one.

---

## Packages

| Package | Purpose |
|---|---|
| `@crdt/lab` | Hand-written CRDTs. Learning scaffold, not shipped. |
| `@crdt/harness` | Seeded convergence + network-simulation test harness. Generic over document type — reused for Loro from week 6. |
| `@crdt/protocol` | Wire protocol types shared by client and sync server. |

Coming in weeks 4+: `apps/web` (editor), `apps/sync` (server), `@crdt/doc`
(Loro document model).

## Scripts

```bash
pnpm test              # everything — RED until the exercises are done
pnpm test:ci           # only the suites that are implemented
pnpm test:watch        # TDD loop
pnpm typecheck         # project-wide tsc --build
pnpm lint              # biome
pnpm format            # biome --write
pnpm verify            # what CI runs (`ci` is a reserved pnpm command name)
```

CI runs `test:ci`, not `test`, so the badge reflects work that's actually
finished rather than exercises that haven't been started. As each exercise goes
green, add it to the `test:ci` filter list in `package.json`; when all of them
are green, delete the script and point CI back at `pnpm test`.

Property tests default to 200 runs. Crank them up when hunting a rare bug:

```bash
FC_NUM_RUNS=5000 pnpm test
```

Every harness failure prints its seed. Reproduce with that seed, fix, then add
it to the regression list in [`docs/bug-log.md`](docs/bug-log.md).

## License

MIT
