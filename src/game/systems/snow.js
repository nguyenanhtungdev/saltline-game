// Imported from the user-provided Saltline game; public systems have descriptive names.
import * as THREE from "three";
import { createRandom } from "../core/random.js";
import { SUN } from "../core/config.js";

// Snow uses the original rain system's instanced-quad, world-wrap and roof-mask
// approach, with slow fluttering flakes instead of fast rain streaks.
function createPolarSnowfall(G, parent) {
  const T = THREE,
    rng = createRandom(4303),
    group = new T.Group();
  group.name = "polar-snow-weather";
  parent.add(group);
  const profiles = {
    low: [4500, 600, 600, 200],
    medium: [8500, 1000, 1200, 400],
    high: [12000, 1600, 2000, 650],
    ultra: [16000, 2400, 3000, 900],
  };
  const counts = profiles[G.quality.name] || profiles.medium;
  const common = {
    uTime: {
      value: 0,
    },
    uDrift: {
      value: new T.Vector2(),
    },
    uSnow: {
      value: 0.92,
    },
    uGust: {
      value: 0.5,
    },
    uPix: {
      value: 0.002,
    },
    uRoomCount: {
      value: 0,
    },
    uRoomMin: {
      value: Array.from(
        {
          length: 12,
        },
        () => new T.Vector3(),
      ),
    },
    uRoomMax: {
      value: Array.from(
        {
          length: 12,
        },
        () => new T.Vector3(),
      ),
    },
    uSunDir: {
      value: SUN.dir.clone(),
    },
    uSunCol: {
      value: SUN.color.clone().multiplyScalar(0.8),
    },
  };
  const vertex = `
    uniform float uTime,uSnow,uGust,uPix,uLayer;uniform vec2 uDrift;uniform vec3 uBox,uSunDir,uSunCol;
    uniform int uRoomCount;uniform vec3 uRoomMin[12],uRoomMax[12];
    attribute vec4 aSeed;varying vec2 vUv;varying float vAlpha,vLayer,vSeed;varying vec3 vColor;
    vec2 snowHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
    bool underRoof(vec3 p){for(int i=0;i<12;i++){if(i>=uRoomCount)break;if(all(greaterThan(p,uRoomMin[i]))&&all(lessThan(p,uRoomMax[i])))return true;}return false;}
    void main(){
      vUv=position.xy;vLayer=uLayer;vSeed=aSeed.w;
      float speed=.8+1.7*aSeed.w;
      vec3 p=aSeed.xyz*uBox+vec3(uDrift.x*speed,-uTime*speed,uDrift.y*speed);
      p=mod(p-cameraPosition+.5*uBox,uBox)-.5*uBox+cameraPosition;
      float flutter=uTime*(.7+aSeed.y*1.7)+aSeed.z*41.;
      p.x+=sin(flutter)*(.12+aSeed.x*.32);p.z+=cos(flutter*.83)*.22;
      float life=1.;
      if(uLayer>1.5){
        p.y=.07+aSeed.y*.5+sin(flutter)*.04;
        if(uLayer>2.5){
          float t=uTime*(.7+aSeed.z*.8)+aSeed.w*43.;life=fract(t);
          vec2 r=snowHash(aSeed.xy*91.7+floor(t)*.371)-.5;
          p.xz=floor(cameraPosition.xz/4.)*4.+r*26.;p.y=.035+sin(life*3.14159)*.075;
        }
      }
      vec3 toP=p-cameraPosition;float dist=length(toP),kill=0.;
      if(p.y<.015||underRoof(p)||fract(aSeed.w*37.1+aSeed.x)>uSnow)kill=1.;
      float maxDist=uLayer<.5?34.:uLayer<1.5?13.:20.;
      float fade=smoothstep(.45,1.3,dist)*(1.-smoothstep(maxDist*.65,maxDist,dist));
      float physical=uLayer<.5?.014+aSeed.w*.035:.025+aSeed.w*.065;
      float size=max(physical,dist*uPix*.72);
      float angle=flutter*.65+aSeed.x*29.;vec2 q=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*position.xy;
      vec2 scale=vec2(size,size*(.8+.4*abs(sin(flutter))));
      float alpha=.7*min(1.,physical/size)*fade;
      if(uLayer>1.5){
        q=position.xy;
        scale=vec2(.35+aSeed.x*.95,.065+aSeed.y*.16);
        alpha=.075*fade*(.2+.8*uGust);
        if(uLayer>2.5){scale=vec2(.07+aSeed.z*.12)*(1.+life);alpha=.36*fade*(1.-life)*smoothstep(0.,.12,life);}
      }
      float back=pow(max(0.,dot(normalize(toP),uSunDir)),5.);
      vColor=vec3(.74,.84,.98)+uSunCol*(.12+back*.7);
      vAlpha=kill>.5?0.:alpha;
      vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q*scale;
      gl_Position=kill>.5?vec4(2.,2.,2.,1.):projectionMatrix*mv;
    }`;
  const fragment = `
    varying vec2 vUv;varying float vAlpha,vLayer,vSeed;varying vec3 vColor;
    void main(){
      vec2 p=vUv*2.;float r=length(p),edge;
      if(vLayer>1.5){edge=exp(-dot(p,p)*3.5)*(1.-smoothstep(.3,1.,r));}
      else{
        float lobe=.92+.08*cos(atan(p.y,p.x)*6.+vSeed*9.);
        edge=(1.-smoothstep(.18,lobe,r))*(.75+.25*exp(-r*r*12.));
      }
      float a=edge*vAlpha;if(a<.004)discard;gl_FragColor=vec4(vColor,a);
    }`;
  const layers = [];
  function layer(name, index, count, volume) {
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0],
        3,
      ),
    );
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng();
    geo.setAttribute("aSeed", new T.InstancedBufferAttribute(seeds, 4));
    geo.instanceCount = count;
    const uniforms = {
      ...common,
      uLayer: {
        value: index,
      },
      uBox: {
        value: new T.Vector3(...volume),
      },
    };
    const mat = new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: T.DoubleSide,
      fog: false,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 880 + index;
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
    layers.push(mesh);
    return mesh;
  }
  layer("polar-snow-distant", 0, counts[0], [48, 28, 48]);
  layer("polar-snow-near", 1, counts[1], [18, 18, 18]);
  layer("polar-snow-spindrift", 2, counts[2], [38, 2, 38]);
  layer("polar-snow-impacts", 3, counts[3], [26, 1, 26]);
  let time = 0,
    target = Number.isFinite(+G.params.snow)
      ? Math.max(0, Math.min(1, +G.params.snow))
      : 0.92,
    enabled = true;
  common.uSnow.value = target;
  const wind = new T.Vector2(-1.7, 0.6);
  const api = {
    group,
    layers,
    wind,
    profiles,
    counts,
    get particleCount() {
      return counts.reduce((sum, n) => sum + n, 0);
    },
    get level() {
      return common.uSnow.value;
    },
    get gust() {
      return common.uGust.value;
    },
    get time() {
      return time;
    },
    setIntensity(value, immediate = false) {
      if (Number.isFinite(value)) {
        target = Math.max(0, Math.min(1, value));
        if (immediate) common.uSnow.value = target;
      }
    },
    setEnabled(value) {
      enabled = !!value;
      group.visible = enabled;
    },
    update(dt) {
      dt = Math.max(0, Math.min(0.25, dt || 0));
      time += dt;
      common.uTime.value = time;
      common.uSnow.value +=
        (target - common.uSnow.value) * (1 - Math.exp(-dt * 0.8));
      const gust =
        0.5 + 0.28 * Math.sin(time * 0.19) + 0.22 * Math.sin(time * 0.61 + 1.1);
      common.uGust.value = gust;
      wind.set(-1.1 - gust * 2.2, 0.35 + Math.sin(time * 0.23) * 0.8);
      common.uDrift.value.addScaledVector(wind, dt);
      group.visible = enabled && common.uSnow.value > 0.005;
      const resolution = G.render?.resolution;
      common.uPix.value =
        (2 * Math.tan((G.camera.fov * Math.PI) / 360)) /
        Math.max(1, resolution?.y || 900);
      const rooms = G.level?.interiorBoxes || [];
      common.uRoomCount.value = Math.min(12, rooms.length);
      for (let i = 0; i < common.uRoomCount.value; i++) {
        common.uRoomMin.value[i].copy(rooms[i].min);
        common.uRoomMin.value[i].x -= 0.16;
        common.uRoomMin.value[i].y -= 0.5;
        common.uRoomMin.value[i].z -= 0.16;
        common.uRoomMax.value[i].copy(rooms[i].max);
        common.uRoomMax.value[i].x += 0.16;
        common.uRoomMax.value[i].y += 0.2;
        common.uRoomMax.value[i].z += 0.16;
      }
    },
    stats() {
      return {
        particles: api.particleCount,
        layers: 4,
        level: api.level,
        gust: api.gust,
        wind: wind.toArray(),
        roofVolumes: common.uRoomCount.value,
        worldWrap: true,
      };
    },
  };
  api.update(0);
  return api;
}

// Districts share the established panel/steel/snow palette and physical scale.

export { createPolarSnowfall };
