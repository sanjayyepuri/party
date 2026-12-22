import { pose, walk, type Stop, type Pose, type Gaze } from "./tour";
import { renderer, modelFor } from "./renderer";

// The packed model and stills are versioned together. The source PLY stays offline.
export const galleryAssets =
  process.env.NEXT_PUBLIC_GALLERY_ASSETS ??
  "https://ri6kiujab4xsgcfr.public.blob.vercel-storage.com/h-v1";

export type Status = "loading" | "ready" | "failed" | "still";

export function createViewer(
  canvas: HTMLCanvasElement,
  status: (s: Status) => void
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) return null;
  let ready = false;
  const scene = renderer(
    canvas,
    gl,
    () => {
      if (!ready) {
        ready = true;
        status("ready");
      }
    },
    () => status("failed")
  );
  const controller = new AbortController();
  const { signal } = controller;
  let active: Stop | undefined,
    view: Pose | undefined,
    animation = 0,
    gaze: Gaze | undefined;
  const model = modelFor(gl.getParameter(gl.MAX_TEXTURE_SIZE));
  async function fetchData(name: string) {
    const response = await fetch(`${galleryAssets}/${name}.bin`, { signal });
    if (!response.ok) throw Error("Gallery unavailable");
    return response.arrayBuffer();
  }
  async function load() {
    try {
      const data = await fetchData(model);
      if (signal.aborted) return;
      scene.load(data);
      if (view) scene.render(view);
    } catch (error) {
      if (!signal.aborted) {
        console.error(error);
        status("failed");
      }
      return;
    }
    // Base RGB is usable while view-dependent lighting streams in.
    try {
      const detail = await fetchData(model + "-sh");
      if (signal.aborted) return;
      scene.detail(detail);
      if (view) scene.render(view);
    } catch (error) {
      if (!signal.aborted) console.warn(error);
    }
  }
  void load();
  // Keep the camera framed on the visible viewport. Only the canvas
  // extends beneath Safari's toolbars, with equal margins on both sides.
  const viewport = canvas.parentElement!;
  function centerCanvas() {
    const x = (canvas.clientWidth - viewport.clientWidth) / 2;
    const y = (canvas.clientHeight - viewport.clientHeight) / 2;
    if ((x > 0 || y > 0) && (scrollX !== x || scrollY !== y)) {
      window.scrollTo(x, y);
    }
  }
  function target(stop: Stop) {
    return pose(stop, viewport.clientWidth, viewport.clientHeight);
  }
  function resize() {
    centerCanvas();
    if (!active || !view) return;
    view = { ...view, focal: target(active).focal };
    scene.render(view);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener("scroll", centerCanvas, { passive: true, signal });
  return {
    show(stop: Stop) {
      cancelAnimationFrame(animation);
      active = stop;
      const to = target(stop),
        from = view ?? to;
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      const turn = Math.abs(
        to.yaw - from.yaw - 360 * Math.round((to.yaw - from.yaw) / 360)
      );
      const duration =
        !ready || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : Math.min(3800, Math.max(800 + distance * 650, turn * 20));
      gaze = undefined;
      const start = performance.now();
      function tick(now: number) {
        const t = duration ? Math.min(1, (now - start) / duration) : 1;
        view = walk(from, to, t, gaze);
        animation = t < 1 ? requestAnimationFrame(tick) : 0;
        scene.render(view);
      }
      tick(start);
    },
    turn(x: number, y: number) {
      if (!view) return;

      const speed = 180 / Math.PI / view.focal;
      gaze = {
        yaw: view.yaw - x * speed,
        pitch: Math.max(-89, Math.min(89, view.pitch + y * speed)),
      };
      view = { ...view, ...gaze };
      scene.render(view);
    },
    dispose() {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(animation);
      scene.dispose();
    },
  };
}
