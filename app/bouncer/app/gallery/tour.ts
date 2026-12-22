// Yaw offsets are relative to each calibrated H camera.
export const stops = [
  { name: "Entrance", eye: "entrance", yaw: 0, pitch: 0.052, lens: 0.688191 },
  { name: "Approach", eye: "approach", yaw: 0, pitch: -0.147, lens: 0.714074 },
  { name: "Window", eye: "approach", yaw: 79.244, pitch: 0, lens: 0.714074 },
  {
    name: "Corner",
    eye: "approach",
    yaw: 122.216,
    pitch: -2.865,
    lens: 0.714074,
  },
  { name: "Print", eye: "print", yaw: 0, pitch: -0.967, lens: 0.848832 },
  { name: "Garden", eye: "garden", yaw: 0, pitch: -2.579, lens: 0.68 },
  { name: "Reverse", eye: "reverse", yaw: 0, pitch: -2.292, lens: 0.68 },
  { name: "Threshold", eye: "threshold", yaw: 0, pitch: 0, lens: 0.68 },
] as const;
export type Stop = (typeof stops)[number];
export function step(index: number, direction: 1 | -1) {
  return (index + direction + stops.length) % stops.length;
}
export function camera(stop: Stop, width: number, height: number) {
  // On tall screens keep the print in frame and allow more ceiling and floor.
  const portrait = Math.max(0, Math.min(1, 2 * (1 - width / height)));
  const offset =
    stop.name === "Entrance" ? 18 : stop.name === "Approach" ? 14 : 0;
  return {
    yaw: stop.yaw - offset * portrait,
    pitch: Number(stop.pitch),
    focal: Math.min(
      height * (width / height > 1.65 ? 1.25 : 1.36),
      width * 1.04,
      Math.max(width, height * 1.05) * stop.lens
    ),
  };
}

// Metres in the Z-up reconstruction, yaw clockwise from north.
export const eyes = {
  entrance: { x: -1.28, y: -1.74, z: 1.47, yaw: 15.12265 },
  approach: { x: -1.445, y: -0.25, z: 1.5, yaw: 10.71019 },
  print: { x: -1.6, y: 0.905, z: 1.535, yaw: 0 },
  garden: { x: 2.42, y: 0.65, z: 1.55, yaw: 109.29005 },
  reverse: { x: -1.38, y: -0.16, z: 1.52, yaw: 177.13759 },
  threshold: { x: -1.08, y: -5.42, z: 1.56, yaw: 4.57392 },
};
export function pose(stop: Stop, width: number, height: number) {
  const origin = eyes[stop.eye];
  const view = camera(stop, width, height);
  return { ...origin, ...view, yaw: origin.yaw + view.yaw };
}
export type Pose = ReturnType<typeof pose>;
export type Gaze = Pick<Pose, "yaw" | "pitch">;
export function walk(a: Pose, b: Pose, t: number, gaze?: Gaze): Pose {
  if (t <= 0 || t >= 1) {
    const stop = t <= 0 ? a : b;
    return gaze ? { ...stop, yaw: gaze.yaw, pitch: gaze.pitch } : stop;
  }
  const u = t * t * (3 - 2 * t);
  const delta = b.yaw - a.yaw;
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  // Ease the footfall out at both ends and keep rotations level.
  const lift =
    0.012 *
    Math.sin(Math.PI * u) *
    Math.sin((2 * Math.PI * distance * u) / 0.72);
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u + lift,
    yaw: gaze?.yaw ?? a.yaw + (delta - 360 * Math.round(delta / 360)) * u,
    pitch: gaze?.pitch ?? a.pitch + (b.pitch - a.pitch) * u,
    focal: a.focal + (b.focal - a.focal) * u,
  };
}

export function axes(view: Pose) {
  const yaw = (view.yaw * Math.PI) / 180,
    pitch = (view.pitch * Math.PI) / 180;
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    p = Math.sin(pitch),
    q = Math.cos(pitch);
  return {
    eye: [view.x, view.y, view.z],
    right: [c, -s, 0],
    up: [-s * p, -c * p, q],
    front: [s * q, c * q, p],
  };
}
