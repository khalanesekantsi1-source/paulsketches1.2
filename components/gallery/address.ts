/** Notes kept on browser history entries, so leaving goes back to the right place. */
type EntryNotes = {
  /** This entry was added by opening a piece inside the gallery. */
  piece?: boolean;
  /** The landing page is the entry before the gallery. */
  landingBehind?: boolean;
};

const notes = (): EntryNotes => (window.history.state as EntryNotes | null) ?? {};
const pieceUrl = (slug: string) => `/gallery#piece=${encodeURIComponent(slug)}`;

export function noteLandingBehind() {
  window.history.replaceState({ ...window.history.state, landingBehind: true }, "");
}

/** Puts the piece in view in the address: one history entry however many are visited. */
export function showPieceInAddress(slug: string) {
  const { piece, landingBehind } = notes();
  if (window.location.hash === pieceUrl(slug).slice("/gallery".length)) return;
  if (window.location.hash.startsWith("#piece=")) {
    window.history.replaceState({ piece, landingBehind }, "", pieceUrl(slug));
  } else {
    window.history.pushState({ piece: true, landingBehind }, "", pieceUrl(slug));
  }
}

export function clearPieceFromAddress() {
  if (!window.location.hash) return;
  const { piece, landingBehind } = notes();
  if (piece) window.history.back();
  else window.history.replaceState({ landingBehind }, "", "/gallery");
}

/** Returns to the landing page the visitor came from, or `false` if there isn't one to go back to. */
export function backToLanding(): boolean {
  const { piece, landingBehind } = notes();
  if (!landingBehind) return false;
  window.history.go(piece ? -2 : -1);
  return true;
}
