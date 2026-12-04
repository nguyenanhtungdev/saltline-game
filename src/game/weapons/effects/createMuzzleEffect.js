import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  TorusGeometry,
} from "three";

/** Persistent meshes: a shot updates uniforms instead of allocating new GPU objects. */
export function createMuzzleEffect(definition) {
  const root = new Group();
  root.name = "muzzle-plume";
  const uniforms = {
    uPulse: { value: 0 },
    uTime: { value: 0 },
    uSeed: { value: 0 },
    uColor: { value: new Color(definition.flash) },
    uEnergy: { value: definition.kind === "energy" ? 1 : 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader:
      "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float uPulse,uTime,uSeed,uEnergy;uniform vec3 uColor;varying vec2 vUv;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.54);}
      void main(){vec2 p=(vUv-.5)*2.;float taper=mix(.16,.83,(p.y+1.)*.5);float plume=1.-smoothstep(taper*.35,taper,abs(p.x));
        plume*=1.-smoothstep(.48,1.,abs(p.y));plume*=.65+.35*hash(floor(vUv*30.+uTime*17.));
        float core=exp(-abs(p.x)*19.)*(1.-smoothstep(.2,1.,abs(p.y)));float stripes=.6+.4*sin(vUv.y*65.-uTime*80.);
        float alpha=(plume*.75+core)*uPulse;vec3 col=mix(uColor,vec3(.9,.97,1.),core*.8);
        gl_FragColor=vec4(col*(4.+core*9.)*mix(1.,stripes,uEnergy),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const scale =
    definition.kind === "shotgun"
      ? 1.6
      : definition.kind === "pistol"
        ? 0.8
        : definition.kind === "smg"
          ? 0.5
          : 1;
  for (const angle of [0, Math.PI / 2]) {
    const m = new Mesh(new PlaneGeometry(0.11 * scale, 0.27 * scale), material);
    m.rotation.x = Math.PI / 2;
    m.rotation.z = angle;
    m.position.z = -0.1 * scale;
    m.frustumCulled = false;
    root.add(m);
  }
  const disc = new Mesh(
    new PlaneGeometry(0.12 * scale, 0.12 * scale),
    material,
  );
  disc.position.z = -0.015;
  root.add(disc);
  const ring = new Mesh(
    new TorusGeometry(0.033 * scale, 0.002, 5, 28),
    material,
  );
  root.add(ring);
  ring.visible = definition.kind === "energy";
  let age = 1;
  return {
    root,
    trigger(seed) {
      age = 0;
      uniforms.uSeed.value = seed;
    },
    update(dt) {
      age += dt;
      uniforms.uTime.value += dt;
      uniforms.uPulse.value = Math.max(
        0,
        1 - age / (definition.kind === "energy" ? 0.11 : 0.065),
      );
      root.visible = uniforms.uPulse.value > 0;
      ring.scale.setScalar(1 + age * 17);
    },
  };
}
