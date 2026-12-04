import { Matrix4, Quaternion, Vector3 } from "three";

/** Bend the detailed sleeve away from the camera while the wrist turns.
 * The glove remains rigid at the contact point; the cuff blends into the arm.
 */
export function createSleeveDeformer(
  mesh,
  hand,
  bindQuaternion,
  { forearm = [-0.5, -0.35, 0.79], elbowPosition = [-0.3, -0.38, -0.05] } = {},
) {
  const positions = mesh.geometry.attributes.position;
  const normals = mesh.geometry.attributes.normal;
  const bindPositions = positions.array.slice(),
    bindNormals = normals.array.slice();
  const axis = new Vector3(...forearm)
    .normalize()
    .applyQuaternion(bindQuaternion.clone().invert());
  const wrist = new Vector3(0, 0, 0.022);
  const inverse = new Matrix4(),
    elbow = new Vector3(),
    p = new Vector3(),
    normal = new Vector3();
  const rotation = new Quaternion(),
    bend = new Quaternion(),
    identity = new Quaternion();
  return function update(viewRoot) {
    viewRoot.updateMatrix();
    hand.updateMatrix();
    inverse.multiplyMatrices(viewRoot.matrix, hand.matrix).invert();
    elbow.fromArray(elbowPosition).applyMatrix4(inverse).sub(wrist);
    elbow.normalize();
    rotation.setFromUnitVectors(axis, elbow);
    for (let i = 0; i < positions.count; i++) {
      p.fromArray(bindPositions, i * 3).sub(wrist);
      let t = Math.max(0, Math.min(1, (p.dot(axis) - 0.005) / 0.07));
      t = t * t * (3 - 2 * t);
      bend.slerpQuaternions(identity, rotation, t);
      p.applyQuaternion(bend).add(wrist);
      normal.fromArray(bindNormals, i * 3).applyQuaternion(bend);
      positions.setXYZ(i, p.x, p.y, p.z);
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    positions.needsUpdate = normals.needsUpdate = true;
  };
}
