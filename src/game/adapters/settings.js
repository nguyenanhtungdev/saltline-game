const KEY = "saltline.settings.v2";
export const DEFAULT_SETTINGS = {
  quality: "auto",
  sens: 1,
  invertY: false,
  volume: 0.8,
  fov: 74,
  snow: 0.92,
};
const bound = (v, min, max, fallback) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : fallback;
export function validateSettings(value = {}) {
  if (!value || typeof value !== "object") value = {};
  return {
    quality: ["auto", "low", "medium", "high", "ultra"].includes(value.quality)
      ? value.quality
      : "auto",
    sens: bound(value.sens, 0.2, 3, 1),
    invertY: !!value.invertY,
    volume: bound(value.volume, 0, 1, 0.8),
    fov: bound(value.fov, 60, 95, 74),
    snow: bound(value.snow, 0, 1, 0.92),
  };
}
/** @returns {import('../core/contracts').Settings} */
export function loadSettings() {
  try {
    return validateSettings(
      JSON.parse(
        localStorage.getItem(KEY) ||
          localStorage.getItem("saltline.settings.v1") ||
          "{}",
      ),
    );
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(validateSettings(settings)));
  } catch {
    /* Gameplay remains available when storage is blocked. */
  }
}
