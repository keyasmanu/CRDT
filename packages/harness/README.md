# @keya/harness

The convergence test harness. **This package is infrastructure — it's written for you.**

It is deliberately generic over the document type, so the same harness tests your
hand-written RGA in week 3 and your real Loro document model from week 6 onward.
Plug in a new `ReplicaAdapter` and everything else keeps working.

## What it gives you

- `SimulatedNetwork` — injectable latency, loss, duplication, reordering, partition
- `runScenario` — drive N replicas through a random op sequence under those conditions
- `invariants` — convergence, idempotence, order-independence, no-content-loss
- `arbitraries` — fast-check generators for op sequences and network conditions

## Using it later with Loro

```ts
const adapter: ReplicaAdapter<Uint8Array> = {
  id: peerId,
  apply: (bytes) => { doc.import(bytes); },
  ops:   () => sentUpdates,
  snapshot: () => JSON.stringify(doc.toJSON()),
};
```

That's the whole integration. Handbook §24–25.
