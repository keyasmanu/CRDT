# Architecture

Handbook Part III. This document is the one interviewers will read — keep it
current as decisions change, and record *why*, not just *what*.

## Components

| Component | Owns | Explicitly does not own |
|---|---|---|
| React UI | Rendering, input, virtualisation | Any knowledge of CRDTs |
| Doc store (main thread) | Plain-JS mirror for rendering | Merge logic |
| Web Worker | The `LoroDoc`, all mutations and merges, local persistence | Rendering, reconnect policy |
| Sync server | AuthN/authZ, durable append-only log, room fan-out, compaction | Understanding document bytes |

## The one constraint everything else follows from

> **The server never interprets document bytes.**

It authenticates the connection, checks the ACL, appends the payload to a log,
and broadcasts it. That is what makes end-to-end encryption an additive feature
rather than a rewrite, and it is the decision most worth defending.

## Document model

<!-- Fill in from handbook §16 once implemented (week 4). -->

```
LoroDoc
├── meta   : LoroMap            { title, icon, schemaVersion, createdAt }
└── blocks : LoroMovableTree
    └── node(id).data : LoroMap
        ├── type    : "paragraph" | "heading" | "todo" | "code" | ...
        ├── text    : LoroText          <- Fugue + Peritext
        ├── checked : boolean           <- LWW
        └── level   : number            <- LWW
```

**Why one `LoroText` per block, not one for the document:** concurrent edits in
different paragraphs touch disjoint containers, so no contention and no
cross-paragraph interleaving. It also allows per-block subscription and
rendering, which is what makes 50k blocks viable.

**Why `type` is a property, not a container kind:** turning a paragraph into a
heading becomes an LWW write rather than a delete-and-recreate that would
destroy the text and any anchored comments.

## The authority boundary

CRDTs merge; they do not reject. Anything requiring a "no" needs a server.

| Decision | Enforced by |
|---|---|
| Can this user open this document? | Server, at HELLO |
| Can this user write? | Server, per inbound update |
| Is this slug unique? | Postgres unique index |
| What does paragraph 7 say? | The CRDT |

## Decision log

| Date | Decision | Alternative rejected | Why |
|---|---|---|---|
|  | Loro over Yjs | Yjs + y-prosemirror | Fugue (non-interleaving), movable tree, native time travel |
|  | TypeScript sync server first | Rust from day 1 | Interview value is in protocol design, not language. Port in wk 10–11 and benchmark both. |
|  |  |  |  |
