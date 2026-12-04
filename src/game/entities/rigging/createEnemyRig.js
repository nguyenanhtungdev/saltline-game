import {
  Bone,
  Box3,
  BufferAttribute,
  Group,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from "three";
import { sa } from "../../core/math.js";

/** Merge rigid weighted parts into one shared geometry with articulated bones. */
export class EnemyRigBuilder {
  constructor() {
    ((this.bones = []),
      (this.index = {}),
      (this.slots = {}),
      (this.order = []));
  }
  bone(e, t, n = 0, s = 0, o = 0) {
    let r = t ? this.bones[this.index[t]] : null;
    if (t && !r) throw new Error("rig: unknown parent bone " + t);
    let a = {
      name: e,
      parent: r ? r.i : -1,
      local: [n, s, o],
      world: [
        n + (r ? r.world[0] : 0),
        s + (r ? r.world[1] : 0),
        o + (r ? r.world[2] : 0),
      ],
      i: this.bones.length,
    };
    return ((this.index[e] = a.i), this.bones.push(a), a);
  }
  add(e, t, n, s = [1, 1, 1], o = !0) {
    let r = this.bones[this.index[t]];
    if (!r) throw new Error("rig: unknown bone " + t);
    let a = n;
    a.attributes.normal || a.computeVertexNormals();
    for (let p of Object.keys(a.attributes))
      p !== "position" && p !== "normal" && p !== "uv" && a.deleteAttribute(p);
    let l = a.attributes.position.count;
    (a.attributes.uv ||
      a.setAttribute("uv", new BufferAttribute(new Float32Array(l * 2), 2)),
      a.translate(r.world[0], r.world[1], r.world[2]));
    let c = new Float32Array(l * 3),
      u = new Uint16Array(l * 4),
      h = new Float32Array(l * 4),
      f = a.attributes.normal;
    for (let p = 0; p < l; p++) {
      let d = o ? 0.74 + 0.26 * (f.getY(p) * 0.5 + 0.5) : 1;
      ((c[p * 3] = s[0] * d),
        (c[p * 3 + 1] = s[1] * d),
        (c[p * 3 + 2] = s[2] * d),
        (u[p * 4] = r.i),
        (h[p * 4] = 1));
    }
    return (
      a.setAttribute("color", new BufferAttribute(c, 3)),
      a.setAttribute("skinIndex", new BufferAttribute(u, 4)),
      a.setAttribute("skinWeight", new BufferAttribute(h, 4)),
      this.slots[e] || ((this.slots[e] = []), this.order.push(e)),
      this.slots[e].push(a),
      this
    );
  }
  build(e) {
    let t = (e || this.order).filter(
        (o) => this.slots[o] && this.slots[o].length,
      ),
      n = t.map((o) => {
        let r = this.slots[o],
          l = r.some((u) => !u.index)
            ? r.map((u) => (u.index ? u.toNonIndexed() : u))
            : r,
          c = sa(l, !1);
        return c.index ? c.toNonIndexed() : c;
      }),
      s = sa(n, !0);
    return (
      s.computeBoundingSphere(),
      s.computeBoundingBox(),
      {
        geometry: s,
        slots: t,
        bones: this.bones,
        tris: s.attributes.position.count / 3,
      }
    );
  }
}
export function createEnemyRig(
  i,
  e,
  {
    castShadow: t = !0,
    receiveShadow: n = !0,
    radius: s = 1.5,
    center: o = [0, 0.5, 0],
    extra: r = null,
  } = {},
) {
  let a = i.bones.map((p) => {
    let d = new Bone();
    return (
      (d.name = p.name),
      d.position.set(p.local[0], p.local[1], p.local[2]),
      d
    );
  });
  i.bones.forEach((p, d) => {
    p.parent >= 0 && a[p.parent].add(a[d]);
  });
  let l = new Group(),
    c = new SkinnedMesh(
      i.geometry,
      i.slots.map((p) => e[p]),
    );
  ((c.castShadow = t),
    (c.receiveShadow = n),
    l.add(c),
    i.bones.forEach((p, d) => {
      p.parent < 0 && c.add(a[d]);
    }),
    l.updateMatrixWorld(!0));
  let u = new Skeleton(a);
  (c.bind(u),
    (c.boundingSphere = new Sphere(new Vector3(o[0], o[1], o[2]), s)),
    (c.boundingBox = new Box3(
      new Vector3(o[0] - s, o[1] - s, o[2] - s),
      new Vector3(o[0] + s, o[1] + s, o[2] + s),
    )));
  let h = {};
  a.forEach((p) => {
    h[p.name] = p;
  });
  let f = {
    group: l,
    mesh: c,
    bones: h,
    skeleton: u,
    extraMesh: null,
  };
  if (r) {
    let p = new SkinnedMesh(
      r.def.geometry,
      r.def.slots.map((d) => e[d]),
    );
    ((p.castShadow = !1),
      (p.receiveShadow = !1),
      (p.renderOrder = 5),
      l.add(p),
      p.updateMatrixWorld(!0),
      p.bind(u, c.bindMatrix),
      (p.boundingSphere = new Sphere(
        new Vector3(o[0], o[1], o[2]),
        r.radius || s,
      )),
      (p.boundingBox = new Box3().setFromCenterAndSize(
        p.boundingSphere.center,
        new Vector3(1, 1, 1).multiplyScalar(2 * (r.radius || s)),
      )),
      (f.extraMesh = p));
  }
  return f;
}
