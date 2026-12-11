import { describe, it, expect } from "vitest";
import { GraphBridge, type BridgeMessage, type BridgePort } from "../bridge";
import { PulseNode } from "../pulse";
import { ComputedNode } from "../computed";

const tick = () => new Promise<void>((r) => queueMicrotask(r));

// Two ports wired back to back. Messages are delivered asynchronously,
// the way a real MessageChannel delivers them.
function createPortPair() {
  const make = (): BridgePort & { deliver(data: unknown): void } => {
    let listener: ((data: unknown) => void) | null = null;
    let peer: { deliver(data: unknown): void } | null = null;
    return {
      setListener(l) {
        listener = l;
      },
      postMessage(message: BridgeMessage) {
        queueMicrotask(() => peer?.deliver(message));
      },
      deliver(data) {
        listener?.(data);
      },
      connect(other: { deliver(data: unknown): void }) {
        peer = other;
      },
    } as BridgePort & { deliver(data: unknown): void };
  };

  const a = make();
  const b = make();
  (a as any).connect(b);
  (b as any).connect(a);
  return [a, b] as const;
}

async function settle() {
  for (let i = 0; i < 5; i++) await tick();
}

describe("GraphBridge", () => {
  it("mirrors an exposed pulse on the other side", async () => {
    const [portA, portB] = createPortPair();
    const left = new GraphBridge(portA);
    const right = new GraphBridge(portB);

    const count = new PulseNode(3);
    left.expose("count", count);

    const proxy = right.proxyPulse<number>("count", 0);
    await settle();

    expect(proxy.get()).toBe(3);

    count.set(4);
    await settle();
    expect(proxy.get()).toBe(4);
  });

  it("sends writes from the proxy back to the owner", async () => {
    const [portA, portB] = createPortPair();
    const left = new GraphBridge(portA);
    const right = new GraphBridge(portB);

    const count = new PulseNode(1);
    left.expose("count", count);
    const proxy = right.proxyPulse<number>("count", 0);
    await settle();

    proxy.set(10);
    await settle();

    expect(count.get()).toBe(10);
    expect(proxy.get()).toBe(10);
  });

  it("mirrors a computed through its own update messages", async () => {
    const [portA, portB] = createPortPair();
    const left = new GraphBridge(portA);
    const right = new GraphBridge(portB);

    const base = new PulseNode(2);
    left.expose("double", new ComputedNode(() => base.get() * 2));
    const proxy = right.proxyComputed<number>("double", 0);
    await settle();

    expect(proxy.get()).toBe(4);

    base.set(5);
    await settle();
    expect(proxy.get()).toBe(10);
  });

  it("tells the remote about each exposed node when disposed", async () => {
    const [portA, portB] = createPortPair();
    const left = new GraphBridge(portA);
    const right = new GraphBridge(portB);

    left.expose("count", new PulseNode(0));
    const proxy = right.proxyPulse<number>("count", 0);
    await settle();
    expect(proxy.connected).toBe(true);

    left.dispose();
    await settle();

    // Before the fix, active was set to false first, so the dispose
    // message was never sent and the proxy stayed connected.
    expect(proxy.connected).toBe(false);
    expect(() => proxy.set(1)).toThrow("disconnected");
  });

  it("measures a round trip with ping()", async () => {
    const [portA, portB] = createPortPair();
    const left = new GraphBridge(portA);
    new GraphBridge(portB);

    const elapsed = await left.ping();
    expect(elapsed).toBeGreaterThanOrEqual(0);
  });
});
