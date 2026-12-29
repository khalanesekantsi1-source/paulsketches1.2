type Size = { width: number; height: number };

const HEADER = 72, EDGE = 24;
/** Room for the line of words under the drawing. */
const WORDS = 44;
const LARGEST = 460;

/** The square the loading drawing waits in while the page is used: beside the words or above them, wherever it can be larger. */
export function restingPlace({ width, height }: Size, text: { right: number; top: number }) {
  const beside = Math.min(width - text.right - EDGE * 2, height - HEADER - WORDS - EDGE, LARGEST);
  const above = Math.min(width - EDGE * 2, text.top - HEADER - WORDS, LARGEST);
  const size = Math.max(beside, above, 0);
  const left = beside > above ? text.right : 0, foot = beside > above ? height - EDGE : text.top;
  return { x: left + (width - left - size) / 2, y: HEADER + (foot - HEADER - WORDS - size) / 2, size };
}
