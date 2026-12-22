// Usage: node scripts/pack-gallery.mjs /path/to/trusted/Splat-H
// Only publish the four packed binaries and eight fallback WebPs. Keep source files offline.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { DataUtils } from "three";
import sharp from "sharp";

const folder = process.argv[2];
if (!folder) throw Error("Expected the local Splat-H folder");
const output = fileURLToPath(
  new URL("../public/lantern-local/", import.meta.url)
);
fs.mkdirSync(output, { recursive: true });

const stills = [
  "entrance",
  "approach",
  "window",
  "corner",
  "print",
  "reverse",
  "threshold",
  "garden",
];
// Validation IDs from compare.py are independent of the tour sequence.
const ids = { reverse: "test01", threshold: "test02", garden: "test04" };
for (const name of stills) {
  await sharp(path.join(folder, "evaluation", (ids[name] ?? name) + ".png"))
    .webp({ quality: 94 })
    .toFile(path.join(output, name + ".webp"));
}

// Use the local reference viewer's decoder: Brush's property order is lexical.
const walk = fs.readFileSync(path.join(folder, "Walk.html"), "utf8");
const decode = vm.compileFunction(
  walk.slice(
    walk.indexOf("function decode("),
    walk.indexOf("function sortWorker(")
  ) + "\nreturn decode"
)();
const {
  n,
  geometry: g,
  color,
} = decode(fs.readFileSync(path.join(folder, "Lantern-Alley-H.ply")).buffer);
if (n !== 1462587) throw Error("Expected the final Lantern Alley H checkpoint");

// Before the optional view-dependent coefficients arrive, show the trained
// color seen from Approach, or from the close viewing position for the print.
function basis(dx, dy, dz) {
  const l = Math.hypot(dx, dy, dz);
  const x = dx / l,
    y = dy / l,
    z = dz / l;
  return [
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
}

const full = Buffer.alloc(n * 32),
  sh = Buffer.alloc(n * 48);
const mobile = Buffer.alloc(n * 32),
  mobileSH = Buffer.alloc(n * 48);
let count = 0,
  print = 0,
  seed = 42;
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
for (let i = 0; i < n; i++) {
  const offset = i * 32,
    coeff = i * 48;
  const [x, y, z, alpha, r, a, b, c, sx, sy, sz] = g.subarray(
    i * 12,
    i * 12 + 11
  );
  const art =
    Math.abs(x + 1.6) < 1.15 &&
    Math.abs(y - 3.5) < 0.16 &&
    Math.abs(z - 1.54) < 0.87;
  if (art) print++;
  const weights = art
    ? basis(x + 1.6, y - 0.905, z - 1.535)
    : basis(x + 1.445, y + 0.25, z - 1.5);
  const scale = Math.max(sx, sy, sz);
  const norm = 127 / Math.hypot(r, a, b, c);
  let peak = 0;
  for (let ch = 0; ch < 3; ch++) {
    full.writeFloatLE(g[i * 12 + ch], offset + 4 * ch);
    full.writeUInt16LE(
      DataUtils.toHalfFloat(g[i * 12 + 8 + ch]),
      offset + 16 + 2 * ch
    );
    let v = 0.5;
    for (let k = 0; k < 16; k++) {
      const value = color[coeff + 16 * ch + k];
      peak = Math.max(peak, Math.abs(value));
      v += weights[k] * value;
    }
    full[offset + 12 + ch] = byte(v);
  }
  full[offset + 15] = byte(alpha);
  full.writeUInt16LE(DataUtils.toHalfFloat(3.4 * scale), offset + 22);
  for (let k = 0; k < 4; k++)
    full.writeInt8(Math.round(g[i * 12 + 4 + k] * norm), offset + 24 + k);
  full.writeFloatLE(peak / 127, offset + 28);
  if (peak)
    for (let k = 0; k < 48; k++)
      sh.writeInt8(Math.round((color[coeff + k] * 127) / peak), coeff + k);

  // Keep every print splat. Sample the rest deterministically by opacity
  // and apparent extent. Weight survivors by 1/p to preserve mean opacity.
  const extent = scale / Math.hypot(x + 1.445, y + 0.25, z - 1.5);
  const p = art ? 1 : Math.min(1, alpha * (1.05 + Math.min(0.7, extent * 70)));
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  if (seed / 2 ** 32 >= p) continue;
  full.copy(mobile, count * 32, offset, offset + 32);
  sh.copy(mobileSH, count * 48, coeff, coeff + 48);
  // Broaden the sampled splats to suppress pinholes, preserving integrated
  // opacity. The 1.4x footprint gave the best combined Entrance and Print
  // scores in a 1.0–1.55 sweep. The print itself stays byte-identical.
  if (!art) {
    const radius = 1.4;
    mobile[count * 32 + 15] = byte(alpha / (p * radius * radius));
    for (const [j, value] of [sx, sy, sz, 3.4 * scale].entries()) {
      mobile.writeUInt16LE(
        DataUtils.toHalfFloat(value * radius),
        count * 32 + 16 + 2 * j
      );
    }
  }
  count++;
}
for (const [name, data] of Object.entries({
  "full.bin": full,
  "full-sh.bin": sh,
  "mobile.bin": mobile.subarray(0, count * 32),
  "mobile-sh.bin": mobileSH.subarray(0, count * 48),
})) {
  fs.writeFileSync(path.join(output, name), data);
}
console.log({ full: n, mobile: count, print });
