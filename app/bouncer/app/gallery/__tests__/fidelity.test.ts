import { frameFor, modelFor } from "../renderer";
import { pose, stops } from "../tour";

test("full H is used whenever the texture can hold the packed rows", () => {
  expect(modelFor(8192)).toBe("full");
  expect(modelFor(4096)).toBe("mobile");
});
test("moving and stationary views share the display resolution and projection", () => {
  const view = pose(stops[0], 390, 844);
  const frame = frameFor(view, 390, 844, 3);
  expect(frame).toMatchObject({
    width: 1170,
    height: 2532,
    focal: view.focal * 3,
  });
  expect(frame.limitX).toBeCloseTo(390 / (2 * view.focal));
});
