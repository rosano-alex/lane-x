
import { describe, it, expect, vi } from "vitest";
import { Lane, forkLane, transition, speculate } from "../lane";
import { PulseNode } from "../pulse";
import { ComputedNode } from "../computed";

describe("Lane", () => {

  describe("basic lifecycle", () => {
    it("creates with active status", () => {
      const lane = new Lane("transition");
      expect(lane.status).toBe("active");
      expect(lane.priority).toBe("transition");
    });

    it("assigns unique ids", () => {
      const a = new Lane("sync");
      const b = new Lane("sync");
      expect(a.id).not.toBe(b.id);
    });

    it("commit() changes status to committed", () => {
      const lane = new Lane("transition");
      lane.commit();
      expect(lane.status).toBe("committed");
    });

    it("abort() changes status to aborted", () => {
      const lane = new Lane("transition");
      lane.abort();
      expect(lane.status).toBe("aborted");
    });

    it("cannot run in committed lane", () => {
      const lane = new Lane("transition");
      lane.commit();
      expect(() => lane.run(() => { })).toThrow("committed");
    });

    it("cannot commit an aborted lane", () => {
      const lane = new Lane("transition");
      lane.abort();
      expect(() => lane.commit()).toThrow("aborted");
    });

    it("abort is idempotent", () => {
      const lane = new Lane("transition");
      lane.abort();
      lane.abort();
      expect(lane.status).toBe("aborted");
    });
  });

  describe("pulse isolation", () => {
    it("run() captures pulse writes without mutating base", () => {
      const p = new PulseNode(10);
      const lane = new Lane("transition");

      lane.run(() => {
        lane.write(p, 20);
      });

      expect(p.value).toBe(10);
      expect(lane.read(p)).toBe(20);
    });

    it("commit() applies overrides to base pulses", () => {
      const p = new PulseNode(10);
      const lane = new Lane("transition");

      lane.run(() => {
        lane.write(p, 20);
      });

      lane.commit();
      expect(p.value).toBe(20);
    });

    it("abort() discards overrides", () => {
      const p = new PulseNode(10);
      const lane = new Lane("transition");

      lane.run(() => {
        lane.write(p, 20);
      });

      lane.abort();
      expect(p.value).toBe(10);
    });

    it("write() deduplicates same value", () => {
      const p = new PulseNode(10);
      const lane = new Lane("transition");
      lane.write(p, 10);

      expect(lane.pulseOverrides.has(p)).toBe(false);
    });

    it("read() falls back to base when no override", () => {
      const p = new PulseNode(42);
      const lane = new Lane("transition");
      expect(lane.read(p)).toBe(42);
    });
  });

  describe("computed in lane", () => {
    it("readComputed() recomputes dirty computeds", () => {
      const p = new PulseNode(5);
      const c = new ComputedNode(() => p.get() * 2);

      c.get();

      const lane = new Lane("transition");
      lane.dirtyComputeds.add(c);

      const result = lane.readComputed(c);
      expect(result).toBe(10);
    });

    it("readComputed() caches results", () => {
      const computeFn = vi.fn(() => 42);
      const c = new ComputedNode(computeFn);
      c.get();
      computeFn.mockClear();

      const lane = new Lane("transition");
      lane.dirtyComputeds.add(c);

      lane.readComputed(c);
      lane.readComputed(c);

      expect(computeFn).toHaveBeenCalledOnce();
    });
  });

  describe("parent lanes", () => {
    it("child lane inherits parent overrides", () => {
      const p = new PulseNode(1);
      const parent = new Lane("transition");
      parent.write(p, 2);

      const child = parent.fork();
      expect(child.read(p)).toBe(2);
    });

    it("child overrides shadow parent overrides", () => {
      const p = new PulseNode(1);
      const parent = new Lane("transition");
      parent.write(p, 2);

      const child = parent.fork();
      child.write(p, 3);

      expect(child.read(p)).toBe(3);
      expect(parent.read(p)).toBe(2);
    });

    it("fork() inherits priority by default", () => {
      const parent = new Lane("idle");
      const child = parent.fork();
      expect(child.priority).toBe("idle");
    });

    it("fork() can override priority", () => {
      const parent = new Lane("idle");
      const child = parent.fork("sync");
      expect(child.priority).toBe("sync");
    });

    it("cannot fork committed lane", () => {
      const lane = new Lane("transition");
      lane.commit();
      expect(() => lane.fork()).toThrow("committed");
    });
  });

  describe("cleanup", () => {
    it("commit() clears internal state", () => {
      const p = new PulseNode(1);
      const lane = new Lane("transition");
      lane.write(p, 2);

      lane.commit();

      expect(lane.pulseOverrides.size).toBe(0);
      expect(lane.computedCache.size).toBe(0);
      expect(lane.dirtyComputeds.size).toBe(0);
      expect(lane.pendingEffects.length).toBe(0);
    });

    it("abort() clears internal state", () => {
      const p = new PulseNode(1);
      const lane = new Lane("transition");
      lane.write(p, 2);

      lane.abort();

      expect(lane.pulseOverrides.size).toBe(0);
    });
  });
});

describe("convenience functions", () => {
  it("forkLane() creates a transition lane by default", () => {
    const lane = forkLane();
    expect(lane.priority).toBe("transition");
    expect(lane.status).toBe("active");
    lane.abort();
  });

  it("transition() runs and commits atomically", () => {
    const p = new PulseNode(0);

    transition(() => {
      p.set(99);
    });

    expect(p.value).toBe(99);
  });

  it("speculate() returns uncommitted lane", () => {
    const p = new PulseNode(0);
    const lane = speculate(() => {
    });

    expect(lane.status).toBe("active");
    lane.abort();
  });
});
