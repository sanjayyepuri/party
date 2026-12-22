import { camera, stops, step } from "../tour";

test("navigation wraps in both directions", () => {
  expect(step(0, -1)).toBe(stops.length - 1);
  expect(step(stops.length - 1, 1)).toBe(0);
});
test("shared eye turns through the calibrated headings", () => {
  const views = stops.filter((s) => s.eye === "approach");
  expect(views).toHaveLength(3);
  expect(views.map((s) => Math.round(camera(s, 1600, 1000).yaw))).toEqual([
    0, 79, 122,
  ]);
});
test("framing preserves the print on phones and calibrated desktop focal length", () => {
  const print = stops.find((s) => s.name === "Print")!;
  expect(camera(print, 1600, 1000).focal).toBeCloseTo(1358.13, 1);
  expect(camera(print, 390, 844).focal).toBeLessThan(430);
});
test("portrait approach centers the work and wide screens leave room for controls", () => {
  expect(camera(stops[1], 390, 844).yaw).toBeCloseTo(-14);
  expect(camera(stops[4], 1920, 900).focal).toBeLessThan(1200);
});
