import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { CoastalTrack } from './track';

export interface CoastalProps {
  group: THREE.Group;
  foliageUniforms: {
    uTime: { value: number };
    uSssEnabled: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
  lampBulbMat: THREE.MeshStandardMaterial;
  guardrailMat: THREE.MeshStandardMaterial;
  update(time: number): void;
  applyGraphics(pbr: boolean, leafSss: boolean, shadows: boolean): void;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCoastalProps(
  track: CoastalTrack,
  textures: ProceduralTextureSet
): CoastalProps {
  const group = new THREE.Group();
  const rand = seededRand(4207);
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);

  // Ground height at a signed lateral offset, mirroring the cliff/shore
  // terrain profiles in track.ts. Props placed
  // with this sit ON the terrain instead of floating/buried: the old
  // ad-hoc climb formulas were metres off the actual profile.
  const halfW = track.samples[0].roadHalfWidth;
  const profileHeight = (profile: [number, number][], d: number): number => {
    if (d <= profile[0][0]) return profile[0][1] * Math.max(0, (d - halfW) / 3.5);
    for (let i = 1; i < profile.length; i++) {
      if (d <= profile[i][0]) {
        const [d0, h0] = profile[i - 1];
        const [d1, h1] = profile[i];
        return h0 + ((h1 - h0) * (d - d0)) / (d1 - d0);
      }
    }
    return profile[profile.length - 1][1];
  };
  // Exact profile incl. the ridge-noise / crag terms from track.ts, keyed
  // by the sample's own angle, so props sit on the real mesh surface.
  const groundHeight = (sp: (typeof track.samples)[number], signedOffset: number): number => {
    const ang = sp.t * Math.PI * 2;
    if (signedOffset < 0) {
      const rn = Math.sin(ang * 13) * 7.5 + Math.cos(ang * 29 + 1.1) * 4.5 + Math.sin(ang * 53) * 2.0;
      return profileHeight([
        [halfW + 3.5, -0.15], [halfW + 7.5, 6.5 + rn * 0.25], [halfW + 14.5, 18 + rn * 0.55],
        [halfW + 28, 34 + rn * 0.9], [halfW + 52, 52 + rn * 1.15], [halfW + 92, 68 + rn * 1.3],
        [halfW + 160, 45],
      ], -signedOffset);
    }
    const crag = Math.sin(ang * 23) * 2.2 + Math.cos(ang * 41) * 1.1;
    return profileHeight([
      [halfW + 3.0, -0.2], [halfW + 6.5, -3.5 + crag * 0.4], [halfW + 15, -10.5 + crag * 0.6],
      [halfW + 30, -15.5], [halfW + 55, -24],
    ], signedOffset);
  };

  // 1. Multi-Tier Layered Coastal Pines (gnarled trunks + organic tilted needle tiers)
  // Custom vertex wind sway + Upgrade #5 Backlit Subsurface Scattering Leaf Translucency!
  const foliageUniforms = {
    uTime: { value: 0 },
    uSssEnabled: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.72, 0.22, -0.66).normalize() },
    uSunColor: { value: new THREE.Color('#ffd08a') },
  };

  const needleMat = new THREE.MeshStandardMaterial({
    color: 0x2f5a38,
    roughness: 0.78,
    metalness: 0.02,
  });
  needleMat.customProgramCacheKey = () => 'coastal_pine_sss_v1';
  needleMat.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uTime = foliageUniforms.uTime;
    shader.uniforms.uSssEnabled = foliageUniforms.uSssEnabled;
    shader.uniforms.uSunDir = foliageUniforms.uSunDir;
    shader.uniforms.uSunColor = foliageUniforms.uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSssEnabled;
        varying vec3 vLeafWorldPos;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (uSssEnabled > 0.5) {
          float swayAmp = max(0.0, position.y + 0.5) * 0.14;
          vec4 instWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float phase = instWorld.x * 0.17 + instWorld.z * 0.13;
          transformed.x += sin(uTime * 1.9 + phase) * swayAmp;
          transformed.z += cos(uTime * 1.45 + phase * 1.3) * swayAmp * 0.7;
        }`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vLeafWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSssEnabled;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vLeafWorldPos;
        `
      )
      .replace(
        '#include <dithering_fragment>',
        `if (uSssEnabled > 0.5) {
          vec3 V = normalize(cameraPosition - vLeafWorldPos);
          vec3 L = normalize(uSunDir);
          float backLight = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0);
          float wrap = 0.25 + backLight * 0.95;
          // Warm golden-emerald backlit glow through pine needles
          gl_FragColor.rgb += vec3(0.45, 0.62, 0.16) * uSunColor * wrap * 0.42;
        }
        #include <dithering_fragment>`
      );
  };

  // FBM vertex displacement for rocks/shrubs (deterministic value noise)
  const fbmDisplace = (geo: THREE.BufferGeometry, amp: number, freq: number) => {
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = Math.sin(v.x * freq * 2.1 + v.y * freq * 1.3) * 0.5
        + Math.sin(v.y * freq * 3.7 + v.z * freq * 2.9) * 0.3
        + Math.sin(v.z * freq * 5.3 + v.x * freq * 4.1) * 0.2;
      v.multiplyScalar(1 + n * amp);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e2b,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Gnarled tapered trunk geometry
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 6.2, 6, 3);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    // Subtle organic coastal wind bend
    tPos.setX(i, tPos.getX(i) + Math.sin(y * 0.6) * 0.28);
  }
  trunkGeo.computeVertexNormals();
  trunkGeo.translate(0, 3.0, 0);

  // Irregular star-profile frond tier (displaced cone, drooping rim)
  const tierGeo = new THREE.ConeGeometry(2.3, 2.6, 9, 3);
  const nPos = tierGeo.attributes.position;
  for (let i = 0; i < nPos.count; i++) {
    const x = nPos.getX(i);
    const y = nPos.getY(i);
    const z = nPos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const star = 1 + Math.sin(ang * 5 + y * 1.7) * 0.16 + Math.sin(ang * 9 - y) * 0.07;
    const droop = r > 1.2 ? (r - 1.2) * 0.22 : 0;
    nPos.setXYZ(i, x * star, y - droop, z * star);
  }
  tierGeo.computeVertexNormals();

  // Place ~165 multi-tier coastal pines along cliff ridges & roadside verges
  const treePositions: { pos: THREE.Vector3; scale: number; lean: number; rotY: number }[] = [];
  for (let i = 0; i < track.samples.length; i += 3) {
    const sp = track.samples[i];
    if (sp.isTunnel) continue;
    // Cliffside upper & mid slope trees
    const countHere = rand() > 0.35 ? 2 : 1;
    for (let k = 0; k < countHere; k++) {
      const distOut = -(halfW + 6 + rand() * 30);
      // Trunk base sunk 0.7 m into the cliff slope so pines are grounded.
      const p = sp.pos
        .clone()
        .addScaledVector(sp.right, distOut)
        .addScaledVector(upVec, groundHeight(sp, distOut) - 0.7);
      treePositions.push({
        pos: p,
        scale: 0.75 + rand() * 0.85,
        lean: (rand() - 0.5) * 0.16,
        rotY: rand() * Math.PI * 2,
      });
    }
    // Occasional wind-sculpted ocean-edge pine
    if (rand() > 0.82) {
      // Ocean-edge pine: further out + smaller so tiers never swallow the
      // road/camera, trunk grounded on the shore embankment.
      const off = halfW + 7.5 + rand() * 4;
      const p = sp.pos
        .clone()
        .addScaledVector(sp.right, off)
        .addScaledVector(upVec, groundHeight(sp, off) - 0.6);
      treePositions.push({
        pos: p,
        scale: 0.5 + rand() * 0.3,
        lean: 0.14,
        rotY: rand() * Math.PI * 2,
      });
    }
  }

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const tiersPerTree = 3;
  const tierInst = new THREE.InstancedMesh(tierGeo, needleMat, treePositions.length * tiersPerTree);
  tierInst.castShadow = true;
  tierInst.receiveShadow = true;

  const colTmp = new THREE.Color();
  for (let i = 0; i < treePositions.length; i++) {
    const tp = treePositions[i];
    dummy.position.copy(tp.pos);
    dummy.rotation.set(tp.lean, tp.rotY, tp.lean * 0.6);
    dummy.scale.set(tp.scale, tp.scale, tp.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    // 3 organic tilted needle tiers per pine
    for (let t = 0; t < tiersPerTree; t++) {
      const tierH = (3.6 + t * 1.95) * tp.scale;
      const tierS = (1.15 - t * 0.24) * tp.scale;
      dummy.position.copy(tp.pos);
      dummy.position.y += tierH;
      dummy.position.x += Math.sin(tp.rotY + t) * 0.25 * tp.scale;
      dummy.rotation.set(tp.lean + (t - 1) * 0.08, tp.rotY + t * 1.1, (t % 2 === 0 ? 1 : -1) * 0.09);
      dummy.scale.set(tierS, tierS * 0.85, tierS);
      dummy.updateMatrix();
      const idx = i * tiersPerTree + t;
      tierInst.setMatrixAt(idx, dummy.matrix);
      colTmp.setHSL(0.34 + (rand() - 0.5) * 0.04, 0.36, 0.2 + t * 0.045);
      tierInst.setColorAt(idx, colTmp);
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  tierInst.instanceMatrix.needsUpdate = true;
  if (tierInst.instanceColor) tierInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, tierInst);

  // Cypress (tall teardrop) + palm (frond star) silhouettes near ocean edge
  const cypressGeo = fbmDisplace(new THREE.ConeGeometry(0.85, 5.2, 8, 3), 0.12, 1.8);
  cypressGeo.translate(0, 2.6, 0);
  const palmGeo = new THREE.ConeGeometry(2.0, 0.9, 9, 1);
  {
    const pp = palmGeo.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i); const z = pp.getZ(i);
      const ang = Math.atan2(z, x); const r = Math.hypot(x, z);
      const star = 1 + Math.sin(ang * 6) * 0.22;
      pp.setXYZ(i, x * star, pp.getY(i) - r * r * 0.16, z * star); // frond droop
    }
    palmGeo.computeVertexNormals();
  }
  const accentSpots: { pos: THREE.Vector3; palm: boolean; scale: number; rotY: number }[] = [];
  for (let i = 0; i < track.samples.length; i += 14) {
    const sp = track.samples[i];
    if (sp.isTunnel || rand() < 0.35) continue;
    const off = halfW + 6.5 + rand() * 5;
    accentSpots.push({
      pos: sp.pos.clone().addScaledVector(sp.right, off)
        .addScaledVector(upVec, groundHeight(sp, off) - 0.4),
      palm: rand() > 0.5, scale: 0.8 + rand() * 0.5, rotY: rand() * Math.PI * 2,
    });
  }
  const cypressSpots = accentSpots.filter((a) => !a.palm);
  const palmSpots = accentSpots.filter((a) => a.palm);
  const cypressInst = new THREE.InstancedMesh(cypressGeo, needleMat, Math.max(1, cypressSpots.length));
  const palmTrunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, palmSpots.length));
  const palmInst = new THREE.InstancedMesh(palmGeo, needleMat, Math.max(1, palmSpots.length));
  cypressInst.castShadow = true; palmInst.castShadow = true;
  cypressSpots.forEach((a, i) => {
    dummy.position.copy(a.pos); dummy.rotation.set(0.04, a.rotY, 0.03);
    dummy.scale.setScalar(a.scale); dummy.updateMatrix();
    cypressInst.setMatrixAt(i, dummy.matrix);
    colTmp.setHSL(0.36, 0.38, 0.18); cypressInst.setColorAt(i, colTmp);
  });
  palmSpots.forEach((a, i) => {
    dummy.position.copy(a.pos); dummy.rotation.set(0.1, a.rotY, 0.06);
    dummy.scale.set(a.scale * 0.7, a.scale * 0.85, a.scale * 0.7); dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.y += 5.4 * a.scale; dummy.scale.setScalar(a.scale); dummy.updateMatrix();
    palmInst.setMatrixAt(i, dummy.matrix);
    colTmp.setHSL(0.33, 0.42, 0.26); palmInst.setColorAt(i, colTmp);
  });
  cypressInst.instanceMatrix.needsUpdate = true;
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  palmInst.instanceMatrix.needsUpdate = true;
  group.add(cypressInst, palmTrunkInst, palmInst);

  // 2. Coastal Bushes & Grass Tufts (InstancedMesh)
  const bushCount = 260;
  const bushGeo = fbmDisplace(new THREE.IcosahedronGeometry(1.0, 1), 0.22, 1.4);
  const bushInst = new THREE.InstancedMesh(bushGeo, needleMat, bushCount);
  bushInst.receiveShadow = true;
  for (let i = 0; i < bushCount; i++) {
    const sp = track.samples[Math.floor(rand() * track.samples.length)];
    const cliffSide = rand() > 0.25;
    const off = cliffSide
      ? -(sp.roadHalfWidth + 3.6 + rand() * 6)
      : sp.roadHalfWidth + 3.3 + rand() * 4;
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    const sx = 0.65 + rand() * 1.25;
    const sy = 0.45 + rand() * 0.65;
    dummy.scale.set(sx, sy, sx);
    // Centre near ground level: lower half buried, never floating.
    dummy.position.copy(sp.pos).addScaledVector(sp.right, off)
      .addScaledVector(upVec, groundHeight(sp, off) - sy * 0.35);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    colTmp.setHSL(0.28 + rand() * 0.09, 0.34, 0.24 + rand() * 0.08);
    bushInst.setColorAt(i, colTmp);
  }
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  group.add(bushInst);

  // 3. Roadside Sandstone Boulders / Rocks (InstancedMesh)
  const rockCount = 130;
  const rockGeo = fbmDisplace(new THREE.IcosahedronGeometry(1.2, 1), 0.3, 1.1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xa68367,
    map: textures.cliffAlbedo,
    normalMap: textures.cliffNormal,
    roughness: 0.92,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  for (let i = 0; i < rockCount; i++) {
    const sp = track.samples[Math.floor(rand() * track.samples.length)];
    const cliffSide = rand() > 0.25;
    const off = cliffSide
      ? -(sp.roadHalfWidth + 4.8 + rand() * 6)
      : sp.roadHalfWidth + 4.4 + rand() * 5;
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    const s = 0.65 + rand() * 1.4;
    dummy.scale.set(s * 1.2, s * 0.7, s);
    // Half-buried: centre just above ground, lower half inside terrain.
    dummy.position.copy(sp.pos).addScaledVector(sp.right, off)
      .addScaledVector(upVec, groundHeight(sp, off) - s * 0.05);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  group.add(rockInst);

  // 4. Galvanized Guardrails along the Ocean Edge & Steep Cliff Turns (InstancedMesh)
  const guardrailMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6de,
    map: textures.guardrailAlbedo,
    normalMap: textures.guardrailNormal,
    roughness: 0.48,
    metalness: 0.65,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x6f7782,
    roughness: 0.65,
    metalness: 0.5,
  });

  const railSegLen = (track.length / track.samples.length) * 2.05;
  const railGeo = new THREE.BoxGeometry(0.14, 0.38, railSegLen);
  const postGeo = new THREE.BoxGeometry(0.12, 0.9, 0.12);

  const railTransforms: THREE.Matrix4[] = [];
  const postTransforms: THREE.Matrix4[] = [];
  const lookMat = new THREE.Matrix4();
  const targetPos = new THREE.Vector3();

  for (let i = 0; i < track.samples.length; i += 2) {
    const sp = track.samples[i];
    if (sp.isTunnel) continue;
    // Ocean-side continuous guardrail (+right)
    const sides = [1];
    // Cliff-side guardrail on sharp corners
    if (Math.abs(sp.curvature) > 0.25) sides.push(-1);

    for (const side of sides) {
      const off = side * (sp.roadHalfWidth + 1.15);
      const basePos = sp.pos.clone().addScaledVector(sp.right, off);
      targetPos.copy(basePos).add(sp.tangent);
      lookMat.lookAt(targetPos, basePos, sp.up);

      dummy.position.copy(basePos).addScaledVector(sp.up, 0.62);
      dummy.quaternion.setFromRotationMatrix(lookMat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railTransforms.push(dummy.matrix.clone());

      dummy.position.copy(basePos).addScaledVector(sp.up, 0.42);
      dummy.updateMatrix();
      postTransforms.push(dummy.matrix.clone());
    }
  }

  const railInst = new THREE.InstancedMesh(railGeo, guardrailMat, railTransforms.length);
  railInst.castShadow = true;
  railInst.receiveShadow = true;
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postTransforms.length);
  for (let i = 0; i < railTransforms.length; i++) {
    railInst.setMatrixAt(i, railTransforms[i]);
    postInst.setMatrixAt(i, postTransforms[i]);
  }
  railInst.instanceMatrix.needsUpdate = true;
  postInst.instanceMatrix.needsUpdate = true;
  group.add(railInst, postInst);

  // 5. Reflective Roadside Bollards (InstancedMesh)
  const bollardBodyGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.95, 6);
  const bollardBodyMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 });
  const bollardReflGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.18, 6);
  const bollardReflMat = new THREE.MeshStandardMaterial({
    color: 0xffaa22,
    emissive: 0xff8800,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const bollardPositions: THREE.Vector3[] = [];
  for (let i = 0; i < track.samples.length; i += 8) {
    const sp = track.samples[i];
    if (sp.isTunnel) continue;
    bollardPositions.push(sp.pos.clone().addScaledVector(sp.right, -(sp.roadHalfWidth + 1.45)));
    bollardPositions.push(sp.pos.clone().addScaledVector(sp.right, sp.roadHalfWidth + 1.55));
  }
  const bollardInst = new THREE.InstancedMesh(bollardBodyGeo, bollardBodyMat, bollardPositions.length);
  const bollardReflInst = new THREE.InstancedMesh(bollardReflGeo, bollardReflMat, bollardPositions.length);
  for (let i = 0; i < bollardPositions.length; i++) {
    dummy.position.copy(bollardPositions[i]).add(new THREE.Vector3(0, 0.45, 0));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
    dummy.position.y += 0.26;
    dummy.updateMatrix();
    bollardReflInst.setMatrixAt(i, dummy.matrix);
  }
  bollardInst.instanceMatrix.needsUpdate = true;
  bollardReflInst.instanceMatrix.needsUpdate = true;
  group.add(bollardInst, bollardReflInst);

  // 6. Warm Sodium Streetlamps (InstancedMesh poles + emissive bulbs)
  const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.13, 6.8, 6);
  lampPoleGeo.translate(0, 3.4, 0);
  const lampArmGeo = new THREE.BoxGeometry(2.1, 0.1, 0.1);
  const lampBulbGeo = new THREE.BoxGeometry(0.65, 0.14, 0.26);
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.6, metalness: 0.6 });
  // Warm sodium vapour: deep orange, green channel kept well below red so
  // lamps never read green under ACES + bloom.
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xff9a2e,
    emissive: 0xff7600,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const lampSamples: number[] = [];
  for (let i = 6; i < track.samples.length; i += 20) {
    if (!track.samples[i].isTunnel) lampSamples.push(i);
  }
  const lampPoleInst = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampSamples.length);
  const lampArmInst = new THREE.InstancedMesh(lampArmGeo, lampPoleMat, lampSamples.length);
  const lampBulbInst = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampSamples.length);

  for (let k = 0; k < lampSamples.length; k++) {
    const sp = track.samples[lampSamples[k]];
    const side = -1; // cliff side
    const base = sp.pos.clone().addScaledVector(sp.right, side * (sp.roadHalfWidth + 1.8));
    // Yaw from tangent so the arm (local +X) points along the road's right
    // vector, i.e. out over the carriageway from the cliff-side pole.
    dummy.rotation.set(0, Math.atan2(sp.tangent.x, sp.tangent.z), 0);
    dummy.position.copy(base);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(k, dummy.matrix);

    dummy.position.copy(base).addScaledVector(upVec, 6.7).addScaledVector(sp.right, 0.95);
    dummy.updateMatrix();
    lampArmInst.setMatrixAt(k, dummy.matrix);

    dummy.position.copy(base).addScaledVector(upVec, 6.62).addScaledVector(sp.right, 1.85);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(k, dummy.matrix);
  }
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampArmInst.instanceMatrix.needsUpdate = true;
  lampBulbInst.instanceMatrix.needsUpdate = true;
  group.add(lampPoleInst, lampArmInst, lampBulbInst);

  // 7. Start/Finish & Sector Checkpoint Arches
  const archIndices = [0, Math.floor(track.samples.length / 3), Math.floor((track.samples.length * 2) / 3)];
  const archMat = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.45, metalness: 0.65 });
  archIndices.forEach((idx, aIdx) => {
    const sp = track.samples[idx];
    const archGroup = new THREE.Group();
    archGroup.position.copy(sp.pos);
    const m4 = new THREE.Matrix4().lookAt(sp.pos.clone().add(sp.tangent), sp.pos, sp.up);
    archGroup.quaternion.setFromRotationMatrix(m4);

    const span = sp.roadHalfWidth * 2 + 2.8;
    const pillarGeo = new THREE.BoxGeometry(0.65, 7.2, 0.85);
    const pL = new THREE.Mesh(pillarGeo, archMat);
    pL.position.set(-span / 2, 3.6, 0);
    const pR = new THREE.Mesh(pillarGeo, archMat);
    pR.position.set(span / 2, 3.6, 0);

    const beamGeo = new THREE.BoxGeometry(span + 0.8, 1.15, 0.95);
    const beam = new THREE.Mesh(beamGeo, archMat);
    beam.position.set(0, 7.2, 0);

    // Emissive LED racing strip (red/gold for start-finish, cyan for sectors)
    const stripColor = aIdx === 0 ? 0xff4422 : 0x38d8ff;
    const stripMat = new THREE.MeshStandardMaterial({
      color: stripColor,
      emissive: stripColor,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(span - 0.6, 0.22, 1.02), stripMat);
    strip.position.set(0, 6.85, 0);

    archGroup.add(pL, pR, beam, strip);
    group.add(archGroup);
  });

  return {
    group,
    foliageUniforms,
    lampBulbMat,
    guardrailMat,
    update(time: number) {
      foliageUniforms.uTime.value = time;
    },
    applyGraphics(pbr: boolean, leafSss: boolean, _shadows: boolean) {
      foliageUniforms.uSssEnabled.value = leafSss ? 1.0 : 0.0;
      guardrailMat.normalScale.set(pbr ? 1.0 : 0.0, pbr ? 1.0 : 0.0);
      rockMat.normalScale.set(pbr ? 1.2 : 0.0, pbr ? 1.2 : 0.0);
    },
  };
}
