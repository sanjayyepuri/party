// Run with Node and a trusted, local Splat-H folder. Never copy the PLY into public.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
const folder = process.argv[2];
if (!folder)
  throw Error("Usage: node scripts/bake-gallery.mjs /path/to/Splat-H");
const output = fileURLToPath(
  new URL("../public/lantern-local/", import.meta.url)
);
fs.mkdirSync(output, { recursive: true });
const read = (file) => fs.readFileSync(path.join(folder, file), "utf8");

// Reuse the trained scene's own camera calibration, decoder and depth sort.
const walk = read("Walk.html");
const worker = {};
const api = vm.compileFunction(
  walk.slice(
    walk.indexOf("const cameras="),
    walk.indexOf("const vertexSource")
  ) + "\nreturn {cameras,axes,decode,sortWorker}",
  ["self"]
)(worker);
const bytes = fs.readFileSync(path.join(folder, "Lantern-Alley-H.ply"));
const { geometry: g, color: coeff, bounds, n } = api.decode(bytes.buffer);
if (n !== 1462587) throw Error("Expected final Lantern Alley H checkpoint");
api.sortWorker();
let result;
worker.postMessage = (r) => {
  result = r;
};
worker.onmessage({ data: { points: bounds } });
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// CPU projection, degree-three spherical harmonics and back-to-front alpha
// compositing adapted from Splat-H/test-walk.cjs with full pixel sampling.
function render(eye, { front, right, up }, w) {
  const forward = front,
    downAxis = up.map((v) => -v),
    rightAxis = right,
    h = w,
    focal = w / 2,
    blur = 0.3;
  worker.onmessage({ data: { eye, front, right, up, limitX: 1, limitY: 1 } });
  const accum = new Float32Array(w * h * 3);
  for (const id of result.order) {
    const k = id * 12,
      opacity = g[k + 3];
    const delta = eye.map((e, i) => g[k + i] - e);
    const d = dot(forward, delta),
      u = dot(rightAxis, delta) / d,
      v = dot(downAxis, delta) / d;
    const x0 = u * focal + w / 2 - 0.5,
      y0 = v * focal + h / 2 - 0.5;
    const q = g.slice(k + 4, k + 8),
      len = Math.hypot(...q);
    const [r, a, b, c] = q.map((x) => x / len);
    const cols = [
      [1 - 2 * (b * b + c * c), 2 * (a * b + r * c), 2 * (a * c - r * b)],
      [2 * (a * b - r * c), 1 - 2 * (a * a + c * c), 2 * (b * c + r * a)],
      [2 * (a * c + r * b), 2 * (b * c - r * a), 1 - 2 * (a * a + b * b)],
    ];
    const grad = (axis, t) =>
      cols.map(
        (col, i) =>
          ((g[k + 8 + i] * focal) / d) *
          (dot(axis, col) - t * dot(forward, col))
      );
    const clip = (t, w) =>
        Math.min((0.65 * w) / focal, Math.max((-0.65 * w) / focal, t)),
      gx = grad(right, clip(u, w)),
      gy = grad(downAxis, clip(v, h)),
      A = dot(gx, gx) + blur,
      B = dot(gx, gy),
      C = dot(gy, gy) + blur,
      det = A * C - B * B;
    const alpha = opacity;
    const rad = Math.sqrt(Math.max(0, 2 * Math.log(255 * alpha)));
    const dx = rad * Math.sqrt(A),
      dy = rad * Math.sqrt(C);
    const length = Math.hypot(...delta);
    const [x, y, z] = delta.map((t) => t / length);
    const basis = [
      0.28209479,
      -0.48860251 * y,
      0.48860251 * z,
      -0.48860251 * x,
      1.09254843 * x * y,
      -1.09254843 * y * z,
      0.31539157 * (3 * z * z - 1),
      -1.09254843 * x * z,
      0.54627421 * (x * x - y * y),
      -0.59004359 * y * (3 * x * x - y * y),
      2.89061144 * x * y * z,
      -0.4570458 * y * (5 * z * z - 1),
      0.37317633 * z * (5 * z * z - 3),
      -0.4570458 * x * (5 * z * z - 1),
      1.44530572 * z * (x * x - y * y),
      -0.59004359 * x * (x * x - 3 * y * y),
    ];
    const color = [0, 1, 2].map((ch) =>
      Math.max(
        0,
        basis.reduce((sum, v, j) => sum + v * coeff[id * 48 + ch * 16 + j], 0.5)
      )
    );

    for (
      let j = Math.max(0, Math.ceil(y0 - dy));
      j <= Math.min(h - 1, y0 + dy);
      j++
    ) {
      const yy = j - y0;
      for (
        let i = Math.max(0, Math.ceil(x0 - dx));
        i <= Math.min(w - 1, x0 + dx);
        i++
      ) {
        const xx = i - x0;
        const t = Math.min(
          0.999,
          alpha *
            Math.exp(
              (-0.5 * (C * xx * xx - 2 * B * xx * yy + A * yy * yy)) / det
            )
        );
        if (t < 1 / 255) continue;
        for (let ch = 0; ch < 3; ch++) {
          const off = (j * w + i) * 3 + ch;
          accum[off] = accum[off] * (1 - t) + color[ch] * t;
        }
      }
    }
  }
  return Uint8ClampedArray.from(accum, (v) => 255 * v);
}

for (const [name, [eye, direction]] of Object.entries(api.cameras)) {
  // Window and Corner rotate around Approach's eye. They reuse its cube.
  if (name === "Corner" || name === "Window") continue;
  const yaw = Math.atan2(direction[0], direction[1]);
  const width = name === "Print" ? 2048 : 1536;
  // Front, right, back, left, up, down. Both poles keep the front's right
  // vector. Apply each stop's initial pitch in the browser, keeping Z up.
  for (let face = 0; face < 6; face++) {
    const axes = api.axes(
      yaw + (face < 4 ? (face * Math.PI) / 2 : 0),
      face < 4 ? 0 : face === 4 ? Math.PI / 2 : -Math.PI / 2
    );
    const file = path.join(output, name.toLowerCase() + "-" + face + ".webp");
    await sharp(render(eye, axes, width), {
      raw: { width, height: width, channels: 3 },
    })
      .webp({ quality: 94, smartSubsample: true })
      .toFile(file);
    console.log(file);
  }
}
