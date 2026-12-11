
import { describe, it, expect } from "vitest";
import * as clock from "../clock";

describe("clock", () => {
  it("epoch starts as a number", () => {
    expect(typeof clock.epoch).toBe("number");
  });

  it("tick increments the epoch", () => {
    const before = clock.epoch;
    clock.tick();
    expect(clock.epoch).toBe(before + 1);
  });
});
