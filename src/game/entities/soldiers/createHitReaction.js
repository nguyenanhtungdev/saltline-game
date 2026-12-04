import { Quaternion, Vector3 } from "three";
const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
/** Short, damped additive impulses; successive hits accumulate without restarting a clip. */
export function createHitReaction(rig) {
  const chest = new Vector3(),
    velocity = new Vector3(),
    head = new Vector3(),
    headVelocity = new Vector3();
  const inverse = new Quaternion(),
    point = new Vector3(),
    direction = new Vector3();
  let dip = 0,
    dipVelocity = 0,
    weight = 0;
  function reset() {
    chest.set(0, 0, 0);
    velocity.set(0, 0, 0);
    head.set(0, 0, 0);
    headVelocity.set(0, 0, 0);
    dip = dipVelocity = weight = 0;
  }
  return {
    chest,
    head,
    get dip() {
      return dip;
    },
    get weight() {
      return weight;
    },
    reset,
    hit(impact) {
      rig.group.getWorldQuaternion(inverse).invert();
      direction
        .fromArray(impact.dir || [0, 0, -1])
        .applyQuaternion(inverse)
        .normalize();
      rig.group.worldToLocal(
        point.fromArray(
          impact.point || rig.bones.chest.getWorldPosition(point).toArray(),
        ),
      );
      const strength = Math.min(
        1.4,
        0.35 + Math.sqrt(Math.max(0, impact.amount || 20)) / 10,
      );
      const headshot =
        impact.part === "weak" || impact.part === "head" || point.y > 1.5;
      const leg = point.y < 0.72;
      velocity.x += direction.z * strength * (headshot ? 0.65 : 1.25);
      velocity.z -= direction.x * strength * (headshot ? 0.5 : 1.1);
      velocity.y +=
        Math.max(
          -0.45,
          Math.min(0.45, point.x * direction.z - point.z * direction.x),
        ) * strength;
      if (headshot) {
        headVelocity.x += direction.z * strength * 1.5;
        headVelocity.z -= direction.x * strength * 1.4;
      }
      dipVelocity -= strength * (leg ? 0.32 : 0.12);
      weight = Math.min(1, weight + 0.65);
    },
    update(dt) {
      const steps = Math.max(1, Math.ceil(dt / 0.008)),
        h = dt / steps;
      for (let i = 0; i < steps; i++) {
        velocity
          .addScaledVector(chest, -190 * h)
          .multiplyScalar(Math.exp(-19 * h));
        chest.addScaledVector(velocity, h).clampLength(0, 0.2);
        headVelocity
          .addScaledVector(head, -230 * h)
          .multiplyScalar(Math.exp(-21 * h));
        head.addScaledVector(headVelocity, h).clampLength(0, 0.23);
        dipVelocity += (-dip * 160 - dipVelocity * 20) * h;
        dip = Math.max(-0.055, Math.min(0.015, dip + dipVelocity * h));
      }
      weight *= Math.exp(-8 * dt);
    },
    apply(rotateWorld) {
      rig.group.getWorldQuaternion(inverse);
      for (let i = 0; i < 3; i++) {
        direction.copy(axes[i]).applyQuaternion(inverse);
        rotateWorld(rig.bones.chest, direction, chest.getComponent(i));
        rotateWorld(rig.bones.head, direction, head.getComponent(i));
      }
    },
  };
}
