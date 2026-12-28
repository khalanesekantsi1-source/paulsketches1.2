import { runSketch, type SketchSize } from "./sketch";

export type SketchOrder = { canvas: OffscreenCanvas; size: SketchSize } | { resize: SketchSize } | { ready: true };

let running: ReturnType<typeof runSketch> | undefined;

/** Draws the loading screen in its own thread, so it keeps moving while the page is busy with the gallery. */
self.onmessage = ({ data }: MessageEvent<SketchOrder>) => {
  if ("canvas" in data) running = runSketch(data.canvas, data.size, () => self.postMessage("done"));
  else if ("resize" in data) running?.resize(data.resize);
  else running?.ready();
};
