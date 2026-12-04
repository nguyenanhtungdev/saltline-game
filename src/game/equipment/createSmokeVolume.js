import * as T from "three";
import { smokeRadius } from "../../../shared/equipment.js";

/** A fixed buffer of billboards, one draw call for every active smoke screen. */
export function createSmokeVolume(G) {
  const capacity = 20 * 24;
  const geometry = new T.PlaneGeometry(1, 1);
  const alpha = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
  const seed = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
  geometry.setAttribute("puffAlpha", alpha);
  geometry.setAttribute("puffSeed", seed);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    uniforms: {
      time: { value: 0 },
      tint: { value: new T.Color(G.polar ? 0xaebac2 : 0xb8bab6) },
    },
    vertexShader: `attribute float puffAlpha; attribute float puffSeed; varying vec2 vUv; varying float vAlpha; varying float vSeed;
      void main() { vUv=uv; vAlpha=puffAlpha; vSeed=puffSeed;
        vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*length(instanceMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `uniform float time; uniform vec3 tint; varying vec2 vUv; varying float vAlpha; varying float vSeed;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) { vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
      void main() { vec2 p=vUv*2.-1.; float r=length(p);
        float n=noise(vUv*4.+vSeed+vec2(time*.12,-time*.07));
        n+=.5*noise(vUv*9.-time*.09+vSeed);
        float a=(1.-smoothstep(.25+n*.14,1.,r))*vAlpha;
        if(a<.01) discard;
        gl_FragColor=vec4(tint*(.76+n*.22+vUv.y*.12),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.name = "tactical-smoke-volumes";
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 7;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  G.scene.add(mesh);
  G.lifecycle.defer(() => mesh.dispose());
  const dummy = new T.Object3D();
  return {
    mesh,
    update(clouds, time) {
      material.uniforms.time.value = time;
      let index = 0;
      for (const c of clouds.slice(0, 20)) {
        const radius = smokeRadius(c);
        if (radius < 0.05) continue;
        for (let n = 0; n < 24; n++) {
          const angle = n * 2.399963 + c.id * 0.37,
            spread = Math.sqrt((n + 0.5) / 24) * radius * 0.72,
            drift = Math.sin(time * 0.5 + n) * radius * 0.025;
          dummy.position.set(
            c.pos.x + Math.cos(angle) * spread + drift,
            c.pos.y + 1.25 + Math.sin(n * 3.73) * radius * 0.25,
            c.pos.z + Math.sin(angle) * spread,
          );
          dummy.scale.setScalar(radius * (1.15 + (n % 3) * 0.08));
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          alpha.setX(index, Math.min(0.72, c.age * 0.8, (16 - c.age) * 0.36));
          seed.setX(index, n * 8.1 + c.id * 3.7);
          index++;
        }
      }
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = true;
      alpha.needsUpdate = seed.needsUpdate = true;
    },
  };
}
