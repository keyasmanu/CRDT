# Document model

Handbook §16. Fill in as you build week 4.

## Block types

| Type | Properties | Notes |
|---|---|---|
| `paragraph` | `text` | |
| `heading` | `text`, `level` | |
| `todo` | `text`, `checked` | `checked` is LWW — losing a concurrent toggle is acceptable |
| `code` | `text`, `lang` | |

## Choosing the right CRDT type per field

| If losing a concurrent write would… | Use |
|---|---|
| …make a user say "where did my work go?" | sequence CRDT (`LoroText` / `LoroMovableList`) |
| …be unnoticeable | LWW map value |
| …break a hard invariant | not a CRDT — put it in Postgres |

## The child-container trap

If two offline peers each lazily create a child container under the **same map
key**, sync converges to one visible value and silently hides the other.

**Mitigation:** create all child containers at block-creation time (single
origin, no race), or use Loro's `ensureMergeable*` APIs for containers shared by
logical key.

- [ ] Write a regression test for exactly this case (handbook §27, row 2)

## Intent layer

React components never call CRDT APIs directly. Everything goes through:

```ts
insertBlockAfter(afterId, type): BlockId
editBlockText(id, index, insert): void
deleteText(id, index, len): void
moveBlock(id, newParent, index): void
setBlockProp(id, key, value): void
toggleMark(id, range, mark): void
```

This keeps the UI testable, makes undo grouping obvious, and contains the blast
radius if the CRDT library ever changes.
