// Walk.html uses Z up. Each cube is aligned to its first camera's yaw.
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
