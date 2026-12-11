import { ComputedNode } from "./computed";
import { PulseNode } from "./pulse";
import * as React from "react";
import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { EffectNode } from "./effect";
import { activeObserver, setObserver } from "./context";
import { Scope, createScope } from "./scope";
import { forkLane, type Priority, Lane } from "./lane";
import type { Node } from "./node";

/** Reads a pulse and re-renders the component when it changes. */
export function usePulse<T>(pulse: PulseNode<T>): T {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const effect = new EffectNode(() => {
      pulse.get();
      forceUpdate((v) => v + 1);
    });

    return () => effect.dispose();
  }, [pulse]);

  return pulse.get();
}

/** Derives a value inside a component and re-renders when its dependencies change. */
export function useComputed<T>(fn: () => T): T {
  const node = useMemo(() => new ComputedNode(fn), []);

  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const effect = new EffectNode(() => {
      node.get();
      forceUpdate((v) => v + 1);
    });

    return () => effect.dispose();
  }, [node]);

  return node.get();
}

/** Tracks the pulses read during render and re-renders when they change. */
export function useObserver(
  render: () => React.ReactElement | null,
): React.ReactElement | null {
  const [, forceUpdate] = useState(0);

  const effectRef = useRef<EffectNode | null>(null);

  if (!effectRef.current) {
    // The first run happens during render, where React forbids state updates.
    let mounted = false;
    effectRef.current = new EffectNode(() => {
      if (mounted) forceUpdate((v) => v + 1);
    });
    mounted = true;
  }

  useEffect(() => {
    return () => {
      if (effectRef.current) {
        effectRef.current.dispose();
        effectRef.current = null;
      }
    };
  }, []);

  const effect = effectRef.current as Node;

  // Restore the previous observer so nested renders don't break the outer one.
  const prevObserver = activeObserver;
  setObserver(effect);

  let result: React.ReactElement | null = null;

  try {
    result = render();
  } finally {
    setObserver(prevObserver);
  }

  return result;
}

/** Runs a side effect that reruns when the pulses it reads change. */
export function useEffectPulse(fn: () => void) {
  useEffect(() => {
    const effect = new EffectNode(fn);
    return () => effect.dispose();
  }, []);
}


/** Creates a scope that is disposed when the component unmounts. */

export function useScope(): Scope {
  const scopeRef = useRef<Scope | null>(null);

  if (!scopeRef.current) {
    scopeRef.current = createScope();
  }

  useEffect(() => {
    return () => {
      if (scopeRef.current) {
        scopeRef.current.dispose();
        scopeRef.current = null;
      }
    };
  }, []);

  return scopeRef.current!;
}

/** Like React's useTransition, but for pulse writes. Writes wait in a lane and commit after the callback. */
export function useLaneXTransition(): [boolean, (fn: () => void) => void] {
  const [isPending, setIsPending] = useState(false);
  const laneRef = useRef<Lane | null>(null);

  const startTransition = useCallback((fn: () => void) => {
    if (laneRef.current && laneRef.current.status === "active") {
      laneRef.current.abort();
    }

    setIsPending(true);

    const lane = forkLane("transition");
    laneRef.current = lane;

    lane.run(fn);

    // Commit on the next microtask so React paints the pending state first.
    Promise.resolve().then(() => {
      if (laneRef.current === lane && lane.status === "active") {
        lane.commit();
        setIsPending(false);
        laneRef.current = null;
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (laneRef.current && laneRef.current.status === "active") {
        laneRef.current.abort();
      }
    };
  }, []);

  return [isPending, startTransition];
}

/** Creates a lane that is aborted when the component unmounts. */
export function useLane(priority: Priority = "transition"): Lane {
  const laneRef = useRef<Lane | null>(null);

  if (!laneRef.current) {
    laneRef.current = forkLane(priority);
  }

  useEffect(() => {
    return () => {
      if (laneRef.current && laneRef.current.status === "active") {
        laneRef.current.abort();
      }
    };
  }, []);

  return laneRef.current!;
}
