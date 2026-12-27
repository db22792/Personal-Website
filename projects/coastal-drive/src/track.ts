import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { TrackProjection, TrackSample } from './types';

export interface PomUniforms {
  uPbrEnabled: { value: number };
  uMarkingsEnabled: { value: number };
  uPomEnabled: { value: number };
  uPomScale: { value: number };
  uWetRoad: { value: number };
  uHeightMap: { value: THREE.Texture };
  uFlatColor: { value: THREE.Color };
}

export interface CoastalTrack {
  curve: THREE.CatmullRomCurve3;
  length: number;
  samples: TrackSample[];
  group: THREE.Group;
  asphaltMat: THREE.MeshStandardMaterial;
  gravelMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  curbMat: THREE.MeshStandardMaterial;
  tunnelMat: THREE.MeshStandardMaterial;
  pomUniforms: {
    asphalt: PomUniforms;
    gravel: PomUniforms;
    cliff: PomUniforms;
  };
  sampleAtS(s: number): TrackSample;
  projectPoint(pos: THREE.Vector3, hintS?: number): TrackProjection;
  applyGraphics(pbr: boolean, pom: boolean, wetRoad: boolean, shadows: boolean): void;
}

/**
 * Injects live-toggleable Photoscanned PBR blend + real multi-step tangent-space
 * Parallax Occlusion Mapping (POM) into MeshStandardMaterial via onBeforeCompile
 * so toggling Upgrade #1 or #4 requires ZERO shader recompiles.
 */
function attachPbrPomShader(
  mat: THREE.MeshStandardMaterial,
  cacheKey: string,
  heightMap: THREE.Texture,
  flatColor: THREE.Color,
  pomScale: number,
  markings = false
): PomUniforms {
  const uniforms: PomUniforms = {
    uPbrEnabled: { value: 0 },
    uMarkingsEnabled: { value: markings ? 1 : 0 },
    uPomEnabled: { value: 0 },
    uPomScale: { value: pomScale },
    uWetRoad: { value: 0 },
    uHeightMap: { value: heightMap },
    uFlatColor: { value: flatColor.clone() },
  };

  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uPbrEnabled = uniforms.uPbrEnabled;
    shader.uniforms.uMarkingsEnabled = uniforms.uMarkingsEnabled;
    shader.uniforms.uPomEnabled = uniforms.uPomEnabled;
    shader.uniforms.uPomScale = uniforms.uPomScale;
    shader.uniforms.uWetRoad = uniforms.uWetRoad;
    shader.uniforms.uHeightMap = uniforms.uHeightMap;
    shader.uniforms.uFlatColor = uniforms.uFlatColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPomWorldPos;
        varying vec3 vPomWorldNormal;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vPomWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPomWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrEnabled;
        uniform float uMarkingsEnabled;
        uniform float uPomEnabled;
        uniform float uPomScale;
        uniform float uWetRoad;
        uniform sampler2D uHeightMap;
        uniform vec3 uFlatColor;
        varying vec3 vPomWorldPos;
        varying vec3 vPomWorldNormal;

        // POM raymarch computed once per fragment and reused for albedo /
        // roughness / normal (was 3x = 18 height taps, now 6).
        vec2 gPomUv = vec2(0.0);
        bool gPomDone = false;
        vec2 computePomUv(vec2 uv) {
          if (gPomDone) return gPomUv;
          if (uPomEnabled < 0.5) { gPomUv = uv; gPomDone = true; return uv; }
          vec3 V = normalize(cameraPosition - vPomWorldPos);
          vec3 N = normalize(vPomWorldNormal);
          // Build cotangent frame from screen-space derivatives
          vec3 dp1 = dFdx(vPomWorldPos);
          vec3 dp2 = dFdy(vPomWorldPos);
          vec2 duv1 = dFdx(uv);
          vec2 duv2 = dFdy(uv);
          vec3 dp2perp = cross(dp2, N);
          vec3 dp1perp = cross(N, dp1);
          vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
          vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
          float invmax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-6);
          mat3 TBN = mat3(T * invmax, B * invmax, N);
          vec3 viewTS = normalize(transpose(TBN) * V);
          // 6-step tangent-space raymarch + linear refinement
          const float numLayers = 6.0;
          float layerDepth = 1.0 / numLayers;
          float currentLayerDepth = 0.0;
          vec2 P = (viewTS.xy / max(abs(viewTS.z), 0.25)) * uPomScale;
          vec2 deltaUv = P / numLayers;
          vec2 curUv = uv;
          float curHeight = texture2D(uHeightMap, curUv).r;
          for (int i = 0; i < 6; i++) {
            if (currentLayerDepth >= 1.0 - curHeight) break;
            curUv -= deltaUv;
            curHeight = texture2D(uHeightMap, curUv).r;
            currentLayerDepth += layerDepth;
          }
          vec2 prevUv = curUv + deltaUv;
          float afterDepth = (1.0 - curHeight) - currentLayerDepth;
          float beforeDepth = (1.0 - texture2D(uHeightMap, prevUv).r) - (currentLayerDepth - layerDepth);
          float weight = clamp(afterDepth / (afterDepth - beforeDepth + 1e-5), 0.0, 1.0);
          gPomUv = mix(curUv, prevUv, weight);
          gPomDone = true;
          return gPomUv;
        }
        `
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 pomUv = computePomUv(vMapUv);
          vec4 sampledDiffuseColor = texture2D(map, pomUv);
          // Baseline keeps faint lane markings: bright white / yellow paint
          // pixels in the albedo show through the flat colour even with
          // Photoscanned Assets (#1) off.
          float paintLum = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float paintMask = smoothstep(0.42, 0.72, paintLum) * uMarkingsEnabled;
          float pbrMix = max(uPbrEnabled, paintMask * 0.85);
          vec3 blendedColor = mix(uFlatColor, sampledDiffuseColor.rgb, pbrMix);
          // Subtle wet-road darkening
          blendedColor *= mix(1.0, 0.72, uWetRoad);
          diffuseColor.rgb *= blendedColor;
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec4 texelRoughness = texture2D(roughnessMap, computePomUv(vRoughnessMapUv));
          roughnessFactor *= mix(0.92, texelRoughness.g, uPbrEnabled);
        #endif
        roughnessFactor = mix(roughnessFactor, 0.14, uWetRoad * 0.85);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP_OBJECTSPACE
          normal = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
          #ifdef FLIP_SIDED
            normal = -normal;
          #endif
          #ifdef DOUBLE_SIDED
            normal = normal * faceDirection;
          #endif
          normal = normalize(normalMatrix * normal);
        #elif defined(USE_NORMALMAP_TANGENTSPACE)
          vec3 mapN = texture2D(normalMap, computePomUv(vNormalMapUv)).xyz * 2.0 - 1.0;
          mapN.xy *= normalScale * mix(0.0, 1.0, uPbrEnabled);
          normal = normalize(tbn * mapN);
        #endif`
      );
  };

  return uniforms;
}

export function createCoastalTrack(textures: ProceduralTextureSet): CoastalTrack {
  // Scenic coastal loop wrapping an ocean bay (interior = ocean bay, exterior = sandstone cliffs)
  // Clockwise loop when viewed from above: +right points INWARD toward the ocean bay, -right points OUTWARD toward the cliffs.
  const controlPoints = [
    new THREE.Vector3(0, 12, 235),      // Start/Finish straightaway overlooking bay
    new THREE.Vector3(145, 14, 218),    // Fast sweeping coastal bend
    new THREE.Vector3(255, 22, 130),    // Climbing cliffside hairpin entry
    new THREE.Vector3(285, 28, -5),     // High cliff overlook
    new THREE.Vector3(220, 24, -135),   // Fast banked S-curve entry
    new THREE.Vector3(115, 16, -210),   // Descent into stone cliff tunnel!
    new THREE.Vector3(-25, 15, -238),   // Stone cliff tunnel / overhang
    new THREE.Vector3(-165, 19, -195),  // Tunnel exit sweeping ocean vista
    new THREE.Vector3(-265, 25, -85),   // Dramatic sunset bluff corner
    new THREE.Vector3(-260, 18, 65),    // Flowing downhill chicane
    new THREE.Vector3(-185, 13, 185),   // Final fast banked apex
    new THREE.Vector3(-90, 12, 228),    // Exit onto main straight
  ];

  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.5);
  const length = curve.getLength();
  const sampleCount = 600;
  const roadHalfWidth = 7.2;

  const samples: TrackSample[] = [];
  const worldUp = new THREE.Vector3(0, 1, 0);

  // First pass: positions & tangents
  const rawPos: THREE.Vector3[] = [];
  const rawTan: THREE.Vector3[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    rawPos.push(curve.getPointAt(t));
    rawTan.push(curve.getTangentAt(t).normalize());
  }

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const s = t * length;
    const prevTan = rawTan[(i - 2 + sampleCount) % sampleCount];
    const nextTan = rawTan[(i + 2) % sampleCount];
    const tan = rawTan[i];

    // Flat right vector (cross(tangent, up))
    const flatRight = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    // Signed curvature from change in tangent projected onto flatRight
    const dTan = new THREE.Vector3().subVectors(nextTan, prevTan);
    const curvature = dTan.dot(flatRight) * 10.5;
    const bankAngle = THREE.MathUtils.clamp(-curvature * 0.14, -0.14, 0.14);

    // Banked right & up vectors
    const bankedRight = flatRight
      .clone()
      .applyAxisAngle(tan, bankAngle)
      .normalize();
    const bankedUp = new THREE.Vector3()
      .crossVectors(bankedRight, tan)
      .normalize();

    // Stone cliff tunnel region (t in [0.46, 0.55])
    const isTunnel = t >= 0.465 && t <= 0.545;

    samples.push({
      s,
      t,
      pos: rawPos[i],
      tangent: tan,
      right: bankedRight,
      up: bankedUp,
      curvature,
      bankAngle,
      roadHalfWidth,
      isTunnel,
    });
  }

  const group = new THREE.Group();

  // Materials with live PBR + POM uniforms
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltAlbedo,
    normalMap: textures.asphaltNormal,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.85,
    metalness: 0.08,
    normalScale: new THREE.Vector2(0.55, 0.55),
    side: THREE.DoubleSide,
  });
  const asphaltPom = attachPbrPomShader(
    asphaltMat,
    'coastal_asphalt_pom_v2',
    textures.asphaltHeight,
    new THREE.Color('#545963'),
    0.022,
    true // lane markings visible in baseline too
  );

  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.gravelAlbedo,
    normalMap: textures.gravelNormal,
    roughnessMap: textures.gravelRoughness,
    roughness: 0.92,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.7, 0.7),
    side: THREE.DoubleSide,
  });
  const gravelPom = attachPbrPomShader(
    gravelMat,
    'coastal_gravel_pom_v1',
    textures.gravelHeight,
    new THREE.Color('#9a886e'),
    0.032
  );

  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cliffAlbedo,
    normalMap: textures.cliffNormal,
    roughnessMap: textures.cliffRoughness,
    roughness: 0.9,
    metalness: 0.04,
    normalScale: new THREE.Vector2(0.6, 0.6),
    side: THREE.DoubleSide,
  });
  const cliffPom = attachPbrPomShader(
    cliffMat,
    'coastal_cliff_pom_v1',
    textures.cliffHeight,
    new THREE.Color('#b68660'),
    0.03
  );

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curbAlbedo,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const tunnelMat = new THREE.MeshStandardMaterial({
    color: 0x7c6554,
    map: textures.cliffAlbedo,
    normalMap: textures.cliffNormal,
    roughness: 0.92,
    metalness: 0.05,
    normalScale: new THREE.Vector2(0.6, 0.6),
    side: THREE.DoubleSide,
  });

  // Helper to build ribbon mesh along the spline (upward +Y normals)
  const buildRibbon = (
    offsets: number[],
    heights: number[],
    uCoords: number[],
    vScale: number,
    mat: THREE.Material,
    receiveShadow = true,
    castShadow = false
  ): THREE.Mesh => {
    const cols = offsets.length;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const tmp = new THREE.Vector3();

    for (let i = 0; i <= sampleCount; i++) {
      const sp = samples[i % sampleCount];
      const v = (i / sampleCount) * (length / vScale);
      for (let c = 0; c < cols; c++) {
        tmp.copy(sp.pos)
          .addScaledVector(sp.right, offsets[c])
          .addScaledVector(sp.up, heights[c]);
        positions.push(tmp.x, tmp.y, tmp.z);
        uvs.push(uCoords[c], v);
      }
    }

    for (let i = 0; i < sampleCount; i++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c;
        const b = a + 1;
        const d = (i + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = receiveShadow;
    mesh.castShadow = castShadow;
    return mesh;
  };

  // 1. Main Asphalt Road Ribbon
  const roadMesh = buildRibbon(
    [-roadHalfWidth, roadHalfWidth],
    [0, 0],
    [0, 1],
    14,
    asphaltMat,
    true,
    false
  );
  group.add(roadMesh);

  // 2. Gravel Shoulders (outer cliff side & inner ocean side)
  const outerShoulder = buildRibbon(
    [-(roadHalfWidth + 3.8), -roadHalfWidth],
    [-0.12, -0.02],
    [0, 1],
    10,
    gravelMat,
    true,
    false
  );
  const innerShoulder = buildRibbon(
    [roadHalfWidth, roadHalfWidth + 3.2],
    [-0.02, -0.15],
    [0, 1],
    10,
    gravelMat,
    true,
    false
  );
  group.add(outerShoulder, innerShoulder);

  // 3. Red-and-White Apex Rumble Curbs on curved sections
  const buildCurbs = () => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    const p3 = new THREE.Vector3();
    let vertBase = 0;

    for (let i = 0; i < sampleCount; i++) {
      const sp = samples[i];
      const spNext = samples[(i + 1) % sampleCount];
      if (Math.abs(sp.curvature) < 0.22) continue;

      // Place curb on the inside apex of the corner
      const side = sp.curvature > 0 ? 1 : -1;
      const innerEdge = side * (roadHalfWidth - 0.15);
      const outerEdge = side * (roadHalfWidth + 0.95);

      p0.copy(sp.pos).addScaledVector(sp.right, innerEdge).addScaledVector(sp.up, 0.03);
      p1.copy(sp.pos).addScaledVector(sp.right, outerEdge).addScaledVector(sp.up, 0.11);
      p2.copy(spNext.pos).addScaledVector(spNext.right, innerEdge).addScaledVector(spNext.up, 0.03);
      p3.copy(spNext.pos).addScaledVector(spNext.right, outerEdge).addScaledVector(spNext.up, 0.11);

      positions.push(
        p0.x, p0.y, p0.z,
        p1.x, p1.y, p1.z,
        p2.x, p2.y, p2.z,
        p3.x, p3.y, p3.z
      );
      const v0 = sp.s * 0.45;
      const v1 = spNext.s * 0.45;
      uvs.push(0, v0, 1, v0, 0, v1, 1, v1);

      if (side > 0) {
        indices.push(vertBase, vertBase + 2, vertBase + 1, vertBase + 1, vertBase + 2, vertBase + 3);
      } else {
        indices.push(vertBase, vertBase + 1, vertBase + 2, vertBase + 1, vertBase + 3, vertBase + 2);
      }
      vertBase += 4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, curbMat);
    mesh.receiveShadow = true;
    return mesh;
  };
  group.add(buildCurbs());

  // 4. Stratified Sandstone Mountain Cliffs (outer side, -right) & Coastal Rocky Drop-off (inner side, +right)
  const buildTerrain = () => {
    // Cliff profile moving outward from road (-right)
    const cliffCols = 7;
    const cliffPos: number[] = [];
    const cliffUvs: number[] = [];
    const cliffIdx: number[] = [];
    const tmp = new THREE.Vector3();

    for (let i = 0; i <= sampleCount; i++) {
      const sp = samples[i % sampleCount];
      const ang = (i / sampleCount) * Math.PI * 2;
      const ridgeNoise =
        Math.sin(ang * 13) * 7.5 +
        Math.cos(ang * 29 + 1.1) * 4.5 +
        Math.sin(ang * 53) * 2.0;

      const profDist = [
        -(roadHalfWidth + 3.5),
        -(roadHalfWidth + 7.5),
        -(roadHalfWidth + 14.5),
        -(roadHalfWidth + 28.0),
        -(roadHalfWidth + 52.0),
        -(roadHalfWidth + 92.0),
        -(roadHalfWidth + 160.0),
      ];
      const profH = [
        -0.15,
        6.5 + ridgeNoise * 0.25,
        18.0 + ridgeNoise * 0.55,
        34.0 + ridgeNoise * 0.9,
        52.0 + ridgeNoise * 1.15,
        68.0 + ridgeNoise * 1.3,
        45.0,
      ];

      const v = (i / sampleCount) * (length / 24);
      for (let c = 0; c < cliffCols; c++) {
        tmp.copy(sp.pos)
          .addScaledVector(sp.right, profDist[c])
          .addScaledVector(worldUp, profH[c]);
        cliffPos.push(tmp.x, tmp.y, tmp.z);
        cliffUvs.push(c * 0.35, v);
      }
    }
    for (let i = 0; i < sampleCount; i++) {
      for (let c = 0; c < cliffCols - 1; c++) {
        const a = i * cliffCols + c;
        const b = a + 1;
        const d = (i + 1) * cliffCols + c;
        const e = d + 1;
        cliffIdx.push(a, b, d, b, e, d);
      }
    }
    const cliffGeo = new THREE.BufferGeometry();
    cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffPos, 3));
    cliffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cliffUvs, 2));
    cliffGeo.setIndex(cliffIdx);
    cliffGeo.computeVertexNormals();
    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.receiveShadow = true;
    cliffMesh.castShadow = true;
    group.add(cliffMesh);

    // Coastal rocky embankment dropping from inner shoulder into the ocean bay
    const shoreCols = 5;
    const shorePos: number[] = [];
    const shoreUvs: number[] = [];
    const shoreIdx: number[] = [];
    for (let i = 0; i <= sampleCount; i++) {
      const sp = samples[i % sampleCount];
      const ang = (i / sampleCount) * Math.PI * 2;
      const crag = Math.sin(ang * 23) * 2.2 + Math.cos(ang * 41) * 1.1;
      const dists = [
        roadHalfWidth + 3.0,
        roadHalfWidth + 6.5,
        roadHalfWidth + 15.0,
        roadHalfWidth + 30.0,
        roadHalfWidth + 55.0,
      ];
      const heights = [-0.2, -3.5 + crag * 0.4, -10.5 + crag * 0.6, -15.5, -24.0];
      const v = (i / sampleCount) * (length / 22);
      for (let c = 0; c < shoreCols; c++) {
        tmp.copy(sp.pos)
          .addScaledVector(sp.right, dists[c])
          .addScaledVector(worldUp, heights[c]);
        shorePos.push(tmp.x, tmp.y, tmp.z);
        shoreUvs.push(c * 0.35, v);
      }
    }
    for (let i = 0; i < sampleCount; i++) {
      for (let c = 0; c < shoreCols - 1; c++) {
        const a = i * shoreCols + c;
        const b = a + 1;
        const d = (i + 1) * shoreCols + c;
        const e = d + 1;
        shoreIdx.push(a, d, b, b, d, e);
      }
    }
    const shoreGeo = new THREE.BufferGeometry();
    shoreGeo.setAttribute('position', new THREE.Float32BufferAttribute(shorePos, 3));
    shoreGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoreUvs, 2));
    shoreGeo.setIndex(shoreIdx);
    shoreGeo.computeVertexNormals();
    const shoreMesh = new THREE.Mesh(shoreGeo, cliffMat);
    shoreMesh.receiveShadow = true;
    group.add(shoreMesh);
  };
  buildTerrain();

  // 5. Stone Cliff Tunnel / Overhang Arch along isTunnel samples
  const buildTunnel = () => {
    const tunnelSamples = samples.filter((s) => s.isTunnel);
    if (tunnelSamples.length < 4) return;
    const archSegs = 12;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const tmp = new THREE.Vector3();

    for (let i = 0; i < tunnelSamples.length; i++) {
      const sp = tunnelSamples[i];
      const v = (i / tunnelSamples.length) * 6;
      for (let j = 0; j <= archSegs; j++) {
        const frac = j / archSegs;
        // Semicircular rock arch spanning from outer cliff (-10.5m) over road to ocean-side pillars (+9.2m)
        const angle = Math.PI * (1 - frac); // pi -> 0
        const rx = Math.cos(angle) * 9.8 - 0.5;
        const ry = Math.sin(angle) * 8.2 + 0.6;
        // Organic craggy rock thickness modulation
        const crag = Math.sin(i * 0.7 + j * 1.4) * 0.45;
        tmp.copy(sp.pos)
          .addScaledVector(sp.right, rx + crag * 0.3)
          .addScaledVector(sp.up, ry + crag * 0.3);
        positions.push(tmp.x, tmp.y, tmp.z);
        uvs.push(frac * 3, v);
      }
    }

    const cols = archSegs + 1;
    for (let i = 0; i < tunnelSamples.length - 1; i++) {
      for (let j = 0; j < archSegs; j++) {
        const a = i * cols + j;
        const b = a + 1;
        const d = (i + 1) * cols + j;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const tunnelMesh = new THREE.Mesh(geo, tunnelMat);
    tunnelMesh.castShadow = true;
    tunnelMesh.receiveShadow = true;
    group.add(tunnelMesh);

    // Warm sodium ceiling lights inside the tunnel
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc670 });
    const lightGeo = new THREE.BoxGeometry(1.4, 0.2, 0.45);
    for (let i = 4; i < tunnelSamples.length - 4; i += 6) {
      const sp = tunnelSamples[i];
      const m = new THREE.Mesh(lightGeo, lightMat);
      m.position.copy(sp.pos).addScaledVector(sp.up, 7.9);
      m.lookAt(m.position.clone().add(sp.tangent));
      group.add(m);
    }
  };
  buildTunnel();

  // Helper: interpolate TrackSample at arbitrary distance s
  const interpPos = new THREE.Vector3();
  const interpTan = new THREE.Vector3();
  const interpRight = new THREE.Vector3();
  const interpUp = new THREE.Vector3();

  function sampleAtS(s: number): TrackSample {
    const wrapped = ((s % length) + length) % length;
    const fIdx = (wrapped / length) * sampleCount;
    const i0 = Math.floor(fIdx) % sampleCount;
    const i1 = (i0 + 1) % sampleCount;
    const alpha = fIdx - Math.floor(fIdx);
    const a = samples[i0];
    const b = samples[i1];

    interpPos.lerpVectors(a.pos, b.pos, alpha);
    interpTan.lerpVectors(a.tangent, b.tangent, alpha).normalize();
    interpRight.lerpVectors(a.right, b.right, alpha).normalize();
    interpUp.lerpVectors(a.up, b.up, alpha).normalize();

    return {
      s: wrapped,
      t: wrapped / length,
      pos: interpPos.clone(),
      tangent: interpTan.clone(),
      right: interpRight.clone(),
      up: interpUp.clone(),
      curvature: THREE.MathUtils.lerp(a.curvature, b.curvature, alpha),
      bankAngle: THREE.MathUtils.lerp(a.bankAngle, b.bankAngle, alpha),
      roadHalfWidth,
      isTunnel: a.isTunnel || b.isTunnel,
    };
  }

  const diffTmp = new THREE.Vector3();
  function projectPoint(pos: THREE.Vector3, hintS?: number): TrackProjection {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintS !== undefined) {
      const wrapped = ((hintS % length) + length) % length;
      const centerIdx = Math.floor((wrapped / length) * sampleCount);
      // Local search window (+/- 24 samples = ~70m)
      for (let off = -24; off <= 24; off++) {
        const idx = (centerIdx + off + sampleCount) % sampleCount;
        const dSq = pos.distanceToSquared(samples[idx].pos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    // Fallback global scan if far from hint
    if (bestDistSq > 900) {
      for (let i = 0; i < sampleCount; i++) {
        const dSq = pos.distanceToSquared(samples[i].pos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const sp = samples[bestIdx];
    diffTmp.subVectors(pos, sp.pos);
    const along = diffTmp.dot(sp.tangent);
    const refinedS = ((sp.s + along) % length + length) % length;
    const refined = sampleAtS(refinedS);
    diffTmp.subVectors(pos, refined.pos);
    const lateral = diffTmp.dot(refined.right);

    return {
      s: refinedS,
      t: refinedS / length,
      lateral,
      sample: refined,
      distSq: diffTmp.lengthSq(),
    };
  }

  return {
    curve,
    length,
    samples,
    group,
    asphaltMat,
    gravelMat,
    cliffMat,
    curbMat,
    tunnelMat,
    pomUniforms: {
      asphalt: asphaltPom,
      gravel: gravelPom,
      cliff: cliffPom,
    },
    sampleAtS,
    projectPoint,
    applyGraphics(pbr: boolean, pom: boolean, wetRoad: boolean, _shadows: boolean) {
      const pbrVal = pbr ? 1.0 : 0.0;
      const pomVal = pom ? 1.0 : 0.0;
      const wetVal = wetRoad ? 1.0 : 0.0;
      asphaltPom.uPbrEnabled.value = pbrVal;
      asphaltPom.uPomEnabled.value = pomVal;
      asphaltPom.uWetRoad.value = wetVal;
      gravelPom.uPbrEnabled.value = pbrVal;
      gravelPom.uPomEnabled.value = pomVal;
      gravelPom.uWetRoad.value = wetVal * 0.4;
      cliffPom.uPbrEnabled.value = pbrVal;
      cliffPom.uPomEnabled.value = pomVal;
      cliffPom.uWetRoad.value = 0;
    },
  };
}
