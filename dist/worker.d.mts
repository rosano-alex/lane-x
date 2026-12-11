import { G as GraphBridge } from './bridge-C2eBZUad.mjs';

/// <reference lib="webworker" />

/**
 * Call inside a worker. Waits for the port from connectWorker() and sets up the bridge.
 */
declare function createWorkerBridge(setup: (bridge: GraphBridge) => void): void;
/**
 * Main-thread side: opens a MessageChannel, hands one port to the worker,
 * and returns the bridge.
 */
declare function connectWorker(worker: Worker): GraphBridge;

export { connectWorker, createWorkerBridge };
