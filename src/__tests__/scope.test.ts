
import { describe, it, expect, vi } from "vitest";
import {
  Scope,
  createScope,
  perform,
  onCleanup,
  ERROR,
  DISPOSE,
  TRANSACTION,
  defineEffect,
} from "../scope";

describe("Scope", () => {

  describe("basic lifecycle", () => {
    it("creates a root scope with no parent", () => {
      const scope = new Scope();
      expect(scope.parent).toBeNull();
      expect(scope.disposed).toBe(false);
    });

    it("creates a child scope with parent", () => {
      const parent = new Scope();
      const child = new Scope(parent);
      expect(child.parent).toBe(parent);
      expect(parent.children.has(child)).toBe(true);
    });

    it("fork() creates a child scope", () => {
      const parent = new Scope();
      const child = parent.fork();
      expect(child.parent).toBe(parent);
      expect(parent.children.has(child)).toBe(true);
    });

    it("dispose() marks scope as disposed", () => {
      const scope = new Scope();
      scope.dispose();
      expect(scope.disposed).toBe(true);
    });

    it("dispose() is idempotent", () => {
      const scope = new Scope();
      scope.dispose();
      scope.dispose();
      expect(scope.disposed).toBe(true);
    });

    it("disposed scope rejects run()", () => {
      const scope = new Scope();
      scope.dispose();
      expect(() => scope.run(() => {})).toThrow("disposed");
    });

    it("disposed scope rejects fork()", () => {
      const scope = new Scope();
      scope.dispose();
      expect(() => scope.fork()).toThrow("disposed");
    });

    it("disposed scope rejects handle()", () => {
      const scope = new Scope();
      scope.dispose();
      expect(() => scope.handle(ERROR, () => {})).toThrow("disposed");
    });

    it("disposed scope rejects own()", () => {
      const scope = new Scope();
      scope.dispose();
      expect(() =>
        scope.own({ lane: 0, flags: 0, mark() {}, run() {} }),
      ).toThrow("disposed");
    });
  });

  describe("run()", () => {
    it("executes function and returns result", () => {
      const scope = new Scope();
      const result = scope.run(() => 42);
      expect(result).toBe(42);
    });

    it("handles nested scope runs", () => {
      const parent = new Scope();
      const child = parent.fork();
      const order: string[] = [];

      parent.run(() => {
        order.push("parent-start");
        child.run(() => {
          order.push("child");
        });
        order.push("parent-end");
      });

      expect(order).toEqual(["parent-start", "child", "parent-end"]);
    });
  });

  describe("cleanup", () => {
    it("onCleanup() registers callback called on dispose", () => {
      const scope = new Scope();
      const cleanup = vi.fn();
      scope.onCleanup(cleanup);

      expect(cleanup).not.toHaveBeenCalled();
      scope.dispose();
      expect(cleanup).toHaveBeenCalledOnce();
    });

    it("cleanups run in registration order", () => {
      const scope = new Scope();
      const order: number[] = [];
      scope.onCleanup(() => order.push(1));
      scope.onCleanup(() => order.push(2));
      scope.onCleanup(() => order.push(3));

      scope.dispose();
      expect(order).toEqual([1, 2, 3]);
    });

    it("onCleanup() on disposed scope runs immediately", () => {
      const scope = new Scope();
      scope.dispose();

      const cleanup = vi.fn();
      scope.onCleanup(cleanup);
      expect(cleanup).toHaveBeenCalledOnce();
    });

    it("cleanup errors are swallowed", () => {
      const scope = new Scope();
      const cleanup1 = vi.fn();
      const cleanup2 = vi.fn();
      scope.onCleanup(() => {
        throw new Error("fail");
      });
      scope.onCleanup(cleanup2);

      scope.dispose();
      expect(cleanup2).toHaveBeenCalledOnce();
    });
  });

  describe("disposal order", () => {
    it("disposes children before parent cleanups", () => {
      const order: string[] = [];
      const parent = new Scope();
      const child = parent.fork();

      child.onCleanup(() => order.push("child-cleanup"));
      parent.onCleanup(() => order.push("parent-cleanup"));

      parent.dispose();
      expect(order).toEqual(["child-cleanup", "parent-cleanup"]);
    });

    it("removes child from parent on dispose", () => {
      const parent = new Scope();
      const child = parent.fork();
      expect(parent.children.has(child)).toBe(true);

      child.dispose();
      expect(parent.children.has(child)).toBe(false);
    });
  });

  describe("algebraic effects", () => {
    it("handle() installs a handler", () => {
      const scope = new Scope();
      const handler = vi.fn();
      scope.handle(ERROR, handler);
      expect(scope.handlers.has(ERROR as symbol)).toBe(true);
    });

    it("perform() calls the nearest handler", () => {
      const scope = new Scope();
      const handler = vi.fn((_payload, resume) => resume());
      scope.handle(ERROR, handler);

      scope.perform(ERROR, new Error("test"));
      expect(handler).toHaveBeenCalledOnce();
    });

    it("perform() walks up the scope tree", () => {
      const parent = new Scope();
      const child = new Scope(parent);

      const handler = vi.fn((_payload, resume) => resume());
      parent.handle(ERROR, handler);

      child.perform(ERROR, new Error("test"));
      expect(handler).toHaveBeenCalledOnce();
    });

    it("child handler shadows parent handler", () => {
      const parent = new Scope();
      const child = new Scope(parent);

      const parentHandler = vi.fn();
      const childHandler = vi.fn((_payload, resume) => resume());
      parent.handle(ERROR, parentHandler);
      child.handle(ERROR, childHandler);

      child.perform(ERROR, new Error("test"));
      expect(childHandler).toHaveBeenCalledOnce();
      expect(parentHandler).not.toHaveBeenCalled();
    });

    it("perform() returns resume value", () => {
      const scope = new Scope();
      const key = defineEffect<string, number>("test");
      scope.handle(key, (_payload, resume) => resume(42));

      const result = scope.perform(key, "hello");
      expect(result).toBe(42);
    });

    it("perform() returns undefined when handler does not resume", () => {
      const scope = new Scope();
      const key = defineEffect<string, number>("test");
      scope.handle(key, () => {
        /* no resume */
      });

      const result = scope.perform(key, "hello");
      expect(result).toBeUndefined();
    });

    it("unhandled ERROR rethrows the error", () => {
      const scope = new Scope();
      const error = new Error("unhandled");
      expect(() => scope.perform(ERROR, error)).toThrow("unhandled");
    });

    it("unhandled non-ERROR effect throws descriptive error", () => {
      const scope = new Scope();
      const key = defineEffect<string, void>("custom");
      expect(() => scope.perform(key, "payload")).toThrow("Unhandled effect");
    });
  });

  describe("own() and disown()", () => {
    it("own() adds node to ownedNodes", () => {
      const scope = new Scope();
      const node = { lane: 0, flags: 0, mark() {}, run() {} };
      scope.own(node);
      expect(scope.ownedNodes.has(node)).toBe(true);
    });

    it("disown() removes node from ownedNodes", () => {
      const scope = new Scope();
      const node = { lane: 0, flags: 0, mark() {}, run() {} };
      scope.own(node);
      scope.disown(node);
      expect(scope.ownedNodes.has(node)).toBe(false);
    });
  });

  describe("module-level helpers", () => {
    it("createScope() creates a root scope outside of run()", () => {
      const scope = createScope();
      expect(scope.parent).toBeNull();
    });

    it("perform() outside scope throws", () => {
      expect(() => perform(ERROR, new Error("test"))).toThrow(
        "outside of any scope",
      );
    });

    it("onCleanup() outside scope throws", () => {
      expect(() => onCleanup(() => {})).toThrow("outside of any scope");
    });
  });

  describe("defineEffect", () => {
    it("creates unique symbols", () => {
      const a = defineEffect("a");
      const b = defineEffect("a"); // same name, different symbol
      expect(a).not.toBe(b);
    });
  });
});
