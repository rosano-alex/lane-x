// src/react-hooks.ts
import {
  ComputedNode,
  EffectNode,
  activeObserver,
  setObserver,
  createScope,
  forkLane
} from "@codigos/lane-x";
import { useRef, useState, useEffect, useMemo, useCallback } from "react";
function usePulse(pulse) {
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
function useComputed(fn) {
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
function useObserver(render) {
  const [, forceUpdate] = useState(0);
  const effectRef = useRef(null);
  if (!effectRef.current) {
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
  const effect = effectRef.current;
  const prevObserver = activeObserver;
  setObserver(effect);
  let result = null;
  try {
    result = render();
  } finally {
    setObserver(prevObserver);
  }
  return result;
}
function useEffectPulse(fn) {
  useEffect(() => {
    const effect = new EffectNode(fn);
    return () => effect.dispose();
  }, []);
}
function useScope() {
  const scopeRef = useRef(null);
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
  return scopeRef.current;
}
function useLaneXTransition() {
  const [isPending, setIsPending] = useState(false);
  const laneRef = useRef(null);
  const startTransition = useCallback((fn) => {
    if (laneRef.current && laneRef.current.status === "active") {
      laneRef.current.abort();
    }
    setIsPending(true);
    const lane = forkLane("transition");
    laneRef.current = lane;
    lane.run(fn);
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
function useLane(priority = "transition") {
  const laneRef = useRef(null);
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
  return laneRef.current;
}
export {
  useComputed,
  useEffectPulse,
  useLane,
  useLaneXTransition,
  useObserver,
  usePulse,
  useScope
};
