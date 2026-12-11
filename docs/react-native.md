# React Native

The core engine and the React hooks both run in React Native. The Web Worker helpers do not, since React Native has no `Worker` or `MessageChannel`.

## What works

| Part | Import | React Native |
| --- | --- | --- |
| Pulses, computeds, effects, scopes, lanes | `@codigos/lane-x` | Yes |
| Hooks (`usePulse`, `useComputed`, …) | `@codigos/lane-x/react` | Yes |
| Bridge base class (`GraphBridge`) | `@codigos/lane-x` | Yes, over your own `BridgePort` |
| Web Worker helpers | `@codigos/lane-x/worker` | No |

The core entry point has no dependency on the DOM, Node, or `react-dom`. A React Native app that never imports `/worker` never loads any worker code.

## Install

```bash
npm install @codigos/lane-x react
```

`react` is a peer dependency. React Native already provides it.

## Usage

Put shared state in a module, and read it from components with the hooks:

```ts
// store.ts
import { PulseNode, ComputedNode } from "@codigos/lane-x";

export const quantity = new PulseNode(1);
export const unitPrice = new PulseNode(4.5);
export const total = new ComputedNode(() => quantity.get() * unitPrice.get());
```

```tsx
// App.tsx
import { Button, Text, View } from "react-native";
import { usePulse, useComputed } from "@codigos/lane-x/react";
import { quantity, total } from "./store";

export default function App() {
  const qty = usePulse(quantity);
  const sum = useComputed(() => total.get());

  return (
    <View>
      <Text>Quantity: {qty}</Text>
      <Text>Total: {sum.toFixed(2)}</Text>
      <Button title="Add one" onPress={() => quantity.set(qty + 1)} />
    </View>
  );
}
```

A full example app is in [`examples/rn-example`](../examples/rn-example).

## Metro and package exports

The package uses the `exports` field with `import` and `require` conditions. Metro reads `exports` in current Expo and React Native releases. Older Metro setups fall back to the `main` and `module` fields, which point at the same builds.

## Runtime requirements

- `queueMicrotask` must be available. The scheduler flushes effects with it. Current Hermes builds provide it; confirm on the React Native version you target.
- `performance.now()` is optional. The bridge's `ping()` uses it when present and falls back to `Date.now()`.

## Bridging to native threads

If you need the bridge on React Native, implement `BridgePort` over your thread library:

```ts
import { GraphBridge, type BridgePort, type BridgeMessage } from "@codigos/lane-x";

function createNativePort(channel: NativeChannel): BridgePort {
  return {
    postMessage: (message: BridgeMessage) => channel.send(JSON.stringify(message)),
    setListener: (listener) => channel.onMessage((raw) => listener(JSON.parse(raw))),
    close: () => channel.close(),
  };
}

const bridge = new GraphBridge(createNativePort(myChannel));
```

`NativeChannel` stands in for whichever library you use. The bridge only needs `postMessage`, a message listener, and an optional `close`.
