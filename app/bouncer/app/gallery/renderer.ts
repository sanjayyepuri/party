import { vertexSource, fragmentSource } from "./shaders";
import { axes, type Pose } from "./tour";
import { sortWorker, type SortView } from "./sort";

type Frame = SortView & {
  early: boolean;
  width: number;
  height: number;
  focal: number;
};
type Result = { view: Frame; order: Uint32Array };

export function renderer(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  onDraw: () => void,
  onError: () => void
) {
  const program = gl.createProgram()!;
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? "Shader compilation failed");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? "Shader error");
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const eye = uniform("eye"),
    front = uniform("front"),
    right = uniform("rightDir"),
    up = uniform("upDir"),
    size = uniform("size"),
    focal = uniform("focal");
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_INT, 0, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(uniform("coeffs"), 1);
  const geometry = gl.createTexture(),
    coeffs = gl.createTexture();
  // Bind a complete placeholder until the optional SH coefficients arrive.
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, coeffs);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );

  const url = URL.createObjectURL(
    new Blob([`(${sortWorker.toString()})()`], { type: "text/javascript" })
  );
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  worker.onerror = onError;
  let count = 0;
  let pending = false,
    queued: Frame | undefined;
  function request(view: Frame) {
    if (pending) {
      queued = view;
      return;
    }
    pending = true;
    worker.postMessage(view);
  }
  let sorted: Frame | undefined;
  let instances = 0;
  function draw(view: Frame) {
    const { width: w, height: h } = view;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(eye, view.eye);
    gl.uniform3fv(front, view.front);
    gl.uniform3fv(right, view.right);
    gl.uniform3fv(up, view.up);
    gl.uniform2f(size, w, h);
    gl.uniform1f(focal, view.focal);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances);
    onDraw();
  }
  worker.onmessage = ({ data: { view, order } }: MessageEvent<Result>) => {
    gl.bufferData(gl.ARRAY_BUFFER, order, gl.STREAM_DRAW);
    instances = order.length;
    sorted = view;
    pending = false;
    if (!view.early && !queued?.early) draw(view);
    if (queued) {
      request(queued);
      queued = undefined;
    }
  };
  // 256 records per row. Upload the final short row separately to avoid
  // copying the entire model into a padded buffer.
  function upload(data: ArrayBuffer, detail: boolean) {
    const rows = Math.floor(count / 256),
      cols = detail ? 12 : 2;
    const format = detail ? gl.RGBA : gl.RGBA_INTEGER;
    const type = detail ? gl.BYTE : gl.UNSIGNED_INT;
    const pixels = detail ? new Int8Array(data) : new Uint32Array(data);
    gl.activeTexture(detail ? gl.TEXTURE1 : gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, detail ? coeffs : geometry);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      detail ? gl.RGBA8_SNORM : gl.RGBA32UI,
      256 * cols,
      Math.ceil(count / 256),
      0,
      format,
      type,
      null
    );
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      256 * cols,
      rows,
      format,
      type,
      pixels
    );
    if (count % 256)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        rows,
        (count % 256) * cols,
        1,
        format,
        type,
        pixels,
        rows * 256 * cols * 4
      );
    if (gl.getError() !== gl.NO_ERROR)
      throw Error("Gallery texture upload failed");
  }
  return {
    load(data: ArrayBuffer) {
      count = data.byteLength / 32;
      if (!Number.isInteger(count) || !count || count > 1462587)
        throw Error("Invalid H geometry");
      upload(data, false);
      // Decode only xyz and the half-precision culling radius on the CPU.
      const values = new Float32Array(data),
        half = new Uint16Array(data);
      const bounds = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const b = i * 4,
          r = half[i * 16 + 11];
        bounds[b] = values[i * 8];
        bounds[b + 1] = values[i * 8 + 1];
        bounds[b + 2] = values[i * 8 + 2];
        bounds[b + 3] =
          ((r & 1023) + (r >= 1024 ? 1024 : 0)) *
          2 ** (Math.max(1, r >> 10) - 25);
      }
      worker.postMessage({ points: bounds }, [bounds.buffer]);
    },
    detail(data: ArrayBuffer) {
      if (data.byteLength !== count * 48) throw Error("Invalid H coefficients");
      upload(data, true);
      gl.uniform1i(uniform("detail"), 1);
    },
    render(view: Pose, moving: boolean) {
      if (!count || !canvas.clientWidth || !canvas.clientHeight) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      const scale = Math.min(
        devicePixelRatio,
        Math.sqrt((moving ? 550000 : 2100000) / (w * h))
      );
      // Sort slightly beyond the edges so nearby poses can reuse the last
      // order while the worker prepares the next one. A large turn waits
      // for fresh visibility, and every stop gets an exact final sort.
      const margin = moving ? 0.24 : 0;
      const frame = {
        ...axes(view),
        early: false,
        width: Math.round(w * scale),
        height: Math.round(h * scale),
        focal: view.focal * scale,
        limitX: w / (2 * view.focal) + margin,
        limitY: h / (2 * view.focal) + margin,
      };
      if (moving && sorted) {
        const { front: facing, eye: origin } = sorted;
        const dot = frame.front.reduce((sum, x, i) => sum + x * facing[i], 0);
        if (
          dot > 0.994 &&
          Math.hypot(...frame.eye.map((x, i) => x - origin[i])) < 0.22
        ) {
          frame.early = true;
          draw(frame);
        }
      }
      request(frame);
    },
    dispose() {
      worker.terminate();
      gl.deleteTexture(geometry);
      gl.deleteTexture(coeffs);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
