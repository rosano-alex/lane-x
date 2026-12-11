
import { describe, it, expect } from "vitest";
import { activeObserver, setObserver } from "../context";
import { NodeFlags } from "../node";
import type { Node } from "../node";

function makeNode(lane = 2): Node {
  return {
    lane,
    flags: NodeFlags.CLEAN,
    mark() {},
    run() {},
  };
}

describe("context", () => {
  it("activeObserver is initially null", () => {
    expect(activeObserver).toBeNull();
  });

  it("setObserver sets and clears the active observer", () => {
    const node = makeNode();
    setObserver(node);
    expect(activeObserver).toBe(node);
    setObserver(null);
    expect(activeObserver).toBeNull();
  });

  it("setObserver can swap observers", () => {
    const a = makeNode();
    const b = makeNode();
    setObserver(a);
    expect(activeObserver).toBe(a);
    setObserver(b);
    expect(activeObserver).toBe(b);
    setObserver(null);
    expect(activeObserver).toBeNull();
  });
});
