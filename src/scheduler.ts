import type { Node } from "./node";
import { LaneTypes } from "./lanetypes";

// Safety valve for effects that keep scheduling each other forever.
const MAX_ITERATIONS = 100;

// Flush order: highest priority first.
const LANE_ORDER: readonly number[] = [
  LaneTypes.SYNC,
  LaneTypes.USER,
  LaneTypes.TRANSITION,
  LaneTypes.BACKGROUND,
];

const statusQueue: Record<number, Node[]> = {
  [LaneTypes.SYNC]: [],
  [LaneTypes.USER]: [],
  [LaneTypes.TRANSITION]: [],
  [LaneTypes.BACKGROUND]: [],
};

let flushing = false;

export function schedule(node: Node) {
  const queue = statusQueue[node.lane] ?? (statusQueue[node.lane] = []);
  queue.push(node);

  if (!flushing) {
    flushing = true;
    queueMicrotask(flush);
  }
}

const hasWork = (): boolean =>
  LANE_ORDER.some((lane) => (statusQueue[lane]?.length ?? 0) > 0);

/**
 * Drains one queue. A node that throws must not stop the flush, or every
 * effect scheduled after it is lost. Errors that no ERROR handler caught are
 * reported and the remaining nodes still run.
 */
function runQueue(queue: Node[]) {
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (node === undefined) continue;
    try {
      node.run();
    } catch (error) {
      console.error("[lane-x] unhandled error in effect:", error);
    }
  }
  queue.length = 0;
}

function flush() {
  // Effects can schedule more effects, so keep running phases until the
  // queues drain. Capped to stop runaway cyclic effects.
  let iterations = 0;
  do {
    for (const lane of LANE_ORDER) {
      const queue = statusQueue[lane];
      if (queue) runQueue(queue);
    }
    iterations++;
  } while (hasWork() && iterations < MAX_ITERATIONS);

  if (hasWork()) {
    // Hit the cap with work still pending: keep flushing on a fresh
    // microtask instead of leaving it queued with no one to drain it.
    queueMicrotask(flush);
  } else {
    flushing = false;
  }
}
