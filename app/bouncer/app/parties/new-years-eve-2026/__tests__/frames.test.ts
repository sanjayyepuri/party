import { drawFrame, period } from "../frames";

it("animates launches and explosions inside a fixed text grid", () => {
  const frames = Array.from({ length: period }, (_, i) => drawFrame(i));
  for (const frame of frames) {
    expect(frame.split("\n").map(line => line.length)).toEqual(Array(13).fill(61));
  }
  expect(frames.join("")).toContain("^");
  expect(frames.join("")).toContain("*");
  expect(new Set(frames).size).toBeGreaterThan(60);
  expect(drawFrame(period)).toBe(drawFrame(0));
  expect(drawFrame(null)).not.toContain("^");
});
