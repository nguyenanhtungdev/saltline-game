/** Keep URL input explicit; "0" must not enable a debug flag. */
export function parseParams(search) {
  const p = new URLSearchParams(search);
  return {
    q: p.get("q") || undefined,
    seed: p.get("seed") || undefined,
    noaudio: p.get("noaudio") === "1",
    autostart: p.get("autostart") === "1",
    debug: p.get("debug") === "1",
    dynres: p.get("dynres") || undefined,
    look: p.get("look") || undefined,
  };
}
