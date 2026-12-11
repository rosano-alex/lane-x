# lane-x on React Native

A small Expo app that uses `@codigos/lane-x` the way a React Native app would:
pulses and computeds in a shared store, read through `usePulse` and
`useComputed`.

The library is linked from the repo root (`file:../..`), so build it first:

```bash
# from the repo root
yarn build
```

Then run the app:

```bash
cd examples/rn-example
npm install
npm start
```

Press `i` for the iOS simulator or `a` for Android.

## What it shows

- `store.ts` holds the pulses and computeds. Nothing in it is React-specific.
- `App.tsx` reads them with `usePulse` and `useComputed`. Each hook re-renders
  the component that calls it when its value changes.
- The search box keeps its text in local state and writes the query pulse, so the
  list filters without any extra wiring.

The example doesn't use `useLaneXTransition`. Keeping it to plain reads and writes
makes the store easier to follow.
