"use client";

import { useEffect, useState } from "react";

export function easeOutCubic(progress: number): number {
  const clampedProgress = Math.min(1, Math.max(0, progress));
  return 1 - (1 - clampedProgress) ** 3;
}

export function countUpValue(target: number, progress: number, start = 0): number {
  if (progress >= 1) return target;
  return start + (target - start) * easeOutCubic(progress);
}

export function useCountUp(target: number, duration = 800): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let startTime: number | null = null;

    function animate(timestamp: number) {
      if (startTime === null) startTime = timestamp;
      const progress = duration > 0 ? (timestamp - startTime) / duration : 1;
      setValue(countUpValue(target, progress));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    }

    function start() {
      window.cancelAnimationFrame(frame);
      startTime = null;
      if (preference.matches) {
        setValue(target);
        return;
      }
      setValue(0);
      frame = window.requestAnimationFrame(animate);
    }

    start();
    preference.addEventListener("change", start);
    return () => {
      window.cancelAnimationFrame(frame);
      preference.removeEventListener("change", start);
    };
  }, [duration, target]);

  return value;
}