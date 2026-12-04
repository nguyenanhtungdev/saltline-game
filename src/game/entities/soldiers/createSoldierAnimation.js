import { AnimationMixer, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { createHitReaction } from "./createHitReaction.js";
import { createSoldierRagdoll } from "./createSoldierRagdoll.js";
import { createTwoBoneIK } from "../rigging/twoBoneIK.js";
import { equipmentActionProgress } from "../../../../shared/equipment.js";

const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0);
const rightGrip = new Quaternion().setFromAxisAngle(X, Math.PI);
const leftGrip = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(
    new Vector3(0, 0, -1),
    new Vector3(-1, 0, 0),
    new Vector3(0, 1, 0),
  ),
);
const smooth = (a, b, t) => a + (b - a) * t;

/** Distance-driven mocap blend + independent aim, two-hand contacts and grounded feet. */
export function createSoldierAnimation(rig, definition, context, seed = 0) {
  const { bones: b, group, model } = rig;
  const mixer = new AnimationMixer(model);
  const actions = Object.fromEntries(
    definition.clips.map((clip) => {
      const action = mixer.clipAction(clip).play();
      action.setEffectiveWeight(clip.name === "Idle" ? 1 : 0);
      if (clip.name !== "Idle") action.setEffectiveTimeScale(0);
      return [clip.name, action];
    }),
  );
  const armL = createTwoBoneIK(b.armL, b.forearmL, b.handL),
    armR = createTwoBoneIK(b.armR, b.forearmR, b.handR);
  const legL = createTwoBoneIK(b.thighL, b.shinL, b.footL),
    legR = createTwoBoneIK(b.thighR, b.shinR, b.footR);
  const point = new Vector3(),
    target = new Vector3(),
    pole = new Vector3(),
    offset = new Vector3();
  const worldQ = new Quaternion(),
    desiredQ = new Quaternion(),
    parentQ = new Quaternion(),
    deltaQ = new Quaternion();
  const feet = [
    {
      bone: b.footL,
      solve: legL,
      side: 1,
      locked: new Vector3(),
      active: false,
      weight: 0,
    },
    {
      bone: b.footR,
      solve: legR,
      side: -1,
      locked: new Vector3(),
      active: false,
      weight: 0,
    },
  ];
  const fingerBind = new Map();
  for (const [name, bone] of Object.entries(b))
    if (/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(name))
      fingerBind.set(bone, bone.quaternion.clone());
  let phase = seed * 0.137,
    age = 0,
    moveBlend = 0,
    runBlend = 0,
    aimYaw = 0,
    aimPitch = 0;
  let lastHalf = Math.floor(phase * 2),
    dead = false;
  const reaction = createHitReaction(rig);
  const ragdoll = createSoldierRagdoll(rig, context, seed);
  let lastImpact = null;
  const debug = {
    weights: { idle: 1, walk: 0, run: 0 },
    contacts: { left: 0, right: 0 },
    feet,
    phase: 0,
    reaction,
    ragdoll: ragdoll.debug,
  };

  function rotateWorld(bone, axis, angle) {
    if (!angle) return;
    bone.getWorldQuaternion(worldQ);
    deltaQ.setFromAxisAngle(axis, angle);
    bone.parent.getWorldQuaternion(parentQ).invert();
    bone.quaternion.copy(parentQ).multiply(deltaQ).multiply(worldQ);
    bone.updateWorldMatrix(false, true);
  }
  function fingers() {
    for (const [bone, bind] of fingerBind) {
      const left = /Left/.test(bone.name),
        thumb = /Thumb/.test(bone.name);
      const joint = Number(bone.name.at(-1));
      const angle = thumb ? 0.32 : joint === 1 ? 0.48 : 0.9;
      bone.quaternion
        .copy(bind)
        .multiply(
          deltaQ.setFromAxisAngle(thumb ? Y : X, angle * (left ? 1 : -1)),
        );
    }
  }
  function reset() {
    age = 0;
    phase = seed * 0.137;
    moveBlend = runBlend = aimYaw = aimPitch = 0;
    dead = false;
    ragdoll.reset();
    reaction.reset();
    lastImpact = null;
    lastHalf = Math.floor(phase * 2);
    for (const foot of feet) {
      foot.active = false;
      foot.weight = 0;
    }
    mixer.setTime(0);
    actions.Idle.setEffectiveWeight(1);
    actions.Walk.setEffectiveWeight(0);
    actions.Run.setEffectiveWeight(0);
    mixer.update(0);
  }
  function update(dt, state) {
    age += dt;
    if (!state.alive) {
      if (!dead) {
        dead = true;
        ragdoll.begin(
          state.impact || lastImpact || {},
          state.velocity || new Vector3(),
          state.groundY,
        );
      }
      ragdoll.update(dt);
      return;
    }
    reaction.update(dt);
    const amount = 1 - Math.exp(-10 * dt),
      speed = Math.min(4.5, Math.max(0, state.speed));
    moveBlend = smooth(moveBlend, Math.min(1, speed / 0.85), amount);
    runBlend = smooth(
      runBlend,
      Math.min(1, Math.max(0, (speed - 1.45) / 1.45)),
      amount,
    );
    const stride = smooth(1.19, 2.2, runBlend);
    phase += (speed * dt) / stride;
    actions.Walk.time = (phase % 1) * actions.Walk.getClip().duration;
    actions.Run.time = (phase % 1) * actions.Run.getClip().duration;
    const weights = {
      idle: 1 - moveBlend,
      walk: moveBlend * (1 - runBlend),
      run: moveBlend * runBlend,
    };
    debug.weights = weights;
    debug.phase = phase;
    actions.Idle.setEffectiveWeight(weights.idle);
    actions.Walk.setEffectiveWeight(weights.walk);
    actions.Run.setEffectiveWeight(weights.run);
    mixer.update(dt);
    group.updateMatrixWorld(true);
    const desiredYaw = state.engaged
      ? Math.max(-0.65, Math.min(0.65, state.aimYaw || 0))
      : Math.sin(age * 0.55 + seed) * 0.07;
    aimYaw = smooth(aimYaw, desiredYaw, amount);
    aimPitch = smooth(aimPitch, state.aimPitch || 0, amount);
    const crouch = Math.max(0, Math.min(1, state.crouch || 0));
    if (crouch) {
      b.hips.getWorldPosition(point);
      point.y -= crouch * 0.62;
      b.hips.parent.worldToLocal(point);
      b.hips.position.copy(point);
      b.hips.updateWorldMatrix(false, true);
    }
    rotateWorld(b.chest, Y, aimYaw * 0.7);
    group.getWorldQuaternion(desiredQ);
    offset.copy(X).applyQuaternion(desiredQ);
    rotateWorld(b.chest, offset, aimPitch * 0.65 + state.recoil * 0.35);
    rotateWorld(b.head, Y, aimYaw * 0.25);
    reaction.apply(rotateWorld);
    if (reaction.dip) {
      b.hips.getWorldPosition(point);
      point.y += reaction.dip;
      b.hips.parent.worldToLocal(point);
      b.hips.position.copy(point);
      b.hips.updateWorldMatrix(false, true);
    }
    fingers();
    const chestBob =
      (b.hips.getWorldPosition(point).y -
        group.position.y -
        1 +
        crouch * 0.62) *
      0.23;
    const reload = state.reloadProgress;
    const reloading = reload > 0 && reload < 1;
    rig.rifle.position.set(
      -0.105,
      1.34 + chestBob - crouch * 0.62,
      0.09 - state.recoil * 0.2,
    );
    rig.rifle.rotation.set(
      aimPitch +
        reaction.chest.x * 0.35 +
        (reloading ? 0.22 * Math.sin(Math.PI * reload) : 0),
      aimYaw,
      reloading ? 0.1 * Math.sin(Math.PI * reload) : 0,
    );
    rig.rifle.position.y += Math.sin(age * 1.6 + seed) * 0.004;
    const utility = state.utility;
    if (utility) {
      const t = equipmentActionProgress(utility);
      const strike = Math.sin(
        Math.PI * Math.max(0, Math.min(1, (t - 0.2) / 0.45)),
      );
      rig.rifle.position.set(
        -0.18,
        1.18 + strike * 0.2 - crouch * 0.62,
        0.12 + strike * 0.24,
      );
      rig.rifle.rotation.set(
        utility.kind === "knife" ? -0.4 - strike * 0.6 : 0.45 - strike * 1.5,
        aimYaw,
        strike * 0.2,
      );
    }
    if (rig.pump) {
      rig.pump.position.z = Math.max(0, -state.recoil) * 0.5;
      rig.leftPalm.position.z =
        definition.weapon.userData.support[2] + rig.pump.position.z;
    }
    rig.magazine.position.set(0, 0, 0);
    if (reloading) {
      const pull = Math.sin(
        Math.PI * Math.min(1, Math.max(0, (reload - 0.15) / 0.65)),
      );
      rig.magazine.position.y = -0.18 * pull;
      rig.magazine.visible = reload < 0.4 || reload > 0.6;
    } else rig.magazine.visible = true;
    group.updateMatrixWorld(true);
    group.getWorldQuaternion(worldQ);
    desiredQ.copy(worldQ).multiply(rightGrip);
    rig.rightPalm.getWorldPosition(target);
    offset.set(0, 0.065, 0).applyQuaternion(desiredQ);
    target.sub(offset);
    pole.set(-0.4, 1.13, -0.02);
    group.localToWorld(pole);
    debug.contacts.right = armR(target, pole, desiredQ);
    desiredQ.copy(worldQ).multiply(leftGrip);
    rig.leftPalm.getWorldPosition(target);
    if (reloading) {
      const travel = Math.sin(Math.PI * reload);
      const well = new Vector3(0, -0.14, -0.025);
      rig.weapon.localToWorld(well);
      target.lerp(well, Math.min(1, travel * 2));
      target.y -= 0.12 * Math.sin(Math.PI * Math.max(0, (reload - 0.2) / 0.7));
    }
    if (rig.shell) {
      rig.shell.visible = reloading && reload > 0.18 && reload < 0.8;
      rig.shell.position.copy(target);
      rig.weapon.worldToLocal(rig.shell.position);
      rig.shell.rotation.x = -Math.PI / 2;
    }
    offset.set(0, 0.055, 0).applyQuaternion(desiredQ);
    target.sub(offset);
    pole.set(0.42, 1.12, 0.015);
    group.localToWorld(pole);
    debug.contacts.left = armL(target, pole, desiredQ);
    for (const foot of feet) {
      foot.bone.getWorldPosition(point);
      const ground = context.physics.groundHeight(
        point.x,
        point.z,
        state.groundY + 0.45,
      );
      const ankle = ground + 0.115;
      if (dt > 0.1) {
        foot.active = false;
        foot.weight = 0;
      }
      if (!foot.active && point.y < ankle + 0.035) {
        foot.active = true;
        foot.locked.copy(point);
        foot.locked.y = ankle;
      }
      if (
        foot.active &&
        (point.y > ankle + 0.08 || point.distanceTo(foot.locked) > 0.48)
      )
        foot.active = false;
      foot.weight = smooth(
        foot.weight,
        foot.active ? 1 : 0,
        1 - Math.exp(-24 * dt),
      );
      target.copy(point).lerp(foot.locked, foot.weight);
      target.y = Math.max(ankle - 0.015, target.y);
      pole.set(foot.side * 0.14, 0.48, 0.65);
      group.localToWorld(pole);
      foot.solve(target, pole);
    }
    group.updateMatrixWorld(true);
    const half = Math.floor(phase * 2);
    if (half !== lastHalf && speed > 0.3) state.onStep?.();
    lastHalf = half;
  }
  reset();
  return {
    update,
    reset,
    hit(impact) {
      if (dead) return;
      lastImpact = structuredClone(impact);
      reaction.hit(impact);
    },
    debug,
    mixer,
    actions,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    },
  };
}
