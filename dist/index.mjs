import {
  DISPOSE,
  ERROR,
  EffectNode,
  GraphBridge,
  Lane,
  LaneTypes,
  NodeFlags,
  PulseNode,
  RemoteComputed,
  RemotePulse,
  Scope,
  TRANSACTION,
  activeLane,
  activeObserver,
  activeScope,
  createScope,
  defineEffect,
  epoch,
  forkLane,
  onCleanup,
  perform,
  schedule,
  setObserver,
  speculate,
  tick,
  transition
} from "./chunk-F5XGQUBL.mjs";

// src/utils.ts
function pipe(value, ...fns) {
  return fns.reduce((acc, fn) => fn(acc), value);
}
function compose(...fns) {
  return (value) => fns.reduceRight((acc, fn) => fn(acc), value);
}

// src/computed.ts
var ComputedNode = class {
  constructor(fn) {
    this.lane = 2 /* USER */;
    this.flags = 1 /* DIRTY */;
    this.observers = [];
    this.compute = fn;
  }
  get() {
    const obs = activeObserver;
    if (obs && this.observers.indexOf(obs) === -1) {
      this.observers.push(obs);
    }
    if (activeLane) {
      return activeLane.readComputed(this);
    }
    if (this.flags & 1 /* DIRTY */) {
      this.recompute();
    }
    return this.value;
  }
  mark() {
    if (!(this.flags & 1 /* DIRTY */)) {
      this.flags |= 1 /* DIRTY */;
      for (let i = 0; i < this.observers.length; i++) {
        const observer = this.observers[i];
        if (observer) {
          observer.mark();
        }
      }
    }
  }
  run() {
    this.recompute();
  }
  recompute() {
    const prev = activeObserver;
    setObserver(this);
    try {
      const v = this.compute();
      this.value = v;
    } finally {
      setObserver(prev);
    }
    this.flags = 0 /* CLEAN */;
  }
};
export {
  ComputedNode,
  DISPOSE,
  ERROR,
  EffectNode,
  GraphBridge,
  Lane,
  LaneTypes,
  NodeFlags,
  PulseNode,
  RemoteComputed,
  RemotePulse,
  Scope,
  TRANSACTION,
  activeLane,
  activeObserver,
  activeScope,
  compose,
  createScope,
  defineEffect,
  epoch,
  forkLane,
  onCleanup,
  perform,
  pipe,
  schedule,
  setObserver,
  speculate,
  tick,
  transition
};
