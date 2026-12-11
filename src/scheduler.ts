import type { Node } from "./node";
import { LaneTypes } from "./lanetypes";

// Provided by every target (browsers, Node, Hermes). Declared here because
// the core's TypeScript lib has no DOM or Node typings.
declare function queueMicrotask(callback: () => void): void;
declare const console: { error(...args: unknown[]): void };

const MAX_ITERATIONS = 100;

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

// One throwing node must not drop the rest of the queue.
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
  let iterations = 0;
  do {
    for (const lane of LANE_ORDER) {
      const queue = statusQueue[lane];
      if (queue) runQueue(queue);
    }
    iterations++;
  } while (hasWork() && iterations < MAX_ITERATIONS);

  if (hasWork()) {
    // Stopped at the cap with work left over; come back for it.
    queueMicrotask(flush);
  } else {
    flushing = false;
  }
}
