import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import {
  reloadSmooth as smooth,
  sampleReloadTrack,
  reloadNeedsCharge,
  applyReloadWeight,
} from "./reloadMotion.js";
const offset = (point, x, y, z) => point.clone().add(new Vector3(x, y, z));

/** Contact-space tracks: the glove and carried object share the same transform.
 * Everything is sampled from simulation time, including sound/ammo milestones.
 */
export function createReloadAnimation(model, hands, definition) {
  const { moving } = model;
  const left = hands.left;
  left.name = "support-hand";
  hands.right.name = "trigger-hand";
  const contact = hands.leftContact;
  const restQ = hands.leftRestQuaternion.clone();
  const rest = hands.leftRest
    .clone()
    .add(contact.clone().applyQuaternion(restQ));
  const mag = moving.magazine;
  const magRest = mag?.position.clone();
  const magQ = mag?.quaternion.clone();
  const boltRest = moving.bolt?.position.clone();
  const gateRest = moving.loadingGate?.quaternion.clone();
  const latchRest = moving.cellLatch?.position.clone();
  const shellQ = moving.reloadShell?.quaternion.clone();
  const grip = magRest
    ? offset(magRest, -0.022, -moving.magazineHeight * 0.65, 0)
    : new Vector3(-0.026, -0.07, 0.04);
  const gripQ = restQ
    .clone()
    .multiply(
      new Quaternion().setFromEuler(
        new Euler(definition.kind === "pistol" ? 0.25 : 0.17, -0.06, -0.1),
      ),
    );
  const pouchQ = gripQ
    .clone()
    .multiply(new Quaternion().setFromEuler(new Euler(-0.26, 0.14, -0.24)));
  const approachQ = gripQ
    .clone()
    .multiply(new Quaternion().setFromEuler(new Euler(-0.08, 0.04, -0.06)));
  const extraction = new Vector3(0, -1, 0).applyQuaternion(
    magQ || new Quaternion(),
  );
  const withdrawn = grip
    .clone()
    .addScaledVector(extraction, (moving.magazineHeight || 0.13) + 0.04);
  const rack =
    definition.kind === "pistol"
      ? new Vector3(-0.015, 0.066, 0.105)
      : definition.kind === "energy"
        ? new Vector3(-0.041, 0.015, 0.015)
        : new Vector3(model.halfWidth + 0.015, 0.025, 0.045);
  const rackQ = new Quaternion()
    .setFromEuler(new Euler(-0.6, 0, 0))
    .multiply(
      new Quaternion().setFromRotationMatrix(
        new Matrix4().makeBasis(
          new Vector3(0, 0, 1),
          new Vector3(-1, 0, 0),
          new Vector3(0, -1, 0),
        ),
      ),
    );
  const rackContact = new Vector3(
    0,
    -0.024,
    definition.kind === "pistol" ? -0.105 : -0.118,
  ).multiplyScalar(left.scale.x);
  const handContact = contact.clone();
  const travel =
    definition.kind === "energy"
      ? 0.012
      : definition.kind === "pistol"
        ? 0.042
        : 0.05;
  const magazineTrack = [
    [0, rest, restQ],
    [0.055, offset(rest, -0.012, -0.012, 0.015), restQ],
    [0.23, grip, gripQ],
    [0.28, grip, gripQ],
    [0.39, offset(withdrawn, -0.015, 0, 0.012), approachQ],
    [0.46, offset(grip, -0.075, -0.32, 0.14), pouchQ],
    [0.5, offset(grip, -0.075, -0.32, 0.14), pouchQ],
    [0.62, offset(grip, -0.008, -0.095, 0.01), approachQ],
    [0.72, grip, gripQ],
    [0.755, offset(grip, 0, 0.009, 0), gripQ],
    [0.77, grip, gripQ],
    [0.83, rack, rackQ],
    [0.855, offset(rack, 0, 0, travel), rackQ],
    [0.88, offset(rack, 0, 0, travel), rackQ],
    [0.9, rack, rackQ],
    [0.98, rest, restQ],
    [1, rest, restQ],
  ];
  const tacticalTrack = [
    ...magazineTrack.filter((k) => k[0] <= 0.77),
    [0.85, offset(rest, -0.045, -0.04, 0.07), approachQ],
    [0.96, rest, restQ],
    [1, rest, restQ],
  ];
  const feed = new Vector3(-0.021, -0.065, -0.006);
  const pouch = new Vector3(-0.11, -0.19, 0.10);
  const shellTrack = [
    [0, feed, gripQ],
    [0.32, pouch, pouchQ],
    [0.52, offset(pouch, 0.02, 0.02, -0.02), pouchQ],
    [0.72, offset(feed, -0.035, -0.025, 0.042), approachQ],
    [1, feed, gripQ],
  ];
  const firstShellTrack = [
    [0, pouch, gripQ],
    [0.18, offset(pouch, 0.012, 0.015, -0.012), pouchQ],
    [0.72, offset(feed, -0.035, -0.025, 0.042), approachQ],
    [1, feed, gripQ],
  ];
  const anchor = new Vector3(),
    handQ = new Quaternion(),
    delta = new Quaternion();
  const gripInverse = gripQ.clone().invert();
  const shellOffset = new Vector3(0.018, 0.018, -0.014);
  const pose = {
    weight: 0,
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
    charge: 0,
    stage: "idle",
  };
  let active = false;
  function sample(track, time) {
    sampleReloadTrack(track, time, anchor, handQ);
  }
  function placeHand() {
    left.quaternion.copy(handQ);
    left.position.copy(handContact).applyQuaternion(handQ).negate().add(anchor);
  }
  function restore() {
    left.position.copy(hands.leftRest);
    left.quaternion.copy(restQ);
    hands.setSupportGrip?.(1);
    if (mag) {
      mag.position.copy(magRest);
      mag.quaternion.copy(magQ);
      mag.visible = true;
    }
    if (moving.bolt) moving.bolt.position.copy(boltRest);
    if (moving.pump) moving.pump.position.z = 0;
    if (moving.reloadShell) {
      moving.reloadShell.visible = false;
      moving.reloadShell.quaternion.copy(shellQ);
    }
    if (moving.loadingGate) moving.loadingGate.quaternion.copy(gateRest);
    if (moving.cellLatch) moving.cellLatch.position.copy(latchRest);
    Object.assign(pose, {
      weight: 0,
      x: 0,
      y: 0,
      z: 0,
      pitch: 0,
      yaw: 0,
      roll: 0,
      charge: 0,
      stage: "idle",
    });
    active = false;
    handContact.copy(contact);
  }
  function update(reload, { shotAge = 10, empty = false } = {}) {
    restore();
    const shotBolt = Math.max(0, 0.06 - shotAge * 0.7);
    if (!reload) {
      if (moving.bolt)
        moving.bolt.position.z += Math.max(
          shotBolt,
          definition.kind === "pistol" && empty ? travel : 0,
        );
      if (moving.pump) {
        const pump =
          shotAge > 0.13 && shotAge < 0.55
            ? Math.sin(((shotAge - 0.13) / 0.42) * Math.PI) * 0.075
            : 0;
        moving.pump.position.z = pump;
        left.position.z += pump;
      }
      return pose;
    }
    active = true;
    const t = Math.min(1, reload.elapsed / reload.duration);
    let weight = smooth(0, 0.12, t) * (1 - smooth(0.88, 1, t));
    const needsCharge = reloadNeedsCharge(definition, reload.initialAmmo);
    if (definition.reloadStyle === "tube") {
      const loadingEnd =
        definition.reloadOpen + reload.count * definition.shellTime;
      // Each cartridge follows the same hand path; one physical insertion == one round.
      if (reload.elapsed < definition.reloadOpen) {
        const start = smooth(0, definition.reloadOpen, reload.elapsed);
        anchor.copy(rest).lerp(pouch, start);
        handQ.copy(restQ).slerp(gripQ, start);
        hands.setSupportGrip?.(1 - 0.4 * start);
        pose.stage = "reach-shell";
      } else if (reload.elapsed < loadingEnd) {
        const cycle =
          (reload.elapsed - definition.reloadOpen) / definition.shellTime;
        const first = cycle < 1;
        sample(first ? firstShellTrack : shellTrack, cycle % 1);
        moving.reloadShell.visible = cycle % 1 > (first ? 0.06 : 0.32);
        delta.copy(handQ).multiply(gripInverse);
        moving.reloadShell.position
          .copy(shellOffset)
          .applyQuaternion(delta)
          .add(anchor);
        moving.reloadShell.quaternion.copy(delta).multiply(shellQ);
        moving.loadingGate.rotation.x =
          -0.5 *
          (smooth(0.65, 0.98, cycle % 1) +
            (first ? 0 : 1 - smooth(0, 0.22, cycle % 1)));
        hands.setSupportGrip?.(0.48 + 0.4 * smooth(0.83, 1, cycle % 1));
        pose.stage = "insert-shell";
      } else {
        const end = Math.min(
          1,
          (reload.elapsed - loadingEnd) / definition.reloadClose,
        );
        const pump = needsCharge
          ? 0.075 * smooth(0.5, 0.7, end) * (1 - smooth(0.76, 0.98, end))
          : 0;
        const back = smooth(0, needsCharge ? 0.5 : 0.85, end);
        anchor.copy(feed).lerp(rest, back);
        handQ.copy(gripQ).slerp(restQ, back);
        anchor.z += pump;
        moving.pump.position.z = pump;
        moving.bolt.position.z += pump * 0.6;
        moving.loadingGate.rotation.x = -0.5 * (1 - smooth(0, 0.2, end));
        hands.setSupportGrip?.(0.88 + 0.12 * back);
        pose.stage = needsCharge ? "pump" : "return";
      }
      weight =
        smooth(0, 0.12, t) *
        (1 -
          smooth(
            loadingEnd + definition.reloadClose * 0.5,
            reload.duration,
            reload.elapsed,
          ));
      pose.roll = -0.72 * weight;
      pose.pitch = 0.14 * weight;
      pose.yaw = 0.17 * weight;
    } else {
      sample(needsCharge ? magazineTrack : tacticalTrack, t);
      if (needsCharge)
        handContact.lerp(
          rackContact,
          smooth(0.77, 0.83, t) * (1 - smooth(0.91, 0.98, t)),
        );
      if (t >= 0.28 && t < 0.72) {
        delta.copy(handQ).multiply(gripInverse);
        mag.position.copy(magRest).sub(grip).applyQuaternion(delta).add(anchor);
        mag.quaternion.copy(delta).multiply(magQ);
        mag.visible = !(t > 0.445 && t < 0.495);
      }
      if (moving.bolt) {
        const pull = needsCharge
          ? travel * smooth(0.83, 0.855, t) * (1 - smooth(0.88, 0.9, t))
          : 0;
        const locked =
          definition.kind === "pistol" && reload.initialAmmo === 0
            ? travel * (1 - smooth(0.88, 0.9, t))
            : 0;
        moving.bolt.position.z += Math.max(pull, locked);
      }
      if (moving.cellLatch)
        moving.cellLatch.position.x -=
          0.009 * smooth(0.16, 0.26, t) * (1 - smooth(0.72, 0.79, t));
      pose.charge =
        definition.kind === "energy"
          ? smooth(0.72, 0.92, t) * (1 - smooth(0.96, 1, t))
          : 0;
      pose.roll = (definition.kind === "pistol" ? -0.46 : -0.65) * weight;
      pose.pitch = (definition.kind === "pistol" ? 0.26 : 0.17) * weight;
      pose.yaw = (definition.kind === "pistol" ? -0.22 : 0.23) * weight;
      pose.stage =
        t < 0.28
          ? "grasp"
          : t < 0.495
            ? "remove"
            : t < 0.72
              ? "insert"
              : t < 0.82
                ? "seat"
                : needsCharge
                  ? "charge"
                  : "return";
      const release =
        smooth(0.76, 0.81, t) *
        (1 - smooth(needsCharge ? 0.81 : 0.87, needsCharge ? 0.84 : 0.95, t));
      const reach = smooth(0.04, 0.11, t) * (1 - smooth(0.19, 0.26, t));
      const rackRelease = needsCharge
        ? smooth(0.9, 0.925, t) * (1 - smooth(0.94, 0.98, t))
        : 0;
      hands.setSupportGrip?.(1 - 0.8 * Math.max(reach, release, rackRelease));
    }
    placeHand();
    pose.weight = weight;
    applyReloadWeight(pose, t, weight, definition.kind);
    return pose;
  }
  restore();
  return {
    update,
    reset: restore,
    get active() {
      return active;
    },
    get pose() {
      return pose;
    },
  };
}
