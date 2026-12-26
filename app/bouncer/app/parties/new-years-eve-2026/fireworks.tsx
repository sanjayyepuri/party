"use client";

import { useEffect, useState } from "react";
import { drawFrame, period } from "./frames";
import styles from "./invitation.module.css";

export function Fireworks() {
  const [frame, setFrame] = useState<number | null>(null);

  useEffect(() => {
    if (!window.matchMedia) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function sync() {
      window.clearInterval(timer);
      if (motion.matches || document.hidden) {
        setFrame(null);
        return;
      }
      setFrame(34);
      timer = window.setInterval(() => {
        setFrame((current) => ((current ?? 34) + 1) % period);
      }, 1000 / 16);
    }
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div className={styles.fireworks} aria-hidden="true">
      <pre>{drawFrame(frame)}</pre>
    </div>
  );
}
