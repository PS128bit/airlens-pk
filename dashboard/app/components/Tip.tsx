import type { ReactNode } from "react";

/** A tooltip inside a positioned chart, kept within its edges. */
export function Tip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const half = 104;
  const left = Math.min(Math.max(x, half), Math.max(half, width - half));
  return <div className="tip" role="status" style={{ left, top: y }}>{children}</div>;
}
