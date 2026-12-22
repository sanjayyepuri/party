import { axes, pose, walk, camera, stops, step } from "../tour";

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

const view = (i: number) => pose(stops[i], 1366, 768);
test("walk translates the eye through the gallery and lands exactly at the stop", () => {
  const a = view(0),
    b = view(1);
  const mid = walk(a, b, 0.5);
  expect(mid.x).toBeCloseTo(-1.3625);
  expect(mid.y).toBeCloseTo(-0.995);
  expect(mid.focal).toBeCloseTo((a.focal + b.focal) / 2);
  expect(walk(a, b, 0)).toEqual(a);
  expect(walk(a, b, 1)).toEqual(b);
});
test("turns in place and takes the short way across north", () => {
  const a = view(1),
    b = view(2);
  expect(walk(a, b, 0.4)).toMatchObject({ x: a.x, y: a.y, z: a.z });
  expect(walk({ ...a, yaw: 350 }, { ...b, yaw: 10 }, 0.5).yaw).toBeCloseTo(360);
});

test("H uses Blender's Z-up convention throughout a turn", () => {
  const { front, up, right } = axes({ ...view(0), yaw: 90, pitch: 30 });
  expect(front[0]).toBeCloseTo(Math.sqrt(3) / 2);
  expect(front[2]).toBeCloseTo(0.5);
  expect(up[2]).toBeCloseTo(Math.sqrt(3) / 2);
  expect(right[1]).toBeCloseTo(-1);
});

test("looking around mid-stride holds the chosen gaze through arrival", () => {
  const a = view(0),
    b = view(1);
  const gaze = { yaw: -43, pitch: 14 };
  const mid = walk(a, b, 0.5, gaze);
  expect(mid).toMatchObject(gaze);
  expect(mid.y).toBeGreaterThan(a.y);
  expect(mid.y).toBeLessThan(b.y);
  expect(walk(a, b, 1, gaze)).toEqual({ ...b, ...gaze });
});
