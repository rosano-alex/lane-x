
import { describe, it, expect, vi } from "vitest";
import { PulseNode } from "../pulse";
import { setObserver, activeObserver } from "../context";
import { NodeFlags } from "../node";
import type { Node } from "../node";

function makeNode(lane = 2): Node {
  return {
    lane,
    flags: NodeFlags.CLEAN,
    mark: vi.fn(),
    run: vi.fn(),
  };
}

describe("PulseNode", () => {

  it("stores initial value", () => {
    const p = new PulseNode(42);
    expect(p.value).toBe(42);
    expect(p.version).toBe(0);
  });

  it("get() returns current value", () => {
    const p = new PulseNode("hello");
    expect(p.get()).toBe("hello");
  });

  it("set() updates value and increments version", () => {
    const p = new PulseNode(0);
    p.set(5);
    expect(p.value).toBe(5);
    expect(p.version).toBe(1);
  });

  it("set() is a no-op for same value (Object.is)", () => {
    const p = new PulseNode(10);
    p.set(10);
    expect(p.version).toBe(0);
  });

  it("set() treats NaN === NaN as same value", () => {
    const p = new PulseNode(NaN);
    p.set(NaN);
    expect(p.version).toBe(0);
  });

  it("set() distinguishes +0 and -0", () => {
    const p = new PulseNode(0);
    p.set(-0);
    expect(p.version).toBe(1);
  });

  it("get() tracks observer", () => {
    const p = new PulseNode(1);
    const obs = makeNode();
    setObserver(obs);
    p.get();
    setObserver(null);
    expect(p.observers).toContain(obs);
  });

  it("get() does not duplicate observers", () => {
    const p = new PulseNode(1);
    const obs = makeNode();
    setObserver(obs);
    p.get();
    p.get();
    p.get();
    setObserver(null);
    expect(p.observers.filter((o) => o === obs)).toHaveLength(1);
  });

  it("get() does not track when no active observer", () => {
    const p = new PulseNode(1);
    p.get();
    expect(p.observers).toHaveLength(0);
  });

  it("set() calls mark() on all observers", () => {
    const p = new PulseNode(0);
    const obs1 = makeNode();
    const obs2 = makeNode();
    p.observers.push(obs1, obs2);

    p.set(1);

    expect(obs1.mark).toHaveBeenCalledOnce();
    expect(obs2.mark).toHaveBeenCalledOnce();
  });

  it("set() does not call mark() when value unchanged", () => {
    const p = new PulseNode(0);
    const obs = makeNode();
    p.observers.push(obs);

    p.set(0);

    expect(obs.mark).not.toHaveBeenCalled();
  });

  it("handles object values", () => {
    const obj = { a: 1 };
    const p = new PulseNode(obj);
    expect(p.get()).toBe(obj);

    const newObj = { a: 2 };
    p.set(newObj);
    expect(p.get()).toBe(newObj);
    expect(p.version).toBe(1);
  });

  it("set() with same reference is a no-op", () => {
    const obj = { a: 1 };
    const p = new PulseNode(obj);
    p.set(obj);
    expect(p.version).toBe(0);
  });
});
