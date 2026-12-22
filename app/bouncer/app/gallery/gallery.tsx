"use client";
import { useEffect, useRef, useState } from "react";
import { step, stops, type Stop } from "./tour";
import styles from "./gallery.module.css";

import { createViewer, galleryAssets, type Status } from "./viewer";

function SplatScene({ stop, reset }: { stop: Stop; reset: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer>>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [retry, setRetry] = useState(0);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const node = canvas.current!;
    let scene: ReturnType<typeof createViewer>;
    try {
      scene = createViewer(node, setStatus);
    } catch (error) {
      console.error(error);
      scene = null;
    }
    if (!scene) {
      queueMicrotask(() => setStatus("still"));
      return;
    }
    viewer.current = scene;
    function lost() {
      viewer.current = null;
      setStatus("still");
    }
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d"].includes(k))
        scene?.turn(
          k === "a" ? 60 : k === "d" ? -60 : 0,
          k === "w" ? 60 : k === "s" ? -60 : 0
        );
    }
    node.addEventListener("webglcontextlost", lost);
    window.addEventListener("keydown", key);
    return () => {
      node.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("keydown", key);
      scene?.dispose();
      viewer.current = null;
    };
  }, [retry]);
  useEffect(() => {
    viewer.current?.show(stop);
  }, [stop, reset, retry]);
  return (
    <>
      <canvas
        ref={canvas}
        className={styles.frame}
        data-ready={status === "ready"}
        aria-label={stop.name}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const last = drag.current;
          if (!last || last.id !== e.pointerId) return;
          viewer.current?.turn(e.clientX - last.x, e.clientY - last.y);
          last.x = e.clientX;
          last.y = e.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      {status === "still" && (
        <div
          className={styles.still}
          style={{
            backgroundImage: `url(${galleryAssets}/${stop.name.toLowerCase()}.webp)`,
          }}
        >
          <p className={styles.message}>Still view · WebGL 2 unavailable</p>
        </div>
      )}
      {status === "loading" && (
        <div className={styles.message} role="status">
          Loading {stop.name}…
        </div>
      )}
      {status === "failed" && (
        <div className={styles.message} role="alert">
          This view couldn’t load.{" "}
          <button
            onClick={() => {
              setStatus("loading");
              setRetry((r) => r + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}
    </>
  );
}

function FullscreenButton() {
  const [mode, setMode] = useState<"enter" | "exit" | null>(null);
  useEffect(() => {
    function sync() {
      if (
        document.fullscreenEnabled &&
        !matchMedia("(display-mode: standalone)").matches
      )
        setMode(document.fullscreenElement ? "exit" : "enter");
    }
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (!mode) return null;
  const exit = mode === "exit";
  return (
    <button
      className={styles.fullscreen}
      aria-label={exit ? "Exit fullscreen" : "Enter fullscreen"}
      onClick={async (e) => {
        try {
          if (exit) await document.exitFullscreen();
          else
            await e.currentTarget
              .closest("section")
              ?.requestFullscreen({ navigationUI: "hide" });
        } catch {
          setMode(null);
        }
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d={
            exit
              ? "M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5"
              : "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"
          }
        />
      </svg>
    </button>
  );
}

export default function Gallery() {
  const [index, setIndex] = useState(0);
  const [reset, setReset] = useState(0);
  const stop = stops[index];
  useEffect(() => {
    function navigate(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft") setIndex((i) => step(i, -1));
      if (e.key === "ArrowRight") setIndex((i) => step(i, 1));
      if (e.key === "Home") setReset((r) => r + 1);
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, []);
  return (
    <section
      className={styles.gallery}
      aria-label="Lantern Alley gallery"
      aria-describedby="controls"
    >
      <SplatScene stop={stop} reset={reset} />
      <h1>Lantern Alley</h1>
      <FullscreenButton />
      <p className={styles.hint} aria-hidden="true">
        Drag to look around
      </p>
      <p id="controls" className="sr-only">
        Drag or use W A S D to look around. Left and right arrows change views.
        Home recenters.
      </p>
      <nav aria-label="Gallery views">
        <button
          aria-label="Previous view"
          onClick={() => setIndex(step(index, -1))}
        >
          <svg viewBox="0 0 24 24">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <button
          aria-label="Recenter view"
          title="Recenter view"
          onClick={() => setReset((r) => r + 1)}
        >
          <span aria-live="polite" aria-atomic="true">
            {stop.name}
            <small>
              0{index + 1} / 0{stops.length}
            </small>
          </span>
        </button>
        <button aria-label="Next view" onClick={() => setIndex(step(index, 1))}>
          <svg viewBox="0 0 24 24">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </nav>
    </section>
  );
}
