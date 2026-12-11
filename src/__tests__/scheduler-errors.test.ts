// Regression tests: an effect that throws must not stall the scheduler,
// must not leave itself stuck in the QUEUED state, and must reach an
// ERROR handler when one is installed on its scope.

import { describe, it, expect, vi, afterEach } from "vitest";
import { PulseNode } from "../pulse";
import { EffectNode } from "../effect";
import { createScope, ERROR } from "../scope";

const tick = () => new Promise<void>((r) => queueMicrotask(r));

describe("scheduler error handling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps running effects after one effect throws (no permanent stall)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const source = new PulseNode(0);
    const seen: number[] = [];

    new EffectNode(() => {
      if (source.get() === 1) throw new Error("boom");
    });
    new EffectNode(() => {
      seen.push(source.get());
    });

    source.set(1);
    await tick();

    // The second effect still ran for the write that broke the first one.
    expect(seen).toEqual([0, 1]);

    // The scheduler must still be alive for later writes.
    source.set(2);
    await tick();
    expect(seen).toEqual([0, 1, 2]);
  });

  it("re-runs a throwing effect on its next dependency change", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const source = new PulseNode(0);
    let runs = 0;

    new EffectNode(() => {
      runs++;
      if (source.get() === 1) throw new Error("boom");
    });

    source.set(1);
    await tick();
    expect(runs).toBe(2);

    // Previously the effect stayed QUEUED after throwing, so mark() never
    // rescheduled it. It must run again on the next change.
    source.set(2);
    await tick();
    expect(runs).toBe(3);
  });

  it("routes effect errors to the ERROR handler on the owning scope", async () => {
    const source = new PulseNode(0);
    const handled: unknown[] = [];
    const scope = createScope();
    scope.handle(ERROR, (err) => {
      handled.push(err);
    });

    scope.run(() => {
      new EffectNode(() => {
        if (source.get() === 1) throw new Error("handled");
      });
    });

    source.set(1);
    await tick();

    expect(handled).toHaveLength(1);
    expect((handled[0] as Error).message).toBe("handled");
    scope.dispose();
  });

  it("reports errors with no ERROR handler instead of swallowing them", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const source = new PulseNode(0);

    new EffectNode(() => {
      if (source.get() === 1) throw new Error("unhandled");
    });

    source.set(1);
    await tick();

    expect(spy).toHaveBeenCalledWith(
      "[lane-x] unhandled error in effect:",
      expect.objectContaining({ message: "unhandled" }),
    );
  });
});
