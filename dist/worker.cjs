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

// src/worker.ts
var worker_exports = {};
__export(worker_exports, {
  connectWorker: () => connectWorker,
  createWorkerBridge: () => createWorkerBridge
});
module.exports = __toCommonJS(worker_exports);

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

// src/scope.ts
function defineEffect(name) {
  return Symbol(name);
}
var ERROR = defineEffect("error");
var DISPOSE = defineEffect("dispose");
var TRANSACTION = defineEffect("transaction");
var activeScope = null;

// src/lane.ts
var activeLane = null;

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

// src/worker.ts
function fromMessagePort(port) {
  return {
    postMessage: (message) => port.postMessage(message),
    setListener: (listener) => {
      port.onmessage = (event) => listener(event.data);
    },
    close: () => port.close()
  };
}
function createWorkerBridge(setup) {
  const scope = globalThis;
  scope.onmessage = (event) => {
    if (event.data && event.data.port instanceof MessagePort) {
      setup(new GraphBridge(fromMessagePort(event.data.port)));
    }
  };
}
function connectWorker(worker) {
  const channel = new MessageChannel();
  worker.postMessage({ port: channel.port2 }, [channel.port2]);
  return new GraphBridge(fromMessagePort(channel.port1));
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  connectWorker,
  createWorkerBridge
});
