import { Quaternion, Vector3 } from "three";

/** Analytic two-bone IK. Rotates joints only; never scales or translates a limb. */
export function createTwoBoneIK(upper, lower, end) {
  const shoulder = new Vector3(),
    elbow = new Vector3(),
    wrist = new Vector3();
  const direction = new Vector3(),
    pole = new Vector3(),
    desiredElbow = new Vector3();
  const a = new Vector3(),
    b = new Vector3();
  const parentQ = new Quaternion(),
    worldQ = new Quaternion(),
    delta = new Quaternion();
  return function solve(target, polePoint, endQuaternion = null) {
    upper.getWorldPosition(shoulder);
    lower.getWorldPosition(elbow);
    end.getWorldPosition(wrist);
    const l1 = shoulder.distanceTo(elbow),
      l2 = elbow.distanceTo(wrist);
    direction.copy(target).sub(shoulder);
    const distance = Math.min(
      l1 + l2 - 0.0001,
      Math.max(Math.abs(l1 - l2) + 0.0001, direction.length()),
    );
    direction.normalize();
    pole.copy(polePoint).sub(shoulder);
    pole.addScaledVector(direction, -pole.dot(direction));
    if (pole.lengthSq() < 1e-10)
      pole.set(0, 0, 1).addScaledVector(direction, -direction.z);
    pole.normalize();
    const along = (l1 * l1 - l2 * l2 + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    desiredElbow
      .copy(shoulder)
      .addScaledVector(direction, along)
      .addScaledVector(pole, height);
    a.copy(elbow).sub(shoulder).normalize();
    b.copy(desiredElbow).sub(shoulder).normalize();
    delta.setFromUnitVectors(a, b);
    upper.getWorldQuaternion(worldQ);
    upper.parent.getWorldQuaternion(parentQ).invert();
    upper.quaternion.copy(parentQ).multiply(delta).multiply(worldQ);
    upper.updateWorldMatrix(false, true);
    lower.getWorldPosition(elbow);
    end.getWorldPosition(wrist);
    a.copy(wrist).sub(elbow).normalize();
    b.copy(target).sub(elbow).normalize();
    delta.setFromUnitVectors(a, b);
    lower.getWorldQuaternion(worldQ);
    lower.parent.getWorldQuaternion(parentQ).invert();
    lower.quaternion.copy(parentQ).multiply(delta).multiply(worldQ);
    lower.updateWorldMatrix(false, true);
    if (endQuaternion) {
      end.parent.getWorldQuaternion(parentQ).invert();
      end.quaternion.copy(parentQ).multiply(endQuaternion);
      end.updateWorldMatrix(false, true);
    }
    end.getWorldPosition(wrist);
    return wrist.distanceTo(target);
  };
}
