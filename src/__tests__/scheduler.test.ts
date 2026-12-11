
import { describe, it, expect, vi } from "vitest";
import { schedule } from "../scheduler";
import { NodeFlags } from "../node";
import { LaneTypes } from "../lanetypes";
import type { Node } from "../node";

function makeNode(lane: number, runFn?: () => void): Node {
  return {
    lane,
    flags: NodeFlags.DIRTY | NodeFlags.QUEUED,
    mark() {},
    run: runFn ?? vi.fn(),
  };
}

describe("scheduler", () => {

  it("runs scheduled nodes on next microtask", async () => {
    const run = vi.fn();
    const node = makeNode(LaneTypes.USER, run);
    schedule(node);

    expect(run).not.toHaveBeenCalled();
    await new Promise((r) => queueMicrotask(r as unknown as () => void));
    expect(run).toHaveBeenCalledOnce();
  });

  it("runs SYNC nodes before USER nodes", async () => {
    const order: string[] = [];
    const sync = makeNode(LaneTypes.SYNC, () => order.push("sync"));
    const user = makeNode(LaneTypes.USER, () => order.push("user"));

    schedule(user);
    schedule(sync);

    await new Promise((x) => queueMicrotask(x as unknown as () => void));
    expect(order).toEqual(["sync", "user"]);
  });

  it("runs all priority phases in order", async () => {
    const order: string[] = [];
    const bg = makeNode(LaneTypes.BACKGROUND, () => order.push("bg"));
    const trans = makeNode(LaneTypes.TRANSITION, () => order.push("trans"));
    const user = makeNode(LaneTypes.USER, () => order.push("user"));
    const sync = makeNode(LaneTypes.SYNC, () => order.push("sync"));

    schedule(bg);
    schedule(trans);
    schedule(user);
    schedule(sync);

    await new Promise((r) => queueMicrotask(r as unknown as () => void));
    expect(order).toEqual(["sync", "user", "trans", "bg"]);
  });

  it("handles effects scheduled during flush (convergence loop)", async () => {
    const order: string[] = [];

    const second = makeNode(LaneTypes.USER, () => order.push("second"));
    const first = makeNode(LaneTypes.USER, () => {
      order.push("first");
      schedule(second);
    });

    schedule(first);

    await new Promise((val) => queueMicrotask(val as unknown as () => void));
    await new Promise((x) => queueMicrotask(x as unknown as () => void));

    expect(order).toContain("first");
    expect(order).toContain("second");
  });

  it("batches multiple schedules in a single flush", async () => {
    const run1 = vi.fn();
    const run2 = vi.fn();
    const node1 = makeNode(LaneTypes.USER, run1);
    const node2 = makeNode(LaneTypes.USER, run2);

    schedule(node1);
    schedule(node2);

    await new Promise((o) => queueMicrotask(o as unknown as () => void));
    expect(run1).toHaveBeenCalledOnce();
    expect(run2).toHaveBeenCalledOnce();
  });
});
