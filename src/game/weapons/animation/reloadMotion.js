export const reloadSmooth = (a, b, value) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const AXES = ["x", "y", "z"];

// Shape-preserving cubic tangents: flow through waypoints without overshooting a magwell.
function tangent(track, index, axis) {
  if (index === 0 || index === track.length - 1) return 0;
  const a = track[index - 1],
    b = track[index],
    c = track[index + 1];
  const h0 = b[0] - a[0],
    h1 = c[0] - b[0];
  const d0 = (b[1][axis] - a[1][axis]) / h0,
    d1 = (c[1][axis] - b[1][axis]) / h1;
  if (d0 * d1 <= 0) return 0;
  const w0 = 2 * h1 + h0,
    w1 = h1 + 2 * h0;
  return (w0 + w1) / (w0 / d0 + w1 / d1);
}

export function sampleReloadTrack(track, time, position, quaternion) {
  let i = 0;
  while (i < track.length - 2 && time > track[i + 1][0]) i++;
  const a = track[i],
    b = track[i + 1],
    h = b[0] - a[0];
  const t = Math.max(0, Math.min(1, (time - a[0]) / h)),
    t2 = t * t,
    t3 = t2 * t;
  for (const axis of AXES)
    position[axis] =
      (2 * t3 - 3 * t2 + 1) * a[1][axis] +
      (t3 - 2 * t2 + t) * h * tangent(track, i, axis) +
      (-2 * t3 + 3 * t2) * b[1][axis] +
      (t3 - t2) * h * tangent(track, i + 1, axis);
  quaternion?.copy(a[2]).slerp(b[2], reloadSmooth(0, 1, t));
}

export function reloadNeedsCharge(definition, initialAmmo) {
  return initialAmmo === 0 || definition.kind === "energy";
}

/** Small receiver counter-motion under the support hand's pull and seating impulse. */
export function applyReloadWeight(pose, t, weight, kind) {
  const draw = Math.sin(Math.PI * reloadSmooth(0.27, 0.66, t));
  const seat = Math.sin(Math.PI * reloadSmooth(0.7, 0.79, t));
  const settle = Math.sin(t * Math.PI * 2) * weight;
  pose.x = (-0.025 - 0.009 * draw + 0.004 * seat) * weight;
  pose.y = (0.082 - 0.014 * draw + 0.007 * seat) * weight;
  pose.z = (0.05 + 0.016 * draw - 0.008 * seat) * weight;
  pose.pitch += 0.018 * draw * weight - 0.016 * seat * weight + 0.006 * settle;
  pose.yaw += 0.018 * settle;
  pose.roll += 0.045 * draw * weight - 0.025 * seat * weight;
  if (kind === "pistol") pose.x -= 0.012 * weight;
}
