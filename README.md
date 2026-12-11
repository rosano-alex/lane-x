# Lane-X

## A minimal, high-performance fine-grained reactive runtime. Make your app insanely fast!

Lane-X queues reactive work through four priority lanes (SYNC → USER → TRANSITION → BACKGROUND) and flushes them on a microtask. Updates land in a predictable order, and only the parts of the graph that depend on a changed value re-run. It is framework-agnostic: the core has no React or DOM dependency, and the React hooks are a separate entry point.

## Install

```bash
npm install @codigos/lane-x
# or
yarn add @codigos/lane-x
```

React is an optional peer dependency. It's only needed for `@codigos/lane-x/react`.

## Entry points

| Import | Contents | Needs |
| --- | --- | --- |
| `@codigos/lane-x` | Pulses, computeds, effects, scheduler, lanes, scopes, `GraphBridge` | Nothing |
| `@codigos/lane-x/react` | `usePulse`, `useComputed`, `useObserver`, `useEffectPulse`, `useScope`, `useLaneXTransition`, `useLane` | `react` |
| `@codigos/lane-x/worker` | `connectWorker`, `createWorkerBridge` | Web Workers (web only) |

Earlier versions exported the hooks and worker helpers from the root entry point. Move those imports to the subpaths above.

## Quick start

```ts
import { PulseNode, ComputedNode, EffectNode } from "@codigos/lane-x";

const price = new PulseNode(10);
const qty = new PulseNode(2);

const subtotal = new ComputedNode(() => price.get() * qty.get());
const tax = new ComputedNode(() => subtotal.get() * 0.07);
const total = new ComputedNode(() => subtotal.get() + tax.get());

new EffectNode(() => console.log("total =", total.get()));

qty.set(3); // logs "total = 32.1" on the next microtask
```

## React

```tsx
import { PulseNode, ComputedNode } from "@codigos/lane-x";
import { usePulse, useComputed, useLaneXTransition } from "@codigos/lane-x/react";

const celsius = new PulseNode(0);
const unit = new PulseNode<"F" | "K">("F");

const converted = new ComputedNode(() => {
  const c = celsius.get();
  return unit.get() === "F" ? c * 1.8 + 32 : c + 273.15;
});

export default function TempConverter() {
  const c = usePulse(celsius);
  const result = useComputed(() => converted.get());
  const currentUnit = usePulse(unit);
  const [isPending, startTransition] = useLaneXTransition();

  return (
    <div>
      <input
        type="number"
        value={c}
        onChange={(e) => celsius.set(Number(e.target.value))}
      />
      <select
        value={currentUnit}
        style={{ opacity: isPending ? 0.5 : 1 }}
        onChange={(e) =>
          startTransition(() => unit.set(e.target.value as "F" | "K"))
        }
      >
        <option value="F">Fahrenheit</option>
        <option value="K">Kelvin</option>
      </select>
      <p>{result.toFixed(1)}</p>
    </div>
  );
}
```

### Hooks

| Hook | Purpose |
| --- | --- |
| `usePulse(pulse)` | Subscribe to a pulse and re-render when it changes |
| `useComputed(fn)` | Derive a value from reactive sources |
| `useObserver(render)` | Track pulse reads inside a render function |
| `useEffectPulse(fn)` | Run a reactive side effect with automatically tracked dependencies |
| `useScope()` | Create a scope that is disposed when the component unmounts |
| `useLaneXTransition()` | Buffer pulse writes in a transition lane and commit them after the callback |
| `useLane(priority?)` | Create a lane tied to the component's lifetime |

## Lanes

Writes inside a lane stay in that lane until it commits:

```ts
import { forkLane, PulseNode } from "@codigos/lane-x";

const draft = new PulseNode("");
const lane = forkLane("transition");

lane.run(() => draft.set("new text")); // draft.get() is still ""
lane.commit();                         // draft.get() is now "new text"
// lane.abort() would discard the write instead
```

Reads inside `lane.run()` see the lane's pending values, and computeds recompute against them. See [docs/lanes.md](docs/lanes.md).

## Errors

An effect that throws doesn't stop the scheduler. The error goes to an `ERROR` handler on the effect's scope if one exists. Otherwise it's logged with `console.error`. See [docs/scheduler.md](docs/scheduler.md#errors-in-effects).

## React Native

The core and the hooks run in React Native. Only the Web Worker helpers are web-only. See [docs/react-native.md](docs/react-native.md) and the example app in [examples/rn-example](examples/rn-example).

## Web Workers

Run expensive computeds off the main thread with a bridge:

```ts
// main.ts
import { connectWorker } from "@codigos/lane-x/worker";
const bridge = connectWorker(new Worker("worker.js"));
const result = bridge.proxyComputed<number>("result", 0);

// worker.ts
import { createWorkerBridge } from "@codigos/lane-x/worker";
createWorkerBridge((bridge) => { /* proxy inputs, expose results */ });
```

See [docs/bridge.md](docs/bridge.md).

## Development

```bash
yarn install
yarn test        # vitest, src/__tests__
yarn typecheck   # tsc over src/
yarn build       # tsup: index, react and worker entries (ESM + CJS + types)
```

## Documentation

- [Getting started](docs/getting-started.md)
- [Core API](docs/core-api.md)
- [Scheduler](docs/scheduler.md)
- [Lanes](docs/lanes.md)
- [Scopes](docs/scopes.md)
- [React hooks](docs/react-hooks.md)
- [Bridge](docs/bridge.md)
- [React Native](docs/react-native.md)

## License

MIT
