# @crdt/lab

**Handbook weeks 2–3.** Hand-written CRDTs, built to be understood and then thrown away.

You will not ship this code. You are buying the ability to answer any question about
the system you build in weeks 4–12.

## What's here

| File | State | What to do |
|---|---|---|
| `g-counter.ts` | ✅ implemented | Read it. This is the pattern. |
| `pn-counter.ts` | ✅ implemented | Read it. Note *why* it needs two counters. |
| `lww-register.ts` | ✅ implemented | Read it. Note the deterministic tie-break. |
| `g-set.ts` | ✅ implemented | Read it. Merge is just union. |
| `two-phase-set.ts` | ✅ implemented | Read it. Note why `remove` carries no guard. |
| `or-set.ts` | ✅ implemented | Read it. Note where it stops short of ORSWOT. |
| `rga.ts` | 🔨 **stub** | Implement. This is the real one. |

## The workflow

```bash
pnpm test -- crdt-lab      # red
# ...implement...
pnpm test -- crdt-lab      # green
```

Work top to bottom. Each one teaches something the next one assumes.

## When you're done

`test/interleaving.test.ts` reproduces the interleaving anomaly against your own RGA.
That test is expected to *demonstrate the bug* — it uses `it.fails()`, so it passes
when your RGA interleaves. Screenshot the output. It goes in your blog post.

Then delete this package (or keep it in `git log` and link it from the README —
"here's the CRDT I wrote by hand before choosing Loro" is a strong artefact).
