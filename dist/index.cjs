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

// src/index.ts
var src_exports = {};
__export(src_exports, {
  ComputedNode: () => ComputedNode,
  DISPOSE: () => DISPOSE,
  ERROR: () => ERROR,
  EffectNode: () => EffectNode,
  GraphBridge: () => GraphBridge,
  Lane: () => Lane,
  LaneTypes: () => LaneTypes,
  NodeFlags: () => NodeFlags,
  PulseNode: () => PulseNode,
  RemoteComputed: () => RemoteComputed,
  RemotePulse: () => RemotePulse,
  Scope: () => Scope,
  TRANSACTION: () => TRANSACTION,
  activeLane: () => activeLane,
  activeObserver: () => activeObserver,
  activeScope: () => activeScope,
  compose: () => compose,
  createScope: () => createScope,
  defineEffect: () => defineEffect,
  epoch: () => epoch,
  forkLane: () => forkLane,
  onCleanup: () => onCleanup,
  perform: () => perform,
  pipe: () => pipe,
  schedule: () => schedule,
  setObserver: () => setObserver,
  speculate: () => speculate,
  tick: () => tick,
  transition: () => transition
});
module.exports = __toCommonJS(src_exports);

// src/context.ts
var activeObserver = null;
function setObserver(node) {
  activeObserver = node;
}

// src/clock.ts
var epoch = 0;
function tick() {
  epoch++;
}

// src/node.ts
var NodeFlags = /* @__PURE__ */ ((NodeFlags2) => {
  NodeFlags2[NodeFlags2["CLEAN"] = 0] = "CLEAN";
  NodeFlags2[NodeFlags2["DIRTY"] = 1] = "DIRTY";
  NodeFlags2[NodeFlags2["QUEUED"] = 2] = "QUEUED";
  NodeFlags2[NodeFlags2["RUNNING"] = 4] = "RUNNING";
  NodeFlags2[NodeFlags2["DISPOSED"] = 8] = "DISPOSED";
  return NodeFlags2;
})(NodeFlags || {});

// src/scope.ts
function defineEffect(name) {
  return Symbol(name);
}
var ERROR = defineEffect("error");
var DISPOSE = defineEffect("dispose");
var TRANSACTION = defineEffect("transaction");
var Scope = class _Scope {
  constructor(parent = null) {
    this.children = /* @__PURE__ */ new Set();
    this.ownedNodes = /* @__PURE__ */ new Set();
    this.cleanups = [];
    this.handlers = /* @__PURE__ */ new Map();
    this.disposed = false;
    this.parent = parent;
    if (parent) {
      parent.children.add(this);
    }
  }
  run(fn) {
    if (this.disposed) {
      throw new Error("Cannot run in a disposed scope");
    }
    setActiveScope(this);
    try {
      return fn();
    } finally {
      setActiveScope(null);
    }
  }
  fork() {
    if (this.disposed) {
      throw new Error("Cannot fork a disposed scope");
    }
    return new _Scope(this);
  }
  handle(key, handler) {
    if (this.disposed) {
      throw new Error("Cannot install handler on a disposed scope");
    }
    this.handlers.set(key, handler);
    return this;
  }
  /** True if this scope or any ancestor has a handler for `key`. */
  hasHandler(key) {
    for (let scope = this; scope; scope = scope.parent) {
      if (scope.handlers.has(key)) return true;
    }
    return false;
  }
  perform(key, payload) {
    const findHandler = (scope) => {
      var _a;
      return scope === null ? null : (_a = scope.handlers.get(key)) != null ? _a : findHandler(scope.parent);
    };
    const handler = findHandler(this);
    if (!handler) {
      if (key === ERROR) throw payload;
      throw new Error(
        `Unhandled effect: ${String(key)}. Install a handler via scope.handle() on an ancestor scope.`
      );
    }
    let result;
    let resumed = false;
    handler(payload, (value) => {
      resumed = true;
      result = value;
    });
    return resumed ? result : void 0;
  }
  own(node) {
    if (this.disposed) {
      throw new Error("Cannot register node on a disposed scope");
    }
    this.ownedNodes.add(node);
  }
  disown(node) {
    this.ownedNodes.delete(node);
  }
  onCleanup(fn) {
    if (this.disposed) {
      fn();
      return;
    }
    this.cleanups.push(fn);
  }
  dispose() {
    if (this.disposed) return;
    try {
      if (this.handlers.has(DISPOSE) || this.parent) {
        this.perform(DISPOSE, this);
      }
    } catch (e) {
    }
    for (const child of [...this.children]) {
      child.dispose();
    }
    for (const node of this.ownedNodes) {
      if ("dispose" in node && typeof node.dispose === "function") {
        node.dispose();
      } else if ("observers" in node) {
        node.observers.length = 0;
      }
    }
    this.ownedNodes.clear();
    for (const fn of this.cleanups) {
      try {
        fn();
      } catch (e) {
      }
    }
    this.cleanups.length = 0;
    if (this.parent) {
      this.parent.children.delete(this);
    }
    this.disposed = true;
  }
};
var scopeStack = [];
var activeScope = null;
function setActiveScope(scope) {
  var _a;
  if (scope === null) {
    scopeStack.pop();
    activeScope = (_a = scopeStack[scopeStack.length - 1]) != null ? _a : null;
  } else {
    scopeStack.push(scope);
    activeScope = scope;
  }
}
function createScope() {
  return new Scope(activeScope);
}
function perform(key, payload) {
  if (!activeScope) {
    throw new Error(
      `perform() called outside of any scope. Wrap your code in scope.run() to establish a scope context.`
    );
  }
  return activeScope.perform(key, payload);
}
function onCleanup(fn) {
  if (!activeScope) {
    throw new Error(
      `onCleanup() called outside of any scope. Wrap your code in scope.run() to establish a scope context.`
    );
  }
  activeScope.onCleanup(fn);
}

// src/lane.ts
var nextLaneId = 1;
var Lane = class _Lane {
  constructor(priority, parent = null) {
    this.pulseOverrides = /* @__PURE__ */ new Map();
    // Computeds evaluated in this lane; dropped when a dependency changes.
    this.computedCache = /* @__PURE__ */ new Map();
    this.dirtyComputeds = /* @__PURE__ */ new Set();
    this.pendingEffects = [];
    this.status = "active";
    this.id = nextLaneId++;
    this.priority = priority;
    this.parent = parent;
    this.scope = activeScope;
    if (this.scope) {
      this.scope.onCleanup(() => {
        if (this.status === "active") {
          this.abort();
        }
      });
    }
  }
  run(fn) {
    if (this.status !== "active") {
      throw new Error(`Cannot run in a ${this.status} lane`);
    }
    setActiveLane(this);
    try {
      return fn();
    } finally {
      setActiveLane(null);
    }
  }
  // Looks in this lane, then parents, then the base value.
  read(pulse) {
    if (this.pulseOverrides.has(pulse)) {
      return this.pulseOverrides.get(pulse);
    }
    if (this.parent) {
      return this.parent.read(pulse);
    }
    return pulse.value;
  }
  write(pulse, value) {
    const current = this.read(pulse);
    if (Object.is(current, value)) return;
    this.pulseOverrides.set(pulse, value);
    this.invalidateDownstream(pulse);
  }
  readComputed(node) {
    if (this.computedCache.has(node) && !this.dirtyComputeds.has(node)) {
      return this.computedCache.get(node);
    }
    const value = this.recompute(node);
    this.computedCache.set(node, value);
    this.dirtyComputeds.delete(node);
    return value;
  }
  commit() {
    if (this.status !== "active") {
      throw new Error(`Cannot commit a ${this.status} lane`);
    }
    this.status = "committed";
    for (const [pulse, value] of this.pulseOverrides) {
      pulse.applyBase(value);
    }
    this.cleanup();
  }
  abort() {
    if (this.status !== "active") return;
    this.status = "aborted";
    this.cleanup();
  }
  fork(priority) {
    if (this.status !== "active") {
      throw new Error(`Cannot fork a ${this.status} lane`);
    }
    return new _Lane(priority != null ? priority : this.priority, this);
  }
  recompute(node) {
    setActiveLane(this);
    const prevObserver = activeObserver;
    setObserver(node);
    let value;
    try {
      value = node.compute();
    } finally {
      setObserver(prevObserver);
      setActiveLane(null);
    }
    return value;
  }
  invalidateDownstream(pulse) {
    var _a;
    const visited = /* @__PURE__ */ new Set();
    const queue = [...pulse.observers];
    while (queue.length) {
      const node = queue.shift();
      if (visited.has(node)) continue;
      visited.add(node);
      if ("compute" in node) {
        this.dirtyComputeds.add(node);
      } else if ("dispose" in node) {
        this.pendingEffects.push(node);
      }
      if ((_a = node.observers) == null ? void 0 : _a.length) queue.push(...node.observers);
    }
  }
  cleanup() {
    this.pulseOverrides.clear();
    this.computedCache.clear();
    this.dirtyComputeds.clear();
    this.pendingEffects.length = 0;
  }
};
var laneStack = [];
var activeLane = null;
function setActiveLane(lane) {
  var _a;
  if (lane === null) {
    laneStack.pop();
    activeLane = (_a = laneStack[laneStack.length - 1]) != null ? _a : null;
  } else {
    laneStack.push(lane);
    activeLane = lane;
  }
}
function forkLane(priority = "transition") {
  return new Lane(priority, activeLane);
}
function transition(fn) {
  const lane = forkLane("transition");
  lane.run(fn);
  lane.commit();
}
function speculate(fn, priority = "transition") {
  const lane = forkLane(priority);
  lane.run(fn);
  return lane;
}

// src/pulse.ts
var PulseNode = class {
  constructor(value) {
    this.version = 0;
    this.observers = [];
    this.value = value;
  }
  get() {
    const obs = activeObserver;
    if (obs && this.observers.indexOf(obs) === -1) {
      this.observers.push(obs);
    }
    return activeLane ? activeLane.read(this) : this.value;
  }
  set(next) {
    if (activeLane) {
      activeLane.write(this, next);
      return;
    }
    this.applyBase(next);
  }
  /** Writes straight to the base value and notifies observers. */
  applyBase(next) {
    if (Object.is(this.value, next)) return;
    this.value = next;
    this.version++;
    tick();
    const observers = this.observers;
    let write = 0;
    for (let i = 0; i < observers.length; i++) {
      const obs = observers[i];
      if (obs !== void 0) {
        if (obs.flags & 8 /* DISPOSED */) continue;
        observers[write++] = obs;
        obs.mark();
      }
    }
    if (write < observers.length) observers.length = write;
  }
};

// src/lanetypes.ts
var LaneTypes = /* @__PURE__ */ ((LaneTypes2) => {
  LaneTypes2[LaneTypes2["SYNC"] = 1] = "SYNC";
  LaneTypes2[LaneTypes2["USER"] = 2] = "USER";
  LaneTypes2[LaneTypes2["TRANSITION"] = 4] = "TRANSITION";
  LaneTypes2[LaneTypes2["BACKGROUND"] = 8] = "BACKGROUND";
  return LaneTypes2;
})(LaneTypes || {});

// src/scheduler.ts
var MAX_ITERATIONS = 100;
var LANE_ORDER = [
  1 /* SYNC */,
  2 /* USER */,
  4 /* TRANSITION */,
  8 /* BACKGROUND */
];
var statusQueue = {
  [1 /* SYNC */]: [],
  [2 /* USER */]: [],
  [4 /* TRANSITION */]: [],
  [8 /* BACKGROUND */]: []
};
var flushing = false;
function schedule(node) {
  var _a;
  const queue = (_a = statusQueue[node.lane]) != null ? _a : statusQueue[node.lane] = [];
  queue.push(node);
  if (!flushing) {
    flushing = true;
    queueMicrotask(flush);
  }
}
var hasWork = () => LANE_ORDER.some((lane) => {
  var _a, _b;
  return ((_b = (_a = statusQueue[lane]) == null ? void 0 : _a.length) != null ? _b : 0) > 0;
});
function runQueue(queue) {
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (node === void 0) continue;
    try {
      node.run();
    } catch (error) {
      console.error("[lane-x] unhandled error in effect:", error);
    }
  }
  queue.length = 0;
}
function flush() {
  let iterations = 0;
  do {
    for (const lane of LANE_ORDER) {
      const queue = statusQueue[lane];
      if (queue) runQueue(queue);
    }
    iterations++;
  } while (hasWork() && iterations < MAX_ITERATIONS);
  if (hasWork()) {
    queueMicrotask(flush);
  } else {
    flushing = false;
  }
}

// src/effect.ts
var EffectNode = class {
  constructor(fn, lane = 2 /* USER */) {
    this.flags = 1 /* DIRTY */;
    this.fn = fn;
    this.lane = lane;
    this.scope = activeScope;
    this.run();
  }
  dispose() {
    this.flags = 8 /* DISPOSED */;
  }
  mark() {
    if (this.flags & 8 /* DISPOSED */) return;
    if (!(this.flags & 2 /* QUEUED */)) {
      this.flags |= 2 /* QUEUED */;
      schedule(this);
    }
  }
  run() {
    if (this.flags & 8 /* DISPOSED */) return;
    const prev = activeObserver;
    setObserver(this);
    try {
      this.fn();
    } catch (error) {
      if (this.scope && this.scope.hasHandler(ERROR)) {
        this.scope.perform(ERROR, error);
      } else {
        throw error;
      }
    } finally {
      setObserver(prev);
      this.flags &= ~(1 /* DIRTY */ | 2 /* QUEUED */);
    }
  }
};

// src/bridge.ts
var RemotePulse = class extends PulseNode {
  constructor(bridge, id, initialValue) {
    super(initialValue);
    this.connected = true;
    this.bridge = bridge;
    this.remoteId = id;
  }
  set(next) {
    if (!this.connected) {
      throw new Error(`RemotePulse '${this.remoteId}' is disconnected`);
    }
    this.bridge.send({ type: "set", id: this.remoteId, value: next });
  }
  /** Updates the local value right away, then sends the write to the remote. */
  setOptimistic(next) {
    super.set(next);
    if (this.connected) {
      this.bridge.send({ type: "set", id: this.remoteId, value: next });
    }
  }
  _receiveUpdate(value) {
    super.set(value);
  }
  _disconnect() {
    this.connected = false;
    this.observers.length = 0;
  }
};
var RemoteComputed = class {
  constructor(id, initialValue) {
    this.connected = true;
    this.remoteId = id;
    this.pulse = new PulseNode(initialValue);
  }
  get() {
    return this.pulse.get();
  }
  _receiveUpdate(value) {
    this.pulse.set(value);
  }
  _disconnect() {
    this.connected = false;
    this.pulse.observers.length = 0;
  }
};
var GraphBridge = class {
  constructor(port) {
    this.exposed = /* @__PURE__ */ new Map();
    this.proxies = /* @__PURE__ */ new Map();
    this.active = true;
    this.pendingSubscriptions = /* @__PURE__ */ new Map();
    this.pingWaiters = /* @__PURE__ */ new Map();
    this.port = port;
    this.port.setListener((data) => {
      this.onMessage(data);
    });
  }
  expose(id, node) {
    if (!this.active) {
      throw new Error("Cannot expose on a disposed bridge");
    }
    if (this.exposed.has(id)) {
      throw new Error(`Node '${id}' is already exposed on this bridge`);
    }
    const isPulse = node instanceof PulseNode;
    const kind = isPulse ? "pulse" : "computed";
    const value = isPulse ? node.value : node.get();
    let version = isPulse ? node.version : 0;
    this.send({ type: "expose", id, value, kind, version });
    let firstRun = true;
    const effect = new EffectNode(() => {
      const currentValue = isPulse ? node.get() : node.get();
      if (firstRun) {
        firstRun = false;
        return;
      }
      const currentVersion = isPulse ? node.version : ++version;
      this.send({ type: "update", id, value: currentValue, version: currentVersion });
    });
    this.exposed.set(id, { node, effect, version });
  }
  proxyPulse(id, defaultValue) {
    if (this.proxies.has(id)) {
      return this.proxies.get(id);
    }
    const proxy = new RemotePulse(this, id, defaultValue);
    this.proxies.set(id, proxy);
    this.send({ type: "subscribe", id });
    return proxy;
  }
  proxyComputed(id, defaultValue) {
    if (this.proxies.has(id)) {
      return this.proxies.get(id);
    }
    const proxy = new RemoteComputed(id, defaultValue);
    this.proxies.set(id, proxy);
    this.send({ type: "subscribe", id });
    return proxy;
  }
  awaitProxy(id, kind) {
    if (this.proxies.has(id)) {
      return Promise.resolve(this.proxies.get(id));
    }
    return new Promise((resolve) => {
      if (!this.pendingSubscriptions.has(id)) {
        this.pendingSubscriptions.set(id, []);
      }
      this.pendingSubscriptions.get(id).push({ resolve, kind });
      this.send({ type: "subscribe", id });
    });
  }
  send(msg) {
    if (!this.active) return;
    try {
      this.port.postMessage(msg);
    } catch (e) {
      this.active = false;
    }
  }
  dispose() {
    var _a, _b, _c;
    if (!this.active) return;
    for (const [id, entry] of this.exposed) {
      (_a = entry.effect) == null ? void 0 : _a.dispose();
      this.send({ type: "dispose", id });
    }
    this.exposed.clear();
    this.active = false;
    for (const proxy of this.proxies.values()) {
      proxy._disconnect();
    }
    this.proxies.clear();
    this.pendingSubscriptions.clear();
    this.pingWaiters.clear();
    try {
      (_c = (_b = this.port).close) == null ? void 0 : _c.call(_b);
    } catch (e) {
    }
  }
  /** Round-trip time to the remote, in milliseconds. */
  ping() {
    const start = now();
    return new Promise((resolve) => {
      var _a;
      const waiters = (_a = this.pingWaiters.get(start)) != null ? _a : [];
      waiters.push(resolve);
      this.pingWaiters.set(start, waiters);
      this.send({ type: "ping", timestamp: start });
    });
  }
  onMessage(msg) {
    if (!this.active) return;
    switch (msg.type) {
      case "expose": {
        let proxy = this.proxies.get(msg.id);
        if (!proxy) {
          if (msg.kind === "pulse") {
            proxy = new RemotePulse(this, msg.id, msg.value);
          } else {
            proxy = new RemoteComputed(msg.id, msg.value);
          }
          this.proxies.set(msg.id, proxy);
        } else {
          proxy._receiveUpdate(msg.value);
        }
        const pending = this.pendingSubscriptions.get(msg.id);
        if (pending) {
          for (const { resolve } of pending) {
            resolve(proxy);
          }
          this.pendingSubscriptions.delete(msg.id);
        }
        break;
      }
      case "update": {
        const proxy = this.proxies.get(msg.id);
        if (proxy) {
          proxy._receiveUpdate(msg.value);
        }
        break;
      }
      case "set": {
        const entry = this.exposed.get(msg.id);
        if (entry && entry.node instanceof PulseNode) {
          entry.node.set(msg.value);
        }
        break;
      }
      case "subscribe": {
        const entry = this.exposed.get(msg.id);
        if (entry) {
          const isPulse = entry.node instanceof PulseNode;
          const value = isPulse ? entry.node.value : entry.node.get();
          this.send({
            type: "expose",
            id: msg.id,
            value,
            kind: isPulse ? "pulse" : "computed",
            version: entry.version
          });
        }
        break;
      }
      case "unsubscribe": {
        break;
      }
      case "dispose": {
        const proxy = this.proxies.get(msg.id);
        if (proxy) {
          proxy._disconnect();
          this.proxies.delete(msg.id);
        }
        break;
      }
      case "ping": {
        this.send({ type: "pong", timestamp: msg.timestamp });
        break;
      }
      case "pong": {
        const waiters = this.pingWaiters.get(msg.timestamp);
        if (waiters) {
          this.pingWaiters.delete(msg.timestamp);
          const elapsed = now() - msg.timestamp;
          for (const resolve of waiters) resolve(elapsed);
        }
        break;
      }
    }
  }
};
function now() {
  const perf = globalThis.performance;
  return perf ? perf.now() : Date.now();
}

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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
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
});
