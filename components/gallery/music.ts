import { asset } from "@/lib/gallery/asset";
import { HEARD, heardFrom } from "@/lib/gallery/sound";
import { useGallery } from "@/lib/gallery/store";

/** Already made quiet, so that it stays behind the visitor's thoughts. */
const TRACKS = [asset("music/gymnopedie.m4a"), asset("music/juni.m4a")];
/** How gradually the sound changes. It is nearly there after three times this. */
const EASE_SECONDS = 0.8;
const SILENT_AFTER_MS = 2500;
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

/** The music, by way of a filter that can muffle it and a volume that phones respect. */
function makePlayer() {
  const context = new AudioContext();
  const muffle = new BiquadFilterNode(context, { type: "lowpass", frequency: HEARD.outside.highest, Q: 0.5 });
  const volume = new GainNode(context, { gain: 0 });
  const audio = new Audio(TRACKS[0]);
  const listener = new AnalyserNode(context, { fftSize: 1024 });
  const music = context.createMediaElementSource(audio);
  music.connect(listener);
  music.connect(muffle).connect(volume).connect(context.destination);
  const ease = (what: AudioParam, to: number) => {
    what.cancelScheduledValues(context.currentTime);
    what.setTargetAtTime(to, context.currentTime, EASE_SECONDS);
  };
  const samples = new Float32Array(listener.fftSize);
  const loudness = () => {
    listener.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
  };
  return { context, audio, loudness, setVolume: (to: number) => ease(volume.gain, to), setHighest: (to: number) => ease(muffle.frequency, to) };
}

let measure = () => 0;
/** How loud the music is at this moment, before distance quietens it. */
export const loudness = () => measure();

/** Plays from inside the gallery, wherever the visitor is. Returns what stops it for good. */
export function startMusic(): () => void {
  // Missing in Lockdown Mode, for one.
  if (typeof AudioContext === "undefined") return () => {};
  try {
    if (localStorage.getItem(CHOICE) === "off") useGallery.getState().setSound(false);
  } catch {
    // Private browsing.
  }
  const { setMusic } = useGallery.getState();
  let player: ReturnType<typeof makePlayer> | null = null;
  let track = 0;
  let heard: ReturnType<typeof heardFrom> = null;
  let silence: ReturnType<typeof setTimeout> | undefined, gap: ReturnType<typeof setTimeout> | undefined;

  const make = () => {
    const made = makePlayer();
    measure = made.loudness;
    made.audio.addEventListener("ended", () => {
      track = (track + 1) % TRACKS.length;
      gap = setTimeout(() => {
        made.audio.src = TRACKS[track];
        if (heard) made.audio.play().catch(() => {});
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
    const from = document.hidden ? null : heardFrom(useGallery.getState());
    if (from === heard) return;
    const wasPlaying = heard !== null;
    if (!from) {
      heard = null;
      waitForGesture(false);
      setMusic(false);
      player?.setVolume(0);
      silence = setTimeout(() => player?.audio.pause(), SILENT_AFTER_MS);
      return;
    }
    // Browsers stay silent until the visitor has clicked, tapped or typed.
    if (navigator.userActivation?.hasBeenActive === false) return waitForGesture(true);
    heard = from;
    player ??= make();
    player.setVolume(HEARD[from].volume);
    player.setHighest(HEARD[from].highest);
    if (wasPlaying) return;
    clearTimeout(silence);
    player.context.resume().catch(() => {});
    player.audio.play().then(
      () => {
        waitForGesture(false);
        if (heard) setMusic(true);
      },
      (error: DOMException) => {
        if (error.name !== "NotAllowedError") return;
        heard = null;
        waitForGesture(true);
      },
    );
  }

  const unsubscribe = useGallery.subscribe(update);
  document.addEventListener("visibilitychange", update);
  update();
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", update);
    waitForGesture(false);
    clearTimeout(silence);
    clearTimeout(gap);
    setMusic(false);
    measure = () => 0;
    player?.audio.pause();
    player?.context.close().catch(() => {});
  };
}
