import { Euler, Quaternion, Vector3 } from "three";
import { EQUIPMENT } from "../../../shared/equipment.js";
import {
  reloadSmooth as smooth,
  sampleReloadTrack,
} from "../weapons/animation/reloadMotion.js";

const key = (time, position, rotation = [0, 0, 0]) => [
  time,
  new Vector3(...position),
  new Quaternion().setFromEuler(new Euler(...rotation)),
];

/** Visual clock follows the shared action clock; it never initiates a throw. */
export function createThrowableAnimation(view, hands, models) {
  const ready = [0.18, -0.16, -0.58],
    readyRotation = [0.12, 0, -0.18];
  const throwTrack = [
    key(0, ready, readyRotation),
    key(0.065, [0.225, -0.13, -0.49], [0.38, 0.08, -0.32]),
    key(0.16, [0.07, -0.035, -0.73], [-0.65, -0.1, 0.1]),
    key(0.25, [0.035, -0.08, -0.82], [-0.85, -0.12, 0.2]),
    key(0.5, [0.18, -0.55, -0.56], [0.16, 0, -0.2]),
  ];
  const pullTrack = [
    key(0, [-0.27, -0.2, 0.14]),
    key(0.24, [-0.07, 0.065, 0.025]),
    key(0.38, [-0.025, 0.064, 0]),
    key(0.53, [-0.025, 0.064, 0], [0, 0.08, 0.13]),
    key(0.76, [-0.145, 0.082, 0.045], [0.04, -0.16, 0.24]),
    key(1, [-0.3, -0.22, 0.16], [0.1, -0.16, 0.1]),
  ];
  const contact = new Vector3(),
    deltaQ = new Quaternion(),
    baseQ = hands.left.quaternion.clone();
  // Hook the ring with the index, rather than aiming the centre of the palm at it.
  const indexContact = new Vector3(0.031, -0.057, -0.103);
  const ringOrigin = new Vector3(-0.025, 0.064, 0);
  const position = new Vector3(),
    rotation = new Quaternion();
  return function update(action, time, aspect) {
    const rule = EQUIPMENT[action.kind],
      throwing = action.phase === "throwing";
    const prime = throwing
      ? 1
      : Math.min(1, action.elapsed / rule.primeDuration);
    const model = models[action.kind],
      ring = model.getObjectByName("safety-ring");
    const fit = Math.min(1, aspect / 1.2);
    if (throwing) {
      sampleReloadTrack(
        throwTrack,
        action.elapsed,
        view.position,
        view.quaternion,
      );
    } else {
      const raised = smooth(0, 0.58, prime);
      view.position.set(ready[0], ready[1] - (1 - raised) * 0.28, ready[2]);
      view.rotation.set(...readyRotation);
      const breathe = smooth(0.75, 1, prime);
      view.position.y += Math.sin(time * 1.8) * 0.0015 * breathe;
      view.rotation.z += Math.sin(time * 1.5) * 0.004 * breathe;
    }
    view.position.x *= fit;
    hands.left.visible = action.phase === "priming";
    if (hands.left.visible) {
      sampleReloadTrack(pullTrack, prime, contact, deltaQ);
      hands.left.quaternion.copy(baseQ).multiply(deltaQ);
      hands.left.position
        .copy(indexContact)
        .applyQuaternion(hands.left.quaternion)
        .negate()
        .add(contact);
      hands.setSupportGrip(0.65 + 0.35 * smooth(0.2, 0.38, prime));
      ring.position.copy(ringOrigin);
      if (prime > 0.53) ring.position.add(contact).sub(pullTrack[2][1]);
      ring.quaternion.copy(deltaQ);
    }
    ring.visible = action.phase === "priming" && prime < 0.96;
    // Keep contact until the release window, then unfurl all fingers and the thumb.
    hands.setThrowGrip(
      throwing
        ? 1 -
            smooth(
              rule.throwRelease - 0.025,
              rule.throwRelease + 0.065,
              action.elapsed,
            )
        : 1,
    );
    model.visible = !action.released;
    hands.updateArm(view);
  };
}
