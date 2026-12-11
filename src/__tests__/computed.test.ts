
import { describe, it, expect, vi } from "vitest";
import { ComputedNode } from "../computed";
import { PulseNode } from "../pulse";
import { EffectNode } from "../effect";
import { NodeFlags } from "../node";
import { setObserver, activeObserver } from "../context";

describe("ComputedNode", () => {

  it("computes value lazily on first get()", () => {
    const fn = vi.fn(() => 42);
    const c = new ComputedNode(fn);
    expect(fn).not.toHaveBeenCalled();
    expect(c.get()).toBe(42);
    expect(fn).toHaveBeenCalledOnce();
  });

  it("caches value on subsequent get() calls", () => {
    const fn = vi.fn(() => 42);
    const c = new ComputedNode(fn);
    c.get();
    c.get();
    c.get();
    expect(fn).toHaveBeenCalledOnce();
  });

  it("recomputes when marked dirty", () => {
    let val = 1;
    const fn = vi.fn(() => val);
    const c = new ComputedNode(fn);
    expect(c.get()).toBe(1);

    val = 2;
    c.mark();
    expect(c.get()).toBe(2);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("derives from pulse nodes", () => {
    const p = new PulseNode(3);
    const c = new ComputedNode(() => p.get() * 2);
    expect(c.get()).toBe(6);
  });

  it("tracks observers for computed-to-computed chains", () => {
    const p = new PulseNode(5);
    const c1 = new ComputedNode(() => p.get() * 2);
    const c2 = new ComputedNode(() => c1.get() + 1);

    expect(c2.get()).toBe(11);
    expect(c1.observers).toContain(c2);
  });

  it("propagates dirty marks through computed chains", () => {
    const p = new PulseNode(1);
    const c1 = new ComputedNode(() => p.get() * 10);
    const c2 = new ComputedNode(() => c1.get() + 5);

    expect(c2.get()).toBe(15);

    p.set(2);

    expect(c1.flags & NodeFlags.DIRTY).toBeTruthy();
    expect(c2.flags & NodeFlags.DIRTY).toBeTruthy();

    expect(c2.get()).toBe(25);
  });

  it("mark() is idempotent (does not propagate if already dirty)", () => {
    const markSpy = vi.fn();
    const c = new ComputedNode(() => 1);
    c.get();
    c.observers = [
      { lane: 2, flags: NodeFlags.CLEAN, mark: markSpy, run() {} },
    ];

    c.mark();
    c.mark();
    expect(markSpy).toHaveBeenCalledOnce();
  });

  it("run() triggers recompute", () => {
    let val = 1;
    const c = new ComputedNode(() => val);
    expect(c.get()).toBe(1);
    val = 2;
    c.run();
    expect(c.value).toBe(2);
  });

  it("restores observer context on throw (try/finally)", () => {
    const c = new ComputedNode(() => {
      throw new Error("boom");
    });

    const sentinel = { lane: 2, flags: NodeFlags.CLEAN, mark() {}, run() {} };
    setObserver(sentinel);

    expect(() => c.get()).toThrow("boom");

    expect(activeObserver).toBe(sentinel);
    setObserver(null);
  });

  it("tracks active observer when get() is called", () => {
    const c = new ComputedNode(() => 99);
    const obs = { lane: 2, flags: NodeFlags.CLEAN, mark: vi.fn(), run() {} };

    setObserver(obs);
    c.get();
    setObserver(null);

    expect(c.observers).toContain(obs);
  });

  it("does not duplicate observers", () => {
    const c = new ComputedNode(() => 1);
    const obs = { lane: 2, flags: NodeFlags.CLEAN, mark: vi.fn(), run() {} };

    setObserver(obs);
    c.get();
    c.get();
    c.get();
    setObserver(null);

    expect(c.observers.filter((o) => o === obs)).toHaveLength(1);
  });

  it("three-level computed chain works correctly", () => {
    const p = new PulseNode(2);
    const c1 = new ComputedNode(() => p.get() + 1);
    const c2 = new ComputedNode(() => c1.get() * 2);
    const c3 = new ComputedNode(() => c2.get() + 10);

    expect(c3.get()).toBe(16);

    p.set(5);
    expect(c3.get()).toBe(22);
  });
});
