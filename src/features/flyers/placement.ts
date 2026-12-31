import type { QrPlacement } from "./flyer-template.types";

// x and y are fractions of their own axes. Square side length is a fraction of width.
export function moveQr(start: QrPlacement, dx: number, dy: number, aspect: number): QrPlacement {
  "worklet";
  return {
    ...start,
    x: Math.max(0, Math.min(1 - start.size, start.x + dx)),
    y: Math.max(0, Math.min(1 - start.size * aspect, start.y + dy)),
  };
}

export function resizeQr(start: QrPlacement, delta: number, aspect: number): QrPlacement {
  "worklet";
  const maximum = Math.min(0.9, 1 - start.x, (1 - start.y) / aspect);
  return { ...start, size: Math.min(maximum, Math.max(0.05, start.size + delta)) };
}
