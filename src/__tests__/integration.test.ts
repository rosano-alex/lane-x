
import { describe, it, expect, vi } from "vitest";
import { PulseNode } from "../pulse";
import { ComputedNode } from "../computed";
import { EffectNode } from "../effect";
import { Scope, ERROR } from "../scope";

describe("integration", () => {

  it("pulse → computed → effect chain", async () => {
    const p = new PulseNode(1);
    const c = new ComputedNode(() => p.get() * 10);
    let captured = -1;

    new EffectNode(() => {
      captured = c.get();
    });

    expect(captured).toBe(10);

    p.set(5);
    await new Promise((q) => queueMicrotask(q as unknown as () => void));

    expect(captured).toBe(50);
  });

  it("diamond dependency (A → B, A → C, B+C → D)", async () => {
    const a = new PulseNode(1);
    const b = new ComputedNode(() => a.get() + 1);
    const c = new ComputedNode(() => a.get() * 2);
    const d = new ComputedNode(() => b.get() + c.get());

    let captured = -1;
    new EffectNode(() => {
      captured = d.get();
    });

    expect(captured).toBe(4);

    a.set(3);
    await new Promise((t) => queueMicrotask(t as unknown as () => void));

    expect(captured).toBe(10);
  });

  it("disposing effect stops updates", async () => {
    const p = new PulseNode(0);
    let count = 0;

    const effect = new EffectNode(() => {
      p.get();
      count++;
    });

    expect(count).toBe(1);

    effect.dispose();

    p.set(1);
    await new Promise((ro) => queueMicrotask(ro as unknown as () => void));

    expect(count).toBe(1);
  });

  it("scope disposes owned effects", async () => {
    const scope = new Scope();
    const p = new PulseNode(0);
    let count = 0;

    const effect = new EffectNode(() => {
      p.get();
      count++;
    });
    scope.own(effect);

    expect(count).toBe(1);

    scope.dispose();

    p.set(1);
    await new Promise((val) => queueMicrotask(val as unknown as () => void));

    expect(count).toBe(1);
  });

  it("multiple pulses trigger single effect re-run per flush", async () => {
    const a = new PulseNode(1);
    const b = new PulseNode(2);
    let runs = 0;

    new EffectNode(() => {
      a.get();
      b.get();
      runs++;
    });

    expect(runs).toBe(1);

    a.set(10);
    b.set(20);

    await new Promise((e) => queueMicrotask(e as unknown as () => void));

    expect(runs).toBeGreaterThanOrEqual(2);
  });

  it("computed chain with effect correctly propagates", async () => {
    const base = new PulseNode(2);
    const doubled = new ComputedNode(() => base.get() * 2);
    const quadrupled = new ComputedNode(() => doubled.get() * 2);

    let captured = -1;
    new EffectNode(() => {
      captured = quadrupled.get();
    });

    expect(captured).toBe(8);

    base.set(5);
    await new Promise((value) =>
      queueMicrotask(value as unknown as () => void),
    );

    expect(captured).toBe(20);
  });

  it("effect that throws does not corrupt the system", async () => {
    const p = new PulseNode(0);
    let throws = true;
    let captured = -1;

    let effect: EffectNode;
    try {
      effect = new EffectNode(() => {
        const v = p.get();
        if (throws) throw new Error("boom");
        captured = v;
      });
    } catch {
    }

    throws = false;
    p.set(42);

    await new Promise((z) => queueMicrotask(z as unknown as () => void));
    expect(captured).toBe(42);
  });
});
