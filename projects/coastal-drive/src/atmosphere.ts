import * as THREE from 'three';
import type { TimeOfDay } from './types';

export interface AtmospherePalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  sunColor: THREE.Color;
  sunDir: THREE.Vector3;
  fogColor: THREE.Color;
  fogDensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  dirIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  exposure: number;
  cloudTint: THREE.Color;
  headlightIntensity: number;
  streetlampEmissive: number;
}

export const TOD_PALETTES: Record<TimeOfDay, AtmospherePalette> = {
  golden: {
    zenith: new THREE.Color('#24518c'),
    horizon: new THREE.Color('#f7a866'),
    ground: new THREE.Color('#5a4238'),
    sunColor: new THREE.Color('#ffd898'),
    sunDir: new THREE.Vector3(-0.66, 0.34, -0.67).normalize(),
    fogColor: new THREE.Color('#e8a774'),
    fogDensity: 0.00062,
    hemiSky: new THREE.Color('#ffe0b8'),
    hemiGround: new THREE.Color('#6a665e'),
    hemiIntensity: 1.9,
    dirIntensity: 3.3,
    fillColor: new THREE.Color('#8ac4f0'),
    fillIntensity: 1.05,
    exposure: 1.18,
    cloudTint: new THREE.Color('#fff3e2'),
    headlightIntensity: 0.35,
    streetlampEmissive: 0.85,
  },
  dusk: {
    zenith: new THREE.Color('#13234a'),
    horizon: new THREE.Color('#c86258'),
    ground: new THREE.Color('#232538'),
    sunColor: new THREE.Color('#ff8e58'),
    sunDir: new THREE.Vector3(-0.76, 0.14, -0.63).normalize(),
    fogColor: new THREE.Color('#5a3e5a'),
    fogDensity: 0.00088,
    hemiSky: new THREE.Color('#887ab0'),
    hemiGround: new THREE.Color('#2d334c'),
    hemiIntensity: 1.35,
    dirIntensity: 1.85,
    fillColor: new THREE.Color('#6688cc'),
    fillIntensity: 0.78,
    exposure: 1.18,
    cloudTint: new THREE.Color('#d88680'),
    headlightIntensity: 2.6,
    streetlampEmissive: 2.6,
  },
  dawn: {
    zenith: new THREE.Color('#426b96'),
    horizon: new THREE.Color('#f0cfc8'),
    ground: new THREE.Color('#5e6875'),
    sunColor: new THREE.Color('#ffe8d2'),
    sunDir: new THREE.Vector3(0.66, 0.32, -0.68).normalize(),
    fogColor: new THREE.Color('#d6dce4'),
    fogDensity: 0.00125,
    hemiSky: new THREE.Color('#e8f2fc'),
    hemiGround: new THREE.Color('#6c7884'),
    hemiIntensity: 1.85,
    dirIntensity: 2.6,
    fillColor: new THREE.Color('#b0cce6'),
    fillIntensity: 0.95,
    exposure: 1.12,
    cloudTint: new THREE.Color('#f8eae6'),
    headlightIntensity: 0.85,
    streetlampEmissive: 1.1,
  },
};

export interface LivingAtmosphere {
  group: THREE.Group;
  skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
  sunFlare: THREE.Sprite;
  cloudMat: THREE.MeshLambertMaterial;
  dustPoints: THREE.Points;
  update(time: number, dt: number, cameraPos: THREE.Vector3): void;
  applyTimeOfDay(tod: TimeOfDay): AtmospherePalette;
}

export function createLivingAtmosphere(lensFlareTex: THREE.Texture): LivingAtmosphere {
  const group = new THREE.Group();
  const initPal = TOD_PALETTES.golden;

  // 1. Atmospheric Gradient Sky Dome with Sun Disc
  const skyUniforms = {
    uZenith: { value: initPal.zenith.clone() },
    uHorizon: { value: initPal.horizon.clone() },
    uGround: { value: initPal.ground.clone() },
    uSunDir: { value: initPal.sunDir.clone() },
    uSunColor: { value: initPal.sunColor.clone() },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -1.0, 1.0);
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(max(h, 1e-4), 0.52))
          : mix(uHorizon, uGround, pow(max(-h, 1e-4), 0.45));

        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        // Warm atmospheric glow around low sun
        col += uSunColor * pow(sunDot, 12.0) * 0.42;
        col += uSunColor * pow(sunDot, 160.0) * 0.9;
        // Crisp bright sun disc
        float disc = smoothstep(0.9986, 0.9994, sunDot);
        col += vec3(1.8, 1.55, 1.15) * disc;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), skyMat);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // 2. Subtle Anamorphic Sun Lens Flare Sprite
  const flareMat = new THREE.SpriteMaterial({
    map: lensFlareTex,
    color: initPal.sunColor.clone(),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const sunFlare = new THREE.Sprite(flareMat);
  sunFlare.scale.set(300, 128, 1);
  group.add(sunFlare);

  // 3. Distant Layered Mountain Silhouettes around the bay horizon for true parallax depth
  const mtnGroup = new THREE.Group();
  const ringConfigs = [
    { radius: 880, height: 145, color: 0x5c4654, opacity: 0.95, freq: 7 },
    { radius: 1080, height: 225, color: 0x3b354d, opacity: 0.9, freq: 5 },
  ];
  for (const rc of ringConfigs) {
    const segs = 96;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cx = Math.cos(a) * rc.radius;
      const cz = Math.sin(a) * rc.radius;
      // Open ocean bay gap toward the sun (-X, -Z) so the horizon stays open over water
      const openOcean = Math.max(0, Math.sin(a - 0.8) * 0.5 + 0.5);
      const ridge =
        (Math.sin(a * rc.freq) * 0.45 +
          Math.sin(a * rc.freq * 2.3 + 1.4) * 0.3 +
          Math.cos(a * rc.freq * 4.1) * 0.25) *
          0.5 +
        0.5;
      const h = -18 + ridge * rc.height * (0.2 + openOcean * 0.9);
      positions.push(cx, -30, cz);
      positions.push(cx, h, cz);
      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color: rc.color,
      side: THREE.DoubleSide,
      fog: true,
    });
    mtnGroup.add(new THREE.Mesh(geo, mat));
  }
  group.add(mtnGroup);

  // 4. Drifting Golden-Hour Cumulus Clouds (InstancedMesh)
  const cloudCount = 72;
  const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
  // Soft warm white-gold cumulus: emissive Lambert (flat, no specular, no
  // green cast), fog off so sunset fog cannot turn them tan/muddy blobs.
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xfff6e8,
    emissive: initPal.cloudTint.clone(),
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    fog: false,
  });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  clouds.frustumCulled = false;

  interface CloudSpec {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    speed: number;
  }
  const cloudSpecs: CloudSpec[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < cloudCount; i++) {
    const clusterIdx = Math.floor(i / 4);
    const subIdx = i % 4;
    const angle = (clusterIdx / (cloudCount / 4)) * Math.PI * 2 + 0.3;
    const dist = 360 + (clusterIdx % 5) * 120;
    const baseX = Math.cos(angle) * dist;
    const baseZ = Math.sin(angle) * dist;
    const baseY = 230 + (clusterIdx % 4) * 42;
    const ox = (subIdx - 1.5) * 26;
    const oy = (subIdx === 1 || subIdx === 2 ? 9 : 0);
    const oz = ((subIdx % 2) - 0.5) * 18;
    const spec: CloudSpec = {
      x: baseX + ox,
      y: baseY + oy,
      z: baseZ + oz,
      sx: 26 + (subIdx % 3) * 9,
      sy: 8 + (subIdx === 1 ? 5 : 1.5),
      sz: 18 + (subIdx % 2) * 7,
      speed: 2.2 + (clusterIdx % 3) * 0.9,
    };
    cloudSpecs.push(spec);
    dummy.position.set(spec.x, spec.y, spec.z);
    dummy.scale.set(spec.sx, spec.sy, spec.sz);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  group.add(clouds);

  // 5. Distant Soaring Seagulls over the Ocean Bay (InstancedMesh)
  const gullCount = 14;
  const gullGeo = new THREE.BufferGeometry();
  // Simple V-wing silhouette
  gullGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        0, 0, 0.5,
        -1.1, 0.25, -0.2,
        0, 0, -0.35,
        0, 0, 0.5,
        0, 0, -0.35,
        1.1, 0.25, -0.2,
      ],
      3
    )
  );
  gullGeo.computeVertexNormals();
  const gullMat = new THREE.MeshBasicMaterial({
    color: 0xf7efe6,
    side: THREE.DoubleSide,
  });
  const gulls = new THREE.InstancedMesh(gullGeo, gullMat, gullCount);
  gulls.frustumCulled = false;
  const gullSpecs = Array.from({ length: gullCount }, (_, i) => ({
    cx: -70 + (i % 4) * 55,
    cz: -40 + Math.floor(i / 4) * 55,
    radius: 35 + (i % 5) * 16,
    altitude: 22 + (i % 4) * 11,
    speed: 0.22 + (i % 3) * 0.08,
    phase: i * 1.3,
  }));
  group.add(gulls);

  // 6. Sunlit Floating Dust Motes near the Road (Points)
  const dustCount = 240;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 120;
    dustPos[i * 3 + 1] = Math.random() * 14 + 0.5;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffdfaa,
    size: 0.12,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  let ambientAccum = 1;
  return {
    group,
    skyUniforms,
    sunFlare,
    cloudMat,
    dustPoints,
    applyTimeOfDay(tod: TimeOfDay): AtmospherePalette {
      const p = TOD_PALETTES[tod];
      skyUniforms.uZenith.value.copy(p.zenith);
      skyUniforms.uHorizon.value.copy(p.horizon);
      skyUniforms.uGround.value.copy(p.ground);
      skyUniforms.uSunDir.value.copy(p.sunDir);
      skyUniforms.uSunColor.value.copy(p.sunColor);
      flareMat.color.copy(p.sunColor);
      flareMat.opacity = tod === 'dusk' ? 0.45 : tod === 'dawn' ? 0.5 : 0.7;
      cloudMat.emissive.copy(p.cloudTint);
      return p;
    },
    update(time: number, dt: number, cameraPos: THREE.Vector3) {
      // Clouds/gulls/dust at ~12 Hz: instance matrix uploads every frame
      // are pure CPU/GPU waste for slow ambient motion.
      ambientAccum += dt;
      if (ambientAccum < 0.08) {
        skyDome.position.copy(cameraPos);
        sunFlare.position.copy(cameraPos).addScaledVector(skyUniforms.uSunDir.value, 950);
        return;
      }
      dt = ambientAccum;
      ambientAccum = 0;
      // Keep sky dome & sun flare centered on camera so horizon is infinite
      skyDome.position.copy(cameraPos);
      sunFlare.position
        .copy(cameraPos)
        .addScaledVector(skyUniforms.uSunDir.value, 950);

      // Drift clouds slowly
      for (let i = 0; i < cloudCount; i++) {
        const s = cloudSpecs[i];
        s.x += s.speed * dt;
        if (s.x > 950) s.x = -950;
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.sx, s.sy, s.sz);
        dummy.updateMatrix();
        clouds.setMatrixAt(i, dummy.matrix);
      }
      clouds.instanceMatrix.needsUpdate = true;

      // Soaring seagulls
      for (let i = 0; i < gullCount; i++) {
        const g = gullSpecs[i];
        const ang = time * g.speed + g.phase;
        const gx = g.cx + Math.cos(ang) * g.radius;
        const gz = g.cz + Math.sin(ang) * g.radius;
        const gy = g.altitude + Math.sin(time * 1.4 + g.phase) * 2.2;
        dummy.position.set(gx, gy, gz);
        dummy.rotation.set(
          Math.sin(time * 5.2 + g.phase) * 0.25,
          -ang,
          Math.cos(time * 5.2 + g.phase) * 0.35
        );
        dummy.scale.set(1.4, 1.4, 1.4);
        dummy.updateMatrix();
        gulls.setMatrixAt(i, dummy.matrix);
      }
      gulls.instanceMatrix.needsUpdate = true;

      // Keep floating dust motes wrapped around the camera
      dustPoints.position.set(
        Math.floor(cameraPos.x / 60) * 60,
        Math.max(0, cameraPos.y - 4),
        Math.floor(cameraPos.z / 60) * 60
      );
      dustPoints.rotation.y = time * 0.025;
    },
  };
}
