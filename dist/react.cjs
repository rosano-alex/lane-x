"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/react.ts
var react_exports = {};
__export(react_exports, {
  useComputed: () => useComputed,
  useEffectPulse: () => useEffectPulse,
  useLane: () => useLane,
  useLaneXTransition: () => useLaneXTransition,
  useObserver: () => useObserver,
  usePulse: () => usePulse,
  useScope: () => useScope
});
module.exports = __toCommonJS(react_exports);

// src/react-hooks.ts
var import_lane_x = require("@codigos/lane-x");
var import_react = require("react");
function usePulse(pulse) {
  const [, forceUpdate] = (0, import_react.useState)(0);
  (0, import_react.useEffect)(() => {
    const effect = new import_lane_x.EffectNode(() => {
      pulse.get();
      forceUpdate((v) => v + 1);
    });
    return () => effect.dispose();
  }, [pulse]);
  return pulse.get();
}
function useComputed(fn) {
  const node = (0, import_react.useMemo)(() => new import_lane_x.ComputedNode(fn), []);
  const [, forceUpdate] = (0, import_react.useState)(0);
  (0, import_react.useEffect)(() => {
    const effect = new import_lane_x.EffectNode(() => {
      node.get();
      forceUpdate((v) => v + 1);
    });
    return () => effect.dispose();
  }, [node]);
  return node.get();
}
function useObserver(render) {
  const [, forceUpdate] = (0, import_react.useState)(0);
  const effectRef = (0, import_react.useRef)(null);
  if (!effectRef.current) {
    let mounted = false;
    effectRef.current = new import_lane_x.EffectNode(() => {
      if (mounted) forceUpdate((v) => v + 1);
    });
    mounted = true;
  }
  (0, import_react.useEffect)(() => {
    return () => {
      if (effectRef.current) {
        effectRef.current.dispose();
        effectRef.current = null;
      }
    };
  }, []);
  const effect = effectRef.current;
  const prevObserver = import_lane_x.activeObserver;
  (0, import_lane_x.setObserver)(effect);
  let result = null;
  try {
    result = render();
  } finally {
    (0, import_lane_x.setObserver)(prevObserver);
  }
  return result;
}
function useEffectPulse(fn) {
  (0, import_react.useEffect)(() => {
    const effect = new import_lane_x.EffectNode(fn);
    return () => effect.dispose();
  }, []);
}
function useScope() {
  const scopeRef = (0, import_react.useRef)(null);
  if (!scopeRef.current) {
    scopeRef.current = (0, import_lane_x.createScope)();
  }
  (0, import_react.useEffect)(() => {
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
  const [isPending, setIsPending] = (0, import_react.useState)(false);
  const laneRef = (0, import_react.useRef)(null);
  const startTransition = (0, import_react.useCallback)((fn) => {
    if (laneRef.current && laneRef.current.status === "active") {
      laneRef.current.abort();
    }
    setIsPending(true);
    const lane = (0, import_lane_x.forkLane)("transition");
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
  (0, import_react.useEffect)(() => {
    return () => {
      if (laneRef.current && laneRef.current.status === "active") {
        laneRef.current.abort();
      }
    };
  }, []);
  return [isPending, startTransition];
}
function useLane(priority = "transition") {
  const laneRef = (0, import_react.useRef)(null);
  if (!laneRef.current) {
    laneRef.current = (0, import_lane_x.forkLane)(priority);
  }
  (0, import_react.useEffect)(() => {
    return () => {
      if (laneRef.current && laneRef.current.status === "active") {
        laneRef.current.abort();
      }
    };
  }, []);
  return laneRef.current;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  useComputed,
  useEffectPulse,
  useLane,
  useLaneXTransition,
  useObserver,
  usePulse,
  useScope
});
