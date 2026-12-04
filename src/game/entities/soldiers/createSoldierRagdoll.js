import { Box3, Euler, Group, Matrix4, Quaternion, Vector3 } from "three";
import { createTwoBoneIK } from "../rigging/twoBoneIK.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const JOINTS = [
  ["Hips", 0.235, 5],
  ["Spine", 0.19, 3],
  ["Spine1", 0.2, 3],
  ["Spine2", 0.21, 4],
  ["Neck", 0.11, 1],
  ["Head", 0.22, 1.3],
  ["LeftShoulder", 0.09, 0.5],
  ["LeftArm", 0.125, 1],
  ["LeftForeArm", 0.09, 0.7],
  ["LeftHand", 0.135, 0.5],
  ["RightShoulder", 0.09, 0.5],
  ["RightArm", 0.125, 1],
  ["RightForeArm", 0.09, 0.7],
  ["RightHand", 0.135, 0.5],
  ["LeftUpLeg", 0.115, 2],
  ["LeftLeg", 0.135, 1.5],
  ["LeftFoot", 0.14, 0.6],
  ["LeftToeBase", 0.06, 0.3],
  ["RightUpLeg", 0.115, 2],
  ["RightLeg", 0.135, 1.5],
  ["RightFoot", 0.14, 0.6],
  ["RightToeBase", 0.06, 0.3],
];
/** Cosmetic position-based articulated body. No health, movement or hitbox authority. */
export function createSoldierRagdoll(rig, G, seed = 0) {
  const b = rig.bones,
    nodes = new Map(),
    constraints = [],
    bind = new Map();
  const limbSolvers = [
    [createTwoBoneIK(b.thighL, b.shinL, b.footL), "LeftFoot", "LeftLeg"],
    [createTwoBoneIK(b.thighR, b.shinR, b.footR), "RightFoot", "RightLeg"],
    [createTwoBoneIK(b.armL, b.forearmL, b.handL), "LeftHand", "LeftForeArm"],
    [createTwoBoneIK(b.armR, b.forearmR, b.handR), "RightHand", "RightForeArm"],
  ];
  const temp = new Vector3(),
    delta = new Vector3(),
    a = new Vector3(),
    c = new Vector3(),
    side = new Vector3(),
    up = new Vector3(),
    forward = new Vector3();
  const q = new Quaternion(),
    parentQ = new Quaternion(),
    worldQ = new Quaternion(),
    basis = new Matrix4(),
    bindPelvis = new Quaternion(),
    bindChest = new Quaternion();
  const weaponHome = {
    position: rig.weapon.position.clone(),
    quaternion: rig.weapon.quaternion.clone(),
    scale: rig.weapon.scale.clone(),
  };
  const dropRoot = new Group();
  dropRoot.name = "dropped-service-weapon";
  rig.group.add(dropRoot);
  const gun = {
    pos: new Vector3(),
    vel: new Vector3(),
    q: new Quaternion(),
    rest: new Quaternion(),
    released: false,
    asleep: false,
  };
  const bounds = new Box3(),
    savedHand = new Vector3(),
    savedRifle = new Vector3();
  const fingerRest = new Map(
    Object.entries(b)
      .filter(([name]) => /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(name))
      .map(([, bone]) => [bone, bone.quaternion.clone()]),
  );
  let nearbyBoxes = [];
  let active = false,
    elapsed = 0,
    accumulator = 0,
    quiet = 0,
    asleep = false,
    impactCount = 0,
    maxError = 0;
  function frame(left, right, bottom, top, out) {
    side.subVectors(left, right).normalize();
    up.subVectors(top, bottom).normalize();
    forward.crossVectors(side, up).normalize();
    side.crossVectors(up, forward).normalize();
    basis.makeBasis(side, up, forward);
    return out.setFromRotationMatrix(basis);
  }
  function link(na, nb, stiffness = 1, min = 1, max = 1) {
    const x = nodes.get(na),
      y = nodes.get(nb);
    if (!x || !y) return;
    const length = x.pos.distanceTo(y.pos);
    constraints.push({
      a: x,
      b: y,
      min: length * min,
      max: length * max,
      stiffness,
    });
  }
  function reset() {
    if (active)
      for (const [bone, p] of bind) {
        bone.position.copy(p.p);
        bone.quaternion.copy(p.q);
      }
    rig.rifle.add(rig.weapon);
    rig.weapon.position.copy(weaponHome.position);
    rig.weapon.quaternion.copy(weaponHome.quaternion);
    rig.weapon.scale.copy(weaponHome.scale);
    dropRoot.position.set(0, 0, 0);
    dropRoot.rotation.set(0, 0, 0);
    active = false;
    nodes.clear();
    constraints.length = 0;
    bind.clear();
    elapsed = accumulator = quiet = 0;
    asleep = false;
    gun.released = gun.asleep = false;
    impactCount = 0;
  }
  function begin(impact = {}, velocity = new Vector3(), groundY = 0) {
    reset();
    active = true;
    rig.group.updateMatrixWorld(true);
    const origin = rig.group.getWorldPosition(new Vector3());
    nearbyBoxes = (G.physics.boxes || []).filter(
      (box) =>
        !box.bulletOnly &&
        !box.playerOnly &&
        box.max.x > origin.x - 5 &&
        box.min.x < origin.x + 5 &&
        box.max.z > origin.z - 5 &&
        box.min.z < origin.z + 5,
    );
    rig.model.traverse((o) => {
      if (o.isBone)
        bind.set(o, {
          p: o.position.clone(),
          q: o.quaternion.clone(),
          world: o.getWorldQuaternion(new Quaternion()),
        });
    });
    const direction = new Vector3(
      ...(impact.dir || [Math.sin(seed + 1), 0, -Math.cos(seed + 1)]),
    );
    direction.y = clamp(direction.y, -0.3, 0.3);
    direction.normalize();
    const hit = new Vector3(
      ...(impact.point || b.chest.getWorldPosition(temp).toArray()),
    );
    const strength = clamp(
      0.55 + Math.sqrt(impact.amount || 30) * 0.085,
      0.7,
      1.55,
    );
    for (const [name, radius, mass] of JOINTS) {
      const bone = b[name];
      if (!bone) continue;
      const pos = bone.getWorldPosition(new Vector3());
      const near = Math.exp(-pos.distanceToSquared(hit) * 2),
        foot = /Foot|Toe/.test(name),
        hip = /UpLeg|Hips/.test(name);
      const v = velocity
        .clone()
        .setY(Math.min(0, velocity.y || 0))
        .clampLength(0, 3.5)
        .multiplyScalar(0.65);
      v.addScaledVector(
        direction,
        strength * (foot ? 0.04 : hip ? 0.2 : 0.5 + near * 0.7),
      );
      v.y -= foot ? 0 : 0.08 + near * 0.1;
      // Small uneven support loss, seeded rather than a random launch impulse.
      if (/Spine|Head|Neck/.test(name)) {
        v.x += Math.sin(seed * 2.3 + 0.5) * 0.12;
        v.z += Math.cos(seed * 1.7) * 0.12;
      }
      nodes.set(name, {
        name,
        bone,
        radius,
        inv: 1 / mass,
        pos,
        previous: pos.clone().addScaledVector(v, -1 / 90),
        contact: false,
      });
    }
    for (const n of nodes.values()) {
      let parent = n.bone.parent;
      while (parent?.isBone && !nodes.has(parent.name.replace("mixamorig", "")))
        parent = parent.parent;
      const parentName = parent?.name.replace("mixamorig", "");
      if (nodes.has(parentName)) link(parentName, n.name);
    }
    // Pelvis/shoulder widths and torso volume remain rigid enough to avoid a rubber body.
    for (const pair of [
      ["LeftUpLeg", "RightUpLeg"],
      ["LeftShoulder", "RightShoulder"],
      ["LeftArm", "RightArm"],
      ["LeftUpLeg", "Spine"],
      ["RightUpLeg", "Spine"],
      ["LeftArm", "Spine1"],
      ["RightArm", "Spine1"],
      ["LeftShoulder", "Spine1"],
      ["RightShoulder", "Spine1"],
      ["Spine1", "Neck"],
    ])
      link(...pair, 0.9);
    link("Hips", "Spine2", 0.5, 0.92, 1.02);
    link("Spine2", "Head", 0.45, 0.88, 1.03);
    for (const prefix of ["Left", "Right"]) {
      link(prefix + "UpLeg", prefix + "Foot", 0.65, 0.42, 1.015);
      link(prefix + "Arm", prefix + "Hand", 0.6, 0.32, 1.5);
      link("Hips", prefix + "Leg", 0.28, 0.85, 1.15);
    }
    frame(
      nodes.get("LeftUpLeg").pos,
      nodes.get("RightUpLeg").pos,
      nodes.get("Hips").pos,
      nodes.get("Spine").pos,
      bindPelvis,
    ).invert();
    frame(
      nodes.get("LeftArm").pos,
      nodes.get("RightArm").pos,
      nodes.get("Spine1").pos,
      nodes.get("Neck").pos,
      bindChest,
    ).invert();
    b.handR.getWorldPosition(savedHand);
    rig.rifle.getWorldPosition(savedRifle);
  }
  function groundAt(p, ceiling) {
    if (!G.physics.terrainHeight)
      return G.physics.groundHeight(p.x, p.z, ceiling);
    let y = G.physics.terrainHeight(p.x, p.z);
    for (const box of nearbyBoxes)
      if (
        p.x >= box.min.x &&
        p.x <= box.max.x &&
        p.z >= box.min.z &&
        p.z <= box.max.z &&
        box.max.y <= ceiling &&
        box.max.y > y
      )
        y = box.max.y;
    return y;
  }
  function collision(n, h, record = false) {
    const p = n.pos,
      r = n.radius;
    const ground = groundAt(p, Math.max(n.previous.y, p.y) + 0.12);
    n.contact = false;
    if (p.y < ground + r) {
      p.y = ground + r;
      n.contact = true;
    }
    for (const box of nearbyBoxes) {
      if (box.bulletOnly || box.playerOnly) continue;
      const min = box.min,
        max = box.max;
      if (
        p.x + r < min.x ||
        p.x - r > max.x ||
        p.y + r < min.y ||
        p.y - r > max.y ||
        p.z + r < min.z ||
        p.z - r > max.z
      )
        continue;
      temp.set(
        clamp(p.x, min.x, max.x),
        clamp(p.y, min.y, max.y),
        clamp(p.z, min.z, max.z),
      );
      delta.subVectors(p, temp);
      const d = delta.length();
      if (d > 1e-6 && d < r) {
        p.addScaledVector(delta, (r - d) / d);
        n.contact = true;
      } else if (d < 1e-6) {
        const faces = [
          p.x - min.x,
          max.x - p.x,
          p.y - min.y,
          max.y - p.y,
          p.z - min.z,
          max.z - p.z,
        ];
        const index = faces.indexOf(Math.min(...faces)),
          axis = Math.floor(index / 2);
        p.setComponent(
          axis,
          index % 2 ? max.getComponent(axis) + r : min.getComponent(axis) - r,
        );
        n.contact = true;
      }
    }
    if (record && n.contact) {
      const speed = p.distanceTo(n.previous) / h;
      if (
        /Spine2|Hips/.test(n.name) &&
        speed > 0.85 &&
        elapsed > 0.18 &&
        impactCount < 2
      ) {
        impactCount++;
        G.events?.emit("enemy:bodyImpact", {
          pos: p.clone(),
          speed: Math.min(speed, 4),
        });
      }
      // Inelastic contact: no repeated bouncing or skating after the body settles.
      delta.subVectors(p, n.previous);
      delta.y = 0;
      delta.multiplyScalar(0.48);
      n.previous.copy(p).sub(delta);
    }
  }
  function solve(h) {
    for (const n of nodes.values()) {
      delta.subVectors(n.pos, n.previous).multiplyScalar(Math.exp(-1.8 * h));
      n.previous.copy(n.pos);
      n.pos.add(delta);
      n.pos.y -= 9.81 * h * h;
    }
    for (let iteration = 0; iteration < 12; iteration++) {
      maxError = 0;
      for (const c of constraints) {
        delta.subVectors(c.b.pos, c.a.pos);
        const d = delta.length();
        if (d < 1e-8) continue;
        const target = clamp(d, c.min, c.max),
          error = d - target;
        maxError = Math.max(maxError, Math.abs(error));
        delta.multiplyScalar(((error / d) * c.stiffness) / (c.a.inv + c.b.inv));
        c.a.pos.addScaledVector(delta, c.a.inv);
        c.b.pos.addScaledVector(delta, -c.b.inv);
      }
      if (iteration % 3 === 0) {
        const pairs = [
          ["LeftLeg", "RightLeg"],
          ["LeftFoot", "RightFoot"],
        ];
        for (const hand of [
          "LeftHand",
          "RightHand",
          "LeftForeArm",
          "RightForeArm",
        ])
          for (const torso of ["Hips", "Spine1", "Spine2", "Head"])
            pairs.push([hand, torso]);
        for (const [left, right] of pairs) {
          const n = nodes.get(left),
            m = nodes.get(right);
          delta.subVectors(n.pos, m.pos);
          const d = delta.length(),
            r = (n.radius + m.radius) * 0.82;
          if (d > 0.00001 && d < r) {
            delta.multiplyScalar((((r - d) / d) * 0.45) / (n.inv + m.inv));
            n.pos.addScaledVector(delta, n.inv);
            m.pos.addScaledVector(delta, -m.inv);
          }
        }
      }
      for (const n of nodes.values()) collision(n, h);
    }
    let motion = 0;
    for (const n of nodes.values()) {
      collision(n, h, true);
      motion += n.pos.distanceToSquared(n.previous) / (h * h);
    }
    quiet = elapsed > 1.1 && motion / nodes.size < 0.012 ? quiet + h : 0;
    if (quiet > 0.45 || elapsed > 5) asleep = true;
  }
  function setWorldRotation(bone, rotation) {
    bone.parent.getWorldQuaternion(parentQ).invert();
    bone.quaternion.copy(parentQ).multiply(rotation);
    bone.updateWorldMatrix(false, true);
  }
  function aim(name, child) {
    const n = nodes.get(name),
      end = nodes.get(child);
    if (!n || !end) return;
    if (name === "Spine2") {
      frame(
        nodes.get("LeftArm").pos,
        nodes.get("RightArm").pos,
        nodes.get("Spine1").pos,
        nodes.get("Neck").pos,
        q,
      );
      q.multiply(bindChest).multiply(bind.get(b.chest).world);
      setWorldRotation(b.chest, q);
    }
    n.bone.getWorldPosition(a);
    end.bone.getWorldPosition(c);
    a.subVectors(c, a).normalize();
    c.subVectors(end.pos, n.pos).normalize();
    if (c.lengthSq() < 0.01) return;
    q.setFromUnitVectors(a, c);
    n.bone.getWorldQuaternion(worldQ);
    q.multiply(worldQ);
    setWorldRotation(n.bone, q);
  }
  function pose() {
    for (const [bone, p] of bind) {
      bone.position.copy(p.p);
      bone.quaternion.copy(p.q);
    }
    rig.group.updateMatrixWorld(true);
    b.hips.parent.worldToLocal(temp.copy(nodes.get("Hips").pos));
    b.hips.position.copy(temp);
    frame(
      nodes.get("LeftUpLeg").pos,
      nodes.get("RightUpLeg").pos,
      nodes.get("Hips").pos,
      nodes.get("Spine").pos,
      q,
    );
    q.multiply(bindPelvis).multiply(bind.get(b.hips).world);
    setWorldRotation(b.hips, q);
    for (const pair of [
      ["Hips", "Spine"],
      ["Spine", "Spine1"],
      ["Spine1", "Spine2"],
      ["Spine2", "Neck"],
      ["Neck", "Head"],
      ["LeftShoulder", "LeftArm"],
      ["RightShoulder", "RightArm"],
      ["LeftArm", "LeftForeArm"],
      ["LeftForeArm", "LeftHand"],
      ["RightArm", "RightForeArm"],
      ["RightForeArm", "RightHand"],
      ["LeftUpLeg", "LeftLeg"],
      ["LeftLeg", "LeftFoot"],
      ["LeftFoot", "LeftToeBase"],
      ["RightUpLeg", "RightLeg"],
      ["RightLeg", "RightFoot"],
      ["RightFoot", "RightToeBase"],
    ])
      aim(...pair);
    for (const [solve, end, pole] of limbSolvers)
      solve(nodes.get(end).pos, nodes.get(pole).pos);
    aim("LeftFoot", "LeftToeBase");
    aim("RightFoot", "RightToeBase");
    for (const [bone, rest] of fingerRest)
      bone.quaternion.slerp(rest, Math.min(0.45, elapsed * 0.6));
    // Relax the neck a little; preserve the captured orientation, never reset to T-pose.
    b.head.quaternion.multiply(
      q.setFromAxisAngle(new Vector3(1, 0, 0), Math.min(0.18, elapsed * 0.18)),
    );
    rig.group.updateMatrixWorld(true);
    if (!gun.released) {
      b.handR.getWorldPosition(temp).sub(savedHand).add(savedRifle);
      rig.rifle.parent.worldToLocal(temp);
      rig.rifle.position.copy(temp);
    }
  }
  function updateGun(h) {
    if (!gun.released && elapsed > 0.16) {
      gun.released = true;
      dropRoot.attach(rig.weapon);
      rig.weapon.getWorldPosition(gun.pos);
      rig.weapon.getWorldQuaternion(gun.q);
      gun.vel.set(Math.sin(seed) * 0.22, -0.2, Math.cos(seed) * 0.22);
      gun.rest.setFromEuler(new Euler(0.08, seed * 0.73, Math.PI / 2));
    }
    if (!gun.released || gun.asleep) return;
    gun.vel.y -= 9.81 * h;
    gun.pos.addScaledVector(gun.vel, h);
    gun.q.slerp(gun.rest, 1 - Math.exp(-5 * h));
    dropRoot.worldToLocal(temp.copy(gun.pos));
    rig.weapon.position.copy(temp);
    dropRoot.getWorldQuaternion(parentQ).invert();
    rig.weapon.quaternion.copy(parentQ).multiply(gun.q);
    rig.weapon.updateWorldMatrix(false, true);
    bounds.setFromObject(rig.weapon);
    const ground = groundAt(gun.pos, gun.pos.y + 0.1);
    if (bounds.min.y < ground + 0.025) {
      gun.pos.y += ground + 0.025 - bounds.min.y;
      gun.vel.set(0, 0, 0);
      dropRoot.worldToLocal(temp.copy(gun.pos));
      rig.weapon.position.copy(temp);
      if (elapsed > 1.1) gun.asleep = true;
    }
  }
  return {
    begin,
    reset,
    get active() {
      return active;
    },
    debug: {
      nodes,
      constraints,
      get elapsed() {
        return elapsed;
      },
      get asleep() {
        return asleep;
      },
      get maxError() {
        return maxError;
      },
    },
    update(dt) {
      if (!active) return;
      accumulator += Math.min(0.2, Math.max(0, dt));
      const h = 1 / 90;
      while (accumulator + 1e-8 >= h) {
        elapsed += h;
        if (!asleep) solve(h);
        updateGun(h);
        accumulator -= h;
      }
      pose();
    },
  };
}
