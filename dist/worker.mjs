import {
  GraphBridge
} from "./chunk-F5XGQUBL.mjs";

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
export {
  connectWorker,
  createWorkerBridge
};
