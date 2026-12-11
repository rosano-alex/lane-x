/// <reference lib="webworker" />
import { GraphBridge, type BridgePort } from "./bridge";

/** Wraps a MessagePort in the bridge's port interface. */
function fromMessagePort(port: MessagePort): BridgePort {
  return {
    postMessage: (message) => port.postMessage(message),
    setListener: (listener) => {
      port.onmessage = (event: MessageEvent) => listener(event.data);
    },
    close: () => port.close(),
  };
}

/**
 * Call inside a worker. Waits for the port from connectWorker() and sets up the bridge.
 */
export function createWorkerBridge(setup: (bridge: GraphBridge) => void): void {
  const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent) => void) | null;
  };

  scope.onmessage = (event: MessageEvent) => {
    if (event.data && event.data.port instanceof MessagePort) {
      setup(new GraphBridge(fromMessagePort(event.data.port)));
    }
  };
}

/**
 * Main-thread side: opens a MessageChannel, hands one port to the worker,
 * and returns the bridge.
 */
export function connectWorker(worker: Worker): GraphBridge {
  const channel = new MessageChannel();
  worker.postMessage({ port: channel.port2 }, [channel.port2]);
  return new GraphBridge(fromMessagePort(channel.port1));
}
