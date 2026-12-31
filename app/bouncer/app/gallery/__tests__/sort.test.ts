import { sortWorker, type SortView } from "../sort";

const view: SortView = {
  eye: [0, 0, 1.5],
  front: [0, 1, 0],
  right: [1, 0, 0],
  up: [0, 0, 1],
  limitX: 1,
  limitY: 0.5,
};

function createWorker(points: number[]) {
  // Exercise exactly the source that runs in the Blob, without module scope.
  const worker = { onmessage: jest.fn(), postMessage: jest.fn() };
  new Function("self", `(${sortWorker.toString()})()`)(worker);
  worker.onmessage({ data: { points: new Float32Array(points) } });
  return (data: SortView) => {
    worker.onmessage({ data });
    const [{ order, view: returned }, transfer] =
      worker.postMessage.mock.calls.at(-1)!;
    expect(returned).toEqual(data);
    expect(transfer).toEqual({ transfer: [order.buffer] });
    return Array.from(order);
  };
}

test("culls by eye depth and both frustum limits, retaining splats overlapping the edges", () => {
  const sort = createWorker([
    0, -1, 1.5, 0, 0, 0.01, 1.5, 0, 1.2, 1, 1.5, 0, 1.2, 1, 1.5, 0.15, 0, 2,
    0.4, 0, 0, 2, 0.4, 0.1,
  ]);
  expect(sort(view)).toEqual([5, 3]);
  expect(sort({ ...view, eye: [0, 5, 1.5] })).toEqual([]);
});

test("sorts far to near with stable ties and recomputes after turning", () => {
  const sort = createWorker([
    1, 2, 1.5, 0, 2, 2, 1.5, 0, 2, 1, 1.5, 0, 0, 5, 1.5, 0,
  ]);
  expect(sort(view)).toEqual([3, 0, 1]);
  expect(sort({ ...view, front: [1, 0, 0], right: [0, -1, 0] })).toEqual([
    1, 2,
  ]);
  expect(sort(view)).toEqual([3, 0, 1]);
});
