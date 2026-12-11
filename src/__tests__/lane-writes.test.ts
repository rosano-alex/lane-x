import { describe, it, expect, vi, afterEach } from "vitest";
import { PulseNode } from "../pulse";
import { ComputedNode } from "../computed";
import { EffectNode } from "../effect";
import { forkLane } from "../lane";

const tick = () => new Promise<void>((r) => queueMicrotask(r));

describe("lane-buffered writes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps a lane write out of the base value until commit", () => {
    const p = new PulseNode(1);
    const lane = forkLane("transition");

    lane.run(() => p.set(5));

    expect(p.value).toBe(1);
    lane.commit();
    expect(p.value).toBe(5);
  });

  it("lets reads inside the lane see the pending value", () => {
    const p = new PulseNode(1);
    const lane = forkLane("transition");

    lane.run(() => {
      p.set(5);
      expect(p.get()).toBe(5);
    });

    expect(p.get()).toBe(1);
  });

  it("discards pending writes on abort", () => {
    const p = new PulseNode(1);
    const lane = forkLane("transition");

    lane.run(() => p.set(9));
    lane.abort();

    expect(p.get()).toBe(1);
  });

  it("recomputes computeds inside the lane against pending values", () => {
    const p = new PulseNode(1);
    const doubled = new ComputedNode(() => p.get() * 2);
    const lane = forkLane("transition");

    lane.run(() => {
      p.set(3);
      expect(doubled.get()).toBe(6);
    });

    expect(doubled.get()).toBe(2);
  });

  it("runs effects only after commit, not while the lane is writing", async () => {
    const p = new PulseNode(1);
    const seen: number[] = [];
    new EffectNode(() => {
      seen.push(p.get());
    });

    const lane = forkLane("transition");
    lane.run(() => p.set(7));
    await tick();
    expect(seen).toEqual([1]);

    lane.commit();
    await tick();
    expect(seen).toEqual([1, 7]);
  });
});
