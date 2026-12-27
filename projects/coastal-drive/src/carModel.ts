import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface SportsCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];       // FL, FR, RL, RR
  frontSteerPivots: THREE.Group[]; // FL, FR
  steeringWheel: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
  drlMat: THREE.MeshStandardMaterial;
  nitroCones: THREE.Mesh[];
  nitroLight: THREE.PointLight;
  headlightLeft: THREE.PointLight;
  paintMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  paintUniforms: {
    uClearcoatFlake: { value: number };
    uTime: { value: number };
  };
  cubeCamera: THREE.CubeCamera;
  cubeRenderTarget: THREE.WebGLCubeRenderTarget;
  updateVisuals(params: {
    dt: number;
    time: number;
    steerAngle: number;
    wheelSpin: number;
    pitch: number;
    roll: number;
    isBraking: boolean;
    isNitro: boolean;
    headlightBoost: number;
  }): void;
  applyGraphics(clearcoat: boolean, dynamicReflections: boolean, cascadedShadows?: boolean): void;
  setCockpitView(enabled: boolean): void;
}


// Optional Draco .glb swap structure: NOT loaded by default (100% procedural,
// offline). If a model URL is ever provided, meshes named paint*/glass*/
// chrome* get the #2 clearcoat / #3 reflection materials mapped onto them.
//   const loader = new GLTFLoader();
//   loader.setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'));
//   loader.load(url, (gltf) => gltf.scene.traverse((o) => { ...map by name... }));
export const GLB_MATERIAL_SLOTS = { paint: 'paint', glass: 'glass', chrome: 'chrome' } as const;

/** Box with chamfered/tapered profile (no more raw BoxGeometry trim). */
function chamferedBox(w: number, h: number, d: number, taperTop = 0.72, taperFront = 0.8): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i); const z = pos.getZ(i);
    if (y > 0) pos.setX(i, pos.getX(i) * taperTop);
    if (z > 0) pos.setY(i, y * taperFront);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Airfoil-profile GT wing blade extruded across the car width. */
function airfoilWingGeo(span: number, chord: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-chord / 2, 0);
  shape.quadraticCurveTo(-chord * 0.1, chord * 0.16, chord * 0.32, chord * 0.07);
  shape.quadraticCurveTo(chord / 2, chord * 0.02, chord / 2, -chord * 0.03);
  shape.quadraticCurveTo(0, -chord * 0.09, -chord / 2, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015,
    bevelSegments: 2, curveSegments: 10,
  });
  geo.translate(0, 0, -span / 2);
  geo.rotateY(Math.PI / 2); // span -> X, chord -> Z
  return geo;
}

function createSculptedBodyGeometry(): THREE.BufferGeometry {
  // Smooth aerodynamic side-profile silhouette (X = length along car, Y = height)
  // Car faces +Z in local space; we extrude along X (width) after drawing in Z-Y plane.
  const shape = new THREE.Shape();
  shape.moveTo(-2.22, 0.34);          // Rear diffuser bottom
  shape.lineTo(2.26, 0.28);           // Front splitter tip
  shape.quadraticCurveTo(2.38, 0.42, 2.24, 0.56); // Nose cone
  shape.quadraticCurveTo(1.68, 0.72, 1.05, 0.78); // Sloped sculpted hood
  shape.quadraticCurveTo(0.45, 1.18, 0.08, 1.24); // Curved A-pillar & windshield
  shape.quadraticCurveTo(-0.55, 1.27, -1.08, 1.16); // Roofline & B/C pillar
  shape.quadraticCurveTo(-1.72, 0.96, -2.14, 0.86); // Fastback rear deck
  shape.quadraticCurveTo(-2.30, 0.72, -2.26, 0.48); // Rear fascia
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 4,
    curveSegments: 14,
  });

  // Center extrusion width on X=0 and rotate so +X shape length becomes +Z forward
  geo.translate(0, 0, -0.86);
  geo.rotateY(-Math.PI / 2);

  // Sculpt subtle aerodynamic coke-bottle waist & nose taper in-place
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Taper cabin roof inward
    if (y > 0.82) {
      const t = Math.min(1, (y - 0.82) / 0.48);
      x *= 1.0 - t * 0.24;
    }
    // Taper nose & tail slightly
    if (z > 1.35) {
      const t = Math.min(1, (z - 1.35) / 1.0);
      x *= 1.0 - t * 0.14;
    } else if (z < -1.55) {
      const t = Math.min(1, (-1.55 - z) / 0.8);
      x *= 1.0 - t * 0.08;
    }
    pos.setX(i, x);
  }
  geo.computeVertexNormals();
  return geo;
}

function createWheelMesh(isFront: boolean): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Contoured tire via LatheGeometry
  const tirePts = [
    new THREE.Vector2(0.21, -0.14),
    new THREE.Vector2(0.32, -0.14),
    new THREE.Vector2(0.355, -0.10),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.355, 0.10),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0.21, 0.14),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.85,
    metalness: 0.05,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Alloy rim barrel + 5 twin-spokes
  const rimMat = new THREE.MeshStandardMaterial({
    // Lighter, less mirror-metal so rims read clearly from the chase cam
    // even without cube reflections (baseline / low AUTO tier).
    color: 0xe9edf2,
    roughness: 0.32,
    metalness: 0.62,
    emissive: 0x2a2e34,
    emissiveIntensity: 0.35,
  });
  const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 16), rimMat);
  rimBarrel.rotation.z = Math.PI / 2;
  wheelGroup.add(rimBarrel);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.26, 12), rimMat);
  hub.rotation.z = Math.PI / 2;
  wheelGroup.add(hub);

  // Concave multi-spoke: spokes dish inward toward the hub
  const spokeGeo = chamferedBox(0.035, 0.22, 0.045, 0.55, 0.9);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    for (const side of [-1, 1]) {
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(side * 0.075, Math.sin(a) * 0.115, Math.cos(a) * 0.115);
      sp.rotation.x = a + 0.14;
      sp.rotation.z = side * 0.18; // concave dish
      wheelGroup.add(sp);
    }
    // Lug-nut cluster around hub
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), rimMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(0, Math.sin(a) * 0.04, Math.cos(a) * 0.04);
    wheelGroup.add(lug);
  }

  // Visible painted brake caliper & ventilated rotor disc
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd4, roughness: 0.32, metalness: 0.85, emissive: 0x1c1f24, emissiveIntensity: 0.4 });
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), rotorMat);
  rotor.rotation.z = Math.PI / 2;
  wheelGroup.add(rotor);
  // Cross-drilled rotor holes (dark dots ring, cheap geometry)
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x22262c });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6), holeMat);
    hole.rotation.z = Math.PI / 2;
    hole.position.set(0, Math.sin(a) * 0.135, Math.cos(a) * 0.135);
    wheelGroup.add(hole);
  }

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xe6a817, // Gold performance caliper
    roughness: 0.3,
    metalness: 0.5,
  });
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.08), caliperMat);
  caliper.position.set(0, 0.04, isFront ? -0.14 : 0.14);
  wheelGroup.add(caliper);

  return wheelGroup;
}

export function createSportsCar(textures: ProceduralTextureSet): SportsCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Real-time CubeCamera for Upgrade #3 Dynamic Reflections
  const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const cubeCamera = new THREE.CubeCamera(1.2, 600, cubeRenderTarget);
  cubeCamera.position.set(0, 1.1, 0);
  root.add(cubeCamera);

  // Upgrade #2: Clearcoat Flake Shader (dual-tone Fresnel pearlescent crimson -> warm orange + micro-flake sparkle)
  const paintUniforms = {
    uClearcoatFlake: { value: 0 },
    uTime: { value: 0 },
  };

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8141e,
    roughness: 0.42,
    metalness: 0.15,
    clearcoat: 0.001,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.0,
  });
  paintMat.envMap = cubeRenderTarget.texture;
  paintMat.normalMap = textures.flakeNormal;
  paintMat.normalScale.set(0.02, 0.02);
  paintMat.customProgramCacheKey = () => 'coastal_clearcoat_flake_v1';
  paintMat.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uClearcoatFlake = paintUniforms.uClearcoatFlake;
    shader.uniforms.uTime = paintUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPaintWorldPos;
        varying vec3 vPaintWorldNormal;
        varying vec3 vPaintLocalPos;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vPaintWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPaintWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vPaintLocalPos = position;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uClearcoatFlake;
        uniform float uTime;
        varying vec3 vPaintWorldPos;
        varying vec3 vPaintWorldNormal;
        varying vec3 vPaintLocalPos;

        float flakeHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        `
      )
      .replace(
        '#include <dithering_fragment>',
        `if (uClearcoatFlake > 0.5) {
          vec3 V = normalize(cameraPosition - vPaintWorldPos);
          vec3 N = normalize(vPaintWorldNormal);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.6);
          // Dual-tone pearlescent shift: deep crimson core -> warm sunset orange-gold rim
          vec3 pearlTint = vec3(1.0, 0.36, 0.08) * fresnel * 0.26;
          // Sunlit procedural metallic micro-flake sparkle
          vec3 cell = floor(vPaintLocalPos * 220.0);
          float f1 = flakeHash(cell);
          float sparkle = step(0.985, f1) * pow(max(0.0, dot(reflect(-V, N), normalize(vec3(-0.7, 0.4, -0.6)))), 3.0);
          gl_FragColor.rgb += pearlTint + vec3(1.0, 0.85, 0.65) * sparkle * 0.16;
        }
        #include <dithering_fragment>`
      );
  };

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d24,
    roughness: 0.42,
    metalness: 0.35,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b4,
    roughness: 0.25,
    metalness: 0.9,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1522,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 0.2,
  });
  glassMat.envMap = cubeRenderTarget.texture;

  // 1. Main Sculpted Bodywork
  const bodyMesh = new THREE.Mesh(createSculptedBodyGeometry(), paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyGroup.add(bodyMesh);
  // Solid exterior shells that would block a driver-eye camera; hidden only
  // in cockpit view (a separate hood panel + dash/wheel take their place).
  const cockpitOccluders: THREE.Object3D[] = [bodyMesh];

  // 2. Sculpted Tapered Supercar Greenhouse (extruded side profile, not a box):
  // swept windshield, curved roofline, fastback rear glass, inward-tapered sides.
  const glassShape = new THREE.Shape();
  glassShape.moveTo(0.98, 0.80);                       // windshield base
  glassShape.quadraticCurveTo(0.62, 1.16, 0.18, 1.26); // swept A-pillar curve
  glassShape.quadraticCurveTo(-0.42, 1.31, -0.92, 1.20); // curved roofline
  glassShape.quadraticCurveTo(-1.38, 1.04, -1.72, 0.88); // fastback rear glass
  glassShape.lineTo(-1.72, 0.80);
  glassShape.lineTo(0.98, 0.80);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 1.28,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 4,
    curveSegments: 16,
  });
  glassGeo.translate(0, 0, -0.64);
  glassGeo.rotateY(-Math.PI / 2);
  const gPos = glassGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const y = gPos.getY(i);
    if (y > 0.95) {
      const t = Math.min(1, (y - 0.95) / 0.36);
      gPos.setX(i, gPos.getX(i) * (1.0 - t * 0.30)); // taper roof inward
    }
  }
  glassGeo.computeVertexNormals();
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.castShadow = true;
  bodyGroup.add(glassMesh);
  cockpitOccluders.push(glassMesh);

  // Painted A/C pillars + roof rails framing the glasshouse
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(chamferedBox(0.075, 0.66, 0.1, 0.6, 0.75), paintMat);
    aPillar.position.set(side * 0.66, 1.04, 0.52);
    aPillar.rotation.x = 0.72;
    const cPillar = new THREE.Mesh(chamferedBox(0.085, 0.62, 0.16, 0.55, 0.8), paintMat);
    cPillar.position.set(side * 0.68, 1.02, -1.28);
    cPillar.rotation.x = -0.62;
    const roofRail = new THREE.Mesh(chamferedBox(0.075, 0.065, 1.4, 0.7, 0.7), paintMat);
    roofRail.position.set(side * 0.58, 1.28, -0.38);
    bodyGroup.add(aPillar, cPillar, roofRail);
    cockpitOccluders.push(aPillar, cPillar, roofRail);
  }

  // Flared wheel arches (flattened torus arcs hugging each wheel)
  for (const [ax, az] of [[-1.02, 1.42], [1.02, 1.42], [-1.08, -1.36], [1.08, -1.36]] as const) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.075, 8, 18, Math.PI),
      carbonMat
    );
    arch.position.set(ax, 0.38, az);
    arch.rotation.y = Math.PI / 2;
    arch.scale.set(1, 1, 0.55);
    arch.castShadow = true;
    bodyGroup.add(arch);
  }

  // 3. Recessed Front Air Intakes, Splitter, Side Skirts & Rear Diffuser
  const frontSplitter = new THREE.Mesh(chamferedBox(1.96, 0.07, 0.46, 0.92, 0.45), carbonMat);
  frontSplitter.position.set(0, 0.27, 2.15);
  bodyGroup.add(frontSplitter);
  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(chamferedBox(0.34, 0.025, 0.16, 0.5, 0.6), carbonMat);
    canard.position.set(side * 0.94, 0.44, 2.18);
    canard.rotation.set(0.18, side * -0.35, side * 0.12);
    bodyGroup.add(canard);
  }

  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.22, 0.08), carbonMat);
  frontGrille.position.set(0, 0.41, 2.27);
  bodyGroup.add(frontGrille);

  const skirtGeo = new THREE.BoxGeometry(0.14, 0.1, 2.55);
  const skirtL = new THREE.Mesh(skirtGeo, carbonMat);
  skirtL.position.set(-0.96, 0.29, 0.0);
  const skirtR = new THREE.Mesh(skirtGeo, carbonMat);
  skirtR.position.set(0.96, 0.29, 0.0);
  bodyGroup.add(skirtL, skirtR);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.2, 0.34), carbonMat);
  diffuser.position.set(0, 0.33, -2.16);
  bodyGroup.add(diffuser);
  for (let f = -2; f <= 2; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.32), carbonMat);
    fin.position.set(f * 0.28, 0.32, -2.2);
    bodyGroup.add(fin);
  }

  // 4. Sculpted Rear GT Wing with Twin Swan-Neck Uprights & Endplates
  const wingBlade = new THREE.Mesh(airfoilWingGeo(1.88, 0.36), carbonMat);
  wingBlade.position.set(0, 1.24, -2.06);
  wingBlade.rotation.x = 0.11;
  wingBlade.castShadow = true;
  const uprightGeo = chamferedBox(0.055, 0.46, 0.22, 0.55, 0.6); // swan-neck taper
  const upL = new THREE.Mesh(uprightGeo, carbonMat);
  upL.position.set(-0.56, 1.02, -2.0); upL.rotation.x = -0.28;
  const upR = new THREE.Mesh(uprightGeo, carbonMat);
  upR.position.set(0.56, 1.02, -2.0); upR.rotation.x = -0.28;
  const endplateGeo = chamferedBox(0.04, 0.24, 0.46, 0.65, 0.7);
  const epL = new THREE.Mesh(endplateGeo, carbonMat);
  epL.position.set(-0.95, 1.24, -2.06);
  const epR = new THREE.Mesh(endplateGeo, carbonMat);
  epR.position.set(0.95, 1.24, -2.06);
  bodyGroup.add(wingBlade, upL, upR, epL, epR);

  // 5. Aerodynamic Side Mirrors
  const mirrorGeo = chamferedBox(0.26, 0.12, 0.19, 0.62, 0.72);
  const mirrorL = new THREE.Mesh(mirrorGeo, carbonMat);
  mirrorL.position.set(-1.04, 0.94, 0.56);
  const mirrorR = new THREE.Mesh(mirrorGeo, carbonMat);
  mirrorR.position.set(1.04, 0.94, 0.56);
  bodyGroup.add(mirrorL, mirrorR);
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(chamferedBox(0.16, 0.035, 0.05, 0.6, 0.8), carbonMat);
    stalk.position.set(side * 0.9, 0.9, 0.56);
    stalk.rotation.z = side * 0.25;
    bodyGroup.add(stalk);
    cockpitOccluders.push(stalk);
  }
  cockpitOccluders.push(mirrorL, mirrorR);

  // 6. Twin Titanium Exhaust Tips (LatheGeometry)
  const exhPts = [
    new THREE.Vector2(0.045, 0),
    new THREE.Vector2(0.065, 0.02),
    new THREE.Vector2(0.065, 0.22),
    new THREE.Vector2(0.055, 0.22),
  ];
  const exhGeo = new THREE.LatheGeometry(exhPts, 14);
  exhGeo.rotateX(Math.PI / 2);
  const exhL = new THREE.Mesh(exhGeo, titaniumMat);
  exhL.position.set(-0.46, 0.34, -2.32);
  const exhR = new THREE.Mesh(exhGeo, titaniumMat);
  exhR.position.set(0.46, 0.34, -2.32);
  bodyGroup.add(exhL, exhR);

  // 7. Dynamic Lighting: LED DRLs, Amber Side Accents, Full-Width Brake-Light Bar
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff2ff,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });
  const drlGeo = new THREE.BoxGeometry(0.42, 0.075, 0.14);
  const drlL = new THREE.Mesh(drlGeo, drlMat);
  drlL.position.set(-0.66, 0.57, 2.2);
  drlL.rotation.y = 0.22;
  const drlR = new THREE.Mesh(drlGeo, drlMat);
  drlR.position.set(0.66, 0.57, 2.2);
  drlR.rotation.y = -0.22;
  bodyGroup.add(drlL, drlR);

  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xff9922,
    emissive: 0xff7700,
    emissiveIntensity: 1.2,
  });
  const amberGeo = new THREE.BoxGeometry(0.04, 0.05, 0.22);
  const ambL = new THREE.Mesh(amberGeo, amberMat);
  ambL.position.set(-0.97, 0.52, 1.55);
  const ambR = new THREE.Mesh(amberGeo, amberMat);
  ambR.position.set(0.97, 0.52, 1.55);
  bodyGroup.add(ambL, ambR);

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1111,
    emissive: 0xff1a10,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 0.08), brakeLightMat);
  brakeBar.position.set(0, 0.72, -2.37);
  bodyGroup.add(brakeBar);

  // 8. Flickering Blue-Orange Nitro Afterburner Cones + Asphalt Point-Light Bounce
  const nitroMat = new THREE.MeshBasicMaterial({
    color: 0x4cc9ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const nitroGeo = new THREE.ConeGeometry(0.11, 1.1, 10, 1, true);
  nitroGeo.rotateX(-Math.PI / 2);
  nitroGeo.translate(0, 0, -0.55);
  const nitroL = new THREE.Mesh(nitroGeo, nitroMat);
  nitroL.position.set(-0.46, 0.34, -2.35);
  const nitroR = new THREE.Mesh(nitroGeo, nitroMat);
  nitroR.position.set(0.46, 0.34, -2.35);
  bodyGroup.add(nitroL, nitroR);
  const nitroCones = [nitroL, nitroR];

  // Always visible = true; modulate intensity only so zero shader recompiles!
  const nitroLight = new THREE.PointLight(0x44b8ff, 0, 11, 1.8);
  nitroLight.position.set(0, 0.55, -2.7);
  bodyGroup.add(nitroLight);

  const headlightLeft = new THREE.PointLight(0xfff0d4, 0, 26, 1.5);
  headlightLeft.position.set(0, 0.55, 3.6);
  bodyGroup.add(headlightLeft);

  // 9. Cockpit Dashboard & Working Steering Wheel (visible in Cockpit/Hood Cam)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.44), carbonMat);
  dash.position.set(0, 0.72, 0.52);
  bodyGroup.add(dash);

  // Hood panel seen from the driver seat (cockpit view only, where the solid
  // body shell is hidden): gently sloped painted bonnet ahead of the dash.
  const cockpitHood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 1.62), paintMat);
  cockpitHood.position.set(0, 0.63, 1.42);
  cockpitHood.rotation.x = 0.055;
  cockpitHood.visible = false;
  bodyGroup.add(cockpitHood);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.34, 0.82, 0.3);
  steeringWheel.rotation.x = -0.32;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 20), carbonMat);
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.022), titaniumMat);
  const swTopMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.04, 0.03),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  swTopMarker.position.set(0, 0.13, 0);
  steeringWheel.add(swRim, swSpoke, swTopMarker);
  bodyGroup.add(steeringWheel);

  // 10. Four Articulated Multi-Spoke Alloy Wheels with Brake Calipers
  // Wheels sit slightly outboard of the bodywork so tires/rims are clearly
  // visible from chase + orbit cams (arch flares frame them).
  const wheelOffsets: [number, number, number, boolean][] = [
    [-1.02, 0.36, 1.42, true],   // FL
    [1.02, 0.36, 1.42, true],    // FR
    [-1.08, 0.36, -1.36, false], // RL
    [1.08, 0.36, -1.36, false],  // RR
  ];
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  for (const [wx, wy, wz, isFront] of wheelOffsets) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wMesh = createWheelMesh(isFront);
    pivot.add(wMesh);
    root.add(pivot);
    wheels.push(wMesh);
    if (isFront) frontSteerPivots.push(pivot);
  }

  // Rim/titanium metals mirror the cube camera too (Upgrade #3).
  // envMap is assigned once; only intensity toggles, so no shader recompiles.
  const reflectiveMats: THREE.MeshStandardMaterial[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mat = obj.material as THREE.MeshStandardMaterial;
      if (mat && 'metalness' in mat && mat.metalness > 0.8 && mat !== paintMat) {
        mat.envMap = cubeRenderTarget.texture;
        mat.envMapIntensity = 0;
        if (!reflectiveMats.includes(mat)) reflectiveMats.push(mat);
      }
    }
  });

  // 11. Grounded Contact Shadow Blob (keeps car grounded even in Baseline mode)
  const shadowGeo = new THREE.PlaneGeometry(3.05, 5.45);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.04, 0);
  root.add(contactShadow);

  return {
    root,
    bodyGroup,
    wheels,
    frontSteerPivots,
    steeringWheel,
    brakeLightMat,
    drlMat,
    nitroCones,
    nitroLight,
    headlightLeft,
    paintMat,
    glassMat,
    paintUniforms,
    cubeCamera,
    cubeRenderTarget,
    updateVisuals({ time, steerAngle, wheelSpin, pitch, roll, isBraking, isNitro, headlightBoost }) {
      paintUniforms.uTime.value = time;

      // Suspension pitch & roll on chassis body
      bodyGroup.rotation.x = pitch;
      bodyGroup.rotation.z = roll;

      // Front wheel steering & steering wheel rotation
      frontSteerPivots[0].rotation.y = steerAngle;
      frontSteerPivots[1].rotation.y = steerAngle;
      steeringWheel.rotation.z = -steerAngle * 2.4;

      // All 4 wheels spin
      for (const w of wheels) {
        w.rotation.x = wheelSpin;
      }

      // Dynamic brake light intensity
      brakeLightMat.emissiveIntensity = isBraking ? 3.4 : 1.15;
      drlMat.emissiveIntensity = 1.6 + headlightBoost * 1.1;
      headlightLeft.intensity = headlightBoost * 18;

      // Nitro afterburner cones & asphalt bounce point light
      if (isNitro) {
        const flicker = 0.8 + Math.sin(time * 58) * 0.25 + Math.cos(time * 83) * 0.15;
        nitroMat.opacity = 0.88;
        nitroMat.color.setHex(Math.sin(time * 42) > 0 ? 0x4ad4ff : 0xff9438);
        for (const c of nitroCones) {
          c.scale.set(0.95 + flicker * 0.2, 0.95 + flicker * 0.2, 0.85 + flicker * 0.55);
        }
        nitroLight.intensity = 16 * flicker;
        nitroLight.color.setHex(Math.sin(time * 32) > 0 ? 0x4cc4ff : 0xff8830);
      } else {
        nitroMat.opacity = 0;
        nitroLight.intensity = 0;
      }
    },
    applyGraphics(clearcoat: boolean, dynamicReflections: boolean, cascadedShadows = true) {
      paintUniforms.uClearcoatFlake.value = clearcoat ? 1.0 : 0.0;
      // Never exactly 0: keeps the clearcoat shader path compiled so toggling
      // (and the per-frame split-compare pass) never triggers a recompile.
      paintMat.clearcoat = clearcoat ? 1.0 : 0.001;
      paintMat.normalScale.set(clearcoat ? 0.12 : 0.02, clearcoat ? 0.12 : 0.02);
      paintMat.metalness = clearcoat ? 0.58 : 0.12;
      paintMat.roughness = clearcoat ? 0.22 : 0.48;
      // envMap stays assigned; intensity alone gates reflections.
      paintMat.envMapIntensity = dynamicReflections ? 0.55 : 0.0;
      glassMat.envMapIntensity = dynamicReflections ? 0.55 : 0.12;
      for (const mat of reflectiveMats) {
        mat.envMapIntensity = dynamicReflections ? 0.7 : 0.0;
      }
      // Grounded contact shadow: always visible, stronger + slightly larger
      // when Cascaded Shadow Maps (#6) are OFF so the car never floats.
      shadowMat.opacity = cascadedShadows ? 0.85 : 0.95;
      const blobScale = cascadedShadows ? 1.06 : 1.16;
      contactShadow.scale.set(blobScale, 1, blobScale);
      contactShadow.visible = true;
    },
    setCockpitView(enabled: boolean) {
      for (const obj of cockpitOccluders) obj.visible = !enabled;
      cockpitHood.visible = enabled;
    },
  };
}

/**
 * Lightweight sculpted AI Traffic / Rival Car
 */
export function createAiCarMesh(colorHex: number, contactShadowTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.3,
    metalness: 0.4,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.45, metalness: 0.3 });
  const body = new THREE.Mesh(createSculptedBodyGeometry(), bodyMat);
  body.scale.set(0.97, 0.94, 0.97);
  body.castShadow = true;
  g.add(body);

  // Sculpted tapered glasshouse (same profile family as the player car,
  // not a beige box): swept windshield, curved roof, fastback rear glass.
  const glassShape = new THREE.Shape();
  glassShape.moveTo(0.98, 0.80);
  glassShape.quadraticCurveTo(0.62, 1.16, 0.18, 1.26);
  glassShape.quadraticCurveTo(-0.42, 1.31, -0.92, 1.20);
  glassShape.quadraticCurveTo(-1.38, 1.04, -1.72, 0.88);
  glassShape.lineTo(-1.72, 0.80);
  glassShape.lineTo(0.98, 0.80);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 1.24, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06,
    bevelSegments: 3, curveSegments: 12,
  });
  glassGeo.translate(0, 0, -0.62);
  glassGeo.rotateY(-Math.PI / 2);
  const gp = glassGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const y = gp.getY(i);
    if (y > 0.95) gp.setX(i, gp.getX(i) * (1.0 - Math.min(1, (y - 0.95) / 0.36) * 0.3));
  }
  glassGeo.computeVertexNormals();
  const glass = new THREE.Mesh(
    glassGeo,
    new THREE.MeshStandardMaterial({ color: 0x101c2a, roughness: 0.12, metalness: 0.35 })
  );
  glass.scale.set(0.97, 0.94, 0.97);
  glass.castShadow = true;
  g.add(glass);

  // Split LED headlights + full-width tail bar + carbon trim
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xffe9c4, emissiveIntensity: 1.6, roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.12), headMat);
    head.position.set(side * 0.62, 0.55, 2.14);
    head.rotation.y = -side * 0.2;
    g.add(head);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), carbonMat);
    mirror.position.set(side * 0.98, 0.88, 0.54);
    g.add(mirror);
  }
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.1, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1810, emissiveIntensity: 1.7 })
  );
  tail.position.set(0, 0.68, -2.2);
  g.add(tail);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.3), carbonMat);
  spoiler.position.set(0, 1.08, -1.98);
  spoiler.rotation.x = 0.1;
  g.add(spoiler);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.3), carbonMat);
  diffuser.position.set(0, 0.3, -2.08);
  g.add(diffuser);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.06, 0.36), carbonMat);
  splitter.position.set(0, 0.25, 2.08);
  g.add(splitter);

  // Wheels: dark tire + light alloy rim disc, slightly outboard
  const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85 });
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdfe5ec, roughness: 0.32, metalness: 0.6, emissive: 0x22262c, emissiveIntensity: 0.3,
  });
  for (const [wx, wz] of [
    [-0.96, 1.38],
    [0.96, 1.38],
    [-0.98, -1.32],
    [0.98, -1.32],
  ]) {
    const w = new THREE.Mesh(tireGeo, tireMat);
    w.position.set(wx, 0.35, wz);
    w.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.copy(w.position);
    g.add(w, rim);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 5.1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  shadow.position.y = 0.05;
  g.add(shadow);

  return g;
}

/**
 * Translucent Holographic Ghost Replay Car
 */
export function createGhostCarMesh(): THREE.Group {
  const g = new THREE.Group();
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x1cb8e8,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.42,
    roughness: 0.2,
    depthWrite: false,
  });
  const body = new THREE.Mesh(createSculptedBodyGeometry(), ghostMat);
  g.add(body);
  g.visible = false;
  return g;
}
