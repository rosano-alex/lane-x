import { Priority, Lane, PulseNode, Scope } from '@codigos/lane-x';
import * as React from 'react';

/** Reads a pulse and re-renders the component when it changes. */
declare function usePulse<T>(pulse: PulseNode<T>): T;
/** Derives a value inside a component and re-renders when its dependencies change. */
declare function useComputed<T>(fn: () => T): T;
/** Tracks the pulses read during render and re-renders when they change. */
declare function useObserver(render: () => React.ReactElement | null): React.ReactElement | null;
/** Runs a side effect that reruns when the pulses it reads change. */
declare function useEffectPulse(fn: () => void): void;
/** Creates a scope that is disposed when the component unmounts. */
declare function useScope(): Scope;
/** Like React's useTransition, but for pulse writes. Writes wait in a lane and commit after the callback. */
declare function useLaneXTransition(): [boolean, (fn: () => void) => void];
/** Creates a lane that is aborted when the component unmounts. */
declare function useLane(priority?: Priority): Lane;

export { useComputed, useEffectPulse, useLane, useLaneXTransition, useObserver, usePulse, useScope };
