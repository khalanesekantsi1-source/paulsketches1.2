const KEY = "gallery-open";

const remember = (open: boolean) => {
  try {
    if (open) sessionStorage.setItem(KEY, "yes");
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage a crash goes unnoticed, and the browser deals with it.
  }
};

let crashed: boolean | undefined;

/** Whether the page before this one, in the same tab, vanished with the gallery open. Phones do that when short of memory. */
export function crashedBefore(): boolean {
  if (crashed !== undefined) return crashed;
  try {
    crashed = sessionStorage.getItem(KEY) !== null;
  } catch {
    crashed = false;
  }
  remember(false);
  return crashed;
}

/** Notes that the gallery is open, until the visitor leaves. Pages put away in the background are closed all the time, so those don't count. */
export function watchForCrash(): () => void {
  crashedBefore();
  const note = () => remember(document.visibilityState === "visible");
  const leave = () => remember(false);
  note();
  document.addEventListener("visibilitychange", note);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", note);
  return () => {
    document.removeEventListener("visibilitychange", note);
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("pageshow", note);
    leave();
  };
}
