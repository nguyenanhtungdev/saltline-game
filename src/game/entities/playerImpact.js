import { Vector3 } from "three";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Small directional camera response; never displaces the gameplay aim or capsule. */
export function createPlayerImpact() {
  let pitch = 0,
    roll = 0,
    pitchV = 0,
    rollV = 0,
    side = 1,
    forward = 0,
    deathAge = 0,
    wasAlive = true;
  const dir = new Vector3();
  return {
    reset() {
      pitch = roll = pitchV = rollV = deathAge = forward = 0;
      side = 1;
      wasAlive = true;
    },
    hit(player, from, amount = 20) {
      if (from) dir.copy(player.eye).sub(from).normalize();
      else dir.set(0, 0, -1);
      const lateral =
          dir.x * Math.cos(player.yaw) - dir.z * Math.sin(player.yaw),
        frontal = dir.x * Math.sin(player.yaw) + dir.z * Math.cos(player.yaw);
      const strength = clamp(
        0.2 + Math.sqrt(Math.max(0, amount)) * 0.055,
        0.25,
        0.75,
      );
      pitchV += frontal * strength;
      rollV += lateral * strength * 0.8;
      side =
        Math.abs(lateral) > 0.1
          ? Math.sign(lateral)
          : Math.sin(player.yaw + 1.1) > 0
            ? 1
            : -1;
      forward = frontal;
    },
    update(dt, alive) {
      if (wasAlive && !alive) deathAge = 0;
      wasAlive = alive;
      if (!alive) deathAge += dt;
      for (let n = 0; n < 4; n++) {
        const h = dt / 4;
        pitchV += (-pitch * 165 - pitchV * 21) * h;
        rollV += (-roll * 150 - rollV * 20) * h;
        pitch = clamp(pitch + pitchV * h, -0.065, 0.065);
        roll = clamp(roll + rollV * h, -0.06, 0.06);
      }
    },
    get pitch() {
      return pitch;
    },
    get roll() {
      return roll;
    },
    get deathSide() {
      return side;
    },
    get deathForward() {
      return forward;
    },
    get deathAge() {
      return deathAge;
    },
  };
}
