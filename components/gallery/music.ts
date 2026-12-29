import { asset } from "@/lib/gallery/asset";
import { useGallery } from "@/lib/gallery/store";

/** Already made quiet, because phones ignore the volume a page asks for. */
const TRACKS = [asset("music/gymnopedie.m4a"), asset("music/juni.m4a")];
const FADE_SECONDS = 2.5;
const BETWEEN_TRACKS_MS = 3000;
const CHOICE = "gallery-sound";
const GESTURES = ["click", "keydown", "touchend"] as const;

export function rememberSound(on: boolean) {
  useGallery.getState().setSound(on);
  try {
    localStorage.setItem(CHOICE, on ? "on" : "off");
  } catch {
    // Private browsing: the choice lasts for this visit.
  }
}

/** Plays while the visitor is in the gallery. Returns what stops it for good. */
export function startMusic(): () => void {
  try {
    if (localStorage.getItem(CHOICE) === "off") useGallery.getState().setSound(false);
  } catch {
    // Private browsing.
  }
  let audio: HTMLAudioElement | null = null;
  let track = 0;
  let playing = false;
  let fade: ReturnType<typeof setInterval> | undefined, gap: ReturnType<typeof setTimeout> | undefined;

  const wanted = () => {
    const { stage, revealed, sound } = useGallery.getState();
    return sound && revealed && !document.hidden && stage !== "landing" && stage !== "leaving";
  };

  const fadeTo = (level: number, then?: () => void) => {
    clearInterval(fade);
    fade = setInterval(() => {
      const step = 0.05 / FADE_SECONDS;
      const volume = audio!.volume + Math.sign(level - audio!.volume) * step;
      const there = Math.abs(level - volume) <= step;
      audio!.volume = there ? level : Math.min(1, Math.max(0, volume));
      if (!there) return;
      clearInterval(fade);
      then?.();
    }, 50);
  };

  const make = () => {
    const made = new Audio(TRACKS[track]);
    made.volume = 0;
    made.addEventListener("ended", () => {
      track = (track + 1) % TRACKS.length;
      gap = setTimeout(() => {
        made.src = TRACKS[track];
        if (playing) made.play().catch(() => {});
      }, BETWEEN_TRACKS_MS);
    });
    return made;
  };

  const waitForGesture = (wait: boolean) => {
    for (const gesture of GESTURES) {
      if (wait) window.addEventListener(gesture, update, { capture: true });
      else window.removeEventListener(gesture, update, { capture: true });
    }
  };

  function update() {
    if (wanted() === playing) return;
    playing = !playing;
    if (!playing) {
      waitForGesture(false);
      fadeTo(0, () => audio!.pause());
      return;
    }
    audio ??= make();
    fadeTo(1);
    audio.play().then(
      () => waitForGesture(false),
      (error: DOMException) => {
        // Browsers stay silent until the visitor has touched the page.
        if (error.name !== "NotAllowedError") return;
        playing = false;
        clearInterval(fade);
        waitForGesture(true);
      },
    );
  }

  const unsubscribe = useGallery.subscribe(update);
  document.addEventListener("visibilitychange", update);
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", update);
    waitForGesture(false);
    clearInterval(fade);
    clearTimeout(gap);
    audio?.pause();
  };
}
