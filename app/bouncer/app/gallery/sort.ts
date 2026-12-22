export type SortView = {
  eye: readonly number[];
  front: readonly number[];
  right: readonly number[];
  up: readonly number[];
  limitX: number;
  limitY: number;
};

// Sent to a Blob worker as source, so keep all runtime dependencies inside.
export function sortWorker() {
  let points: Float32Array;
  let visible: Uint32Array;
  let keys: Uint32Array;
  const counts = new Uint32Array(131072);

  self.onmessage = ({
    data,
  }: MessageEvent<{ points: Float32Array } | SortView>) => {
    if ("points" in data) {
      points = data.points;
      visible = new Uint32Array(points.length / 4);
      keys = new Uint32Array(visible.length);
      return;
    }

    const { eye, front, right, up, limitX, limitY } = data;
    counts.fill(0);
    let total = 0;
    for (let i = 0; i < points.length; i += 4) {
      const x = points[i] - eye[0];
      const y = points[i + 1] - eye[1];
      const z = points[i + 2] - eye[2];
      const depth = x * front[0] + y * front[1] + z * front[2];
      // Walk.html pads the 3.4-sigma radius to cover oblique projections.
      const pad = points[i + 3] * 1.6;
      if (
        depth < 0.025 ||
        Math.abs(x * right[0] + y * right[1] + z * right[2]) >
          limitX * depth + pad ||
        Math.abs(x * up[0] + y * up[1] + z * up[2]) > limitY * depth + pad
      )
        continue;

      // Logarithmic bins retain finer depth resolution near the print.
      const key = Math.min(
        counts.length - 1,
        Math.floor(30000 * Math.log1p(depth))
      );
      counts[key]++;
      keys[total] = key;
      visible[total++] = i / 4;
    }

    let offset = 0;
    for (let k = counts.length - 1; k >= 0; k--) {
      const count = counts[k];
      counts[k] = offset;
      offset += count;
    }
    const order = new Uint32Array(total);
    for (let i = 0; i < total; i++) order[counts[keys[i]]++] = visible[i];
    self.postMessage({ order, view: data }, { transfer: [order.buffer] });
  };
}
