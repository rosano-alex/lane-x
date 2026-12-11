import { activeObserver, setObserver } from "./context";
import { schedule } from "./scheduler";
import { NodeFlags, type Node } from "./node";
import { LaneTypes } from "./lanetypes";
import { activeScope, ERROR, type Scope } from "./scope";

export class EffectNode implements Node {
  fn: () => void;
  lane: number;
  flags = NodeFlags.DIRTY;
  // Scope that was active when the effect was created; used to route errors.
  private readonly scope: Scope | null;

  constructor(fn: () => void, lane: number = LaneTypes.USER) {
    this.fn = fn;
    this.lane = lane;
    this.scope = activeScope;
    this.run();
  }

  dispose() {
    this.flags = NodeFlags.DISPOSED;
  }

  mark() {
    if (this.flags & NodeFlags.DISPOSED) return;

    if (!(this.flags & NodeFlags.QUEUED)) {
      this.flags |= NodeFlags.QUEUED;
      schedule(this);
    }
  }

  run() {
    if (this.flags & NodeFlags.DISPOSED) return;

    const prev = activeObserver;
    setObserver(this);

    try {
      this.fn();
    } catch (error) {
      // Hand the error to an ERROR handler on the owning scope chain if one
      // exists; otherwise rethrow so the scheduler records it.
      if (this.scope && this.scope.hasHandler(ERROR)) {
        this.scope.perform(ERROR, error as Error);
      } else {
        throw error;
      }
    } finally {
      setObserver(prev);
      // Always clear these, even when fn() threw. Otherwise the effect stays
      // QUEUED forever and mark() never reschedules it.
      this.flags &= ~(NodeFlags.DIRTY | NodeFlags.QUEUED);
    }
  }
}
