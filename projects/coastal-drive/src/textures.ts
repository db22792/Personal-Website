import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltNormal: THREE.DataTexture;
  asphaltRoughness: THREE.DataTexture;
  asphaltHeight: THREE.DataTexture;
  gravelAlbedo: THREE.CanvasTexture;
  gravelNormal: THREE.DataTexture;
  gravelRoughness: THREE.DataTexture;
  gravelHeight: THREE.DataTexture;
  cliffAlbedo: THREE.CanvasTexture;
  cliffNormal: THREE.DataTexture;
  cliffRoughness: THREE.DataTexture;
  cliffHeight: THREE.DataTexture;
  curbAlbedo: THREE.CanvasTexture;
  guardrailAlbedo: THREE.CanvasTexture;
  guardrailNormal: THREE.DataTexture;
  smokeSprite: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lensFlare: THREE.CanvasTexture;
  flakeNormal: THREE.DataTexture;
}

// Fast deterministic hash for procedural noise
function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileableValueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((iy % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmTile(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = basePeriod;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableValueNoise(u, v, freq, seed + i * 19);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function buildNormalFromHeight(height: Float32Array, size: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildScalarTexture(values: Float32Array, size: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeAsphaltTextures(size = 256): {
  albedo: THREE.CanvasTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
  height: THREE.DataTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const coarse = fbmTile(u, v, 8, 3, 1);
      const fine = hash2(x, y, 3) * 0.25 + tileableValueNoise(u, v, 32, 5) * 0.75;

      // Subtle tar cracks
      const crackField = Math.abs(fbmTile(u * 1.0, v * 1.0, 6, 3, 17) - 0.5);
      const crack = crackField < 0.018 ? 1.0 - crackField / 0.018 : 0.0;

      // Tire track wear bands (darker & smoother around u=0.28 and u=0.72)
      const trackL = Math.exp(-Math.pow((u - 0.27) / 0.1, 2));
      const trackR = Math.exp(-Math.pow((u - 0.73) / 0.1, 2));
      const wear = Math.min(1, trackL + trackR);

      let base = 74 + coarse * 34 + fine * 22 - wear * 12 - crack * 30;
      let r = base;
      let g = base + 1;
      let b = base + 3;

      // Road lane lines: solid white edges at u=0.055 and u=0.945, double golden-yellow center line
      const edgeLine = Math.abs(u - 0.055) < 0.014 || Math.abs(u - 0.945) < 0.014;
      const centerDouble = Math.abs(u - 0.486) < 0.008 || Math.abs(u - 0.514) < 0.008;

      if (edgeLine) {
        const paintWear = 0.8 + fine * 0.2 - crack * 0.4;
        r = r + (232 - r) * paintWear;
        g = g + (230 - g) * paintWear;
        b = b + (222 - b) * paintWear;
      } else if (centerDouble) {
        const paintWear = 0.85 + fine * 0.15 - crack * 0.4;
        r = r + (235 - r) * paintWear;
        g = g + (178 - g) * paintWear;
        b = b + (45 - b) * paintWear;
      }

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      img.data[idx + 3] = 255;

      const h = Math.max(0, Math.min(1, 0.52 + (fine - 0.5) * 0.35 + (coarse - 0.5) * 0.25 - crack * 0.48));
      height[y * size + x] = h;
      rough[y * size + x] = Math.max(0.28, Math.min(0.95, 0.82 - wear * 0.22 + (fine - 0.5) * 0.12 - crack * 0.15));
    }
  }
  ctx.putImageData(img, 0, 0);

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 8;

  return {
    albedo,
    normal: buildNormalFromHeight(height, size, 3.0),
    roughness: buildScalarTexture(rough, size),
    height: buildScalarTexture(height, size),
  };
}

function makeGravelTextures(size = 256): {
  albedo: THREE.CanvasTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
  height: THREE.DataTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dirt = fbmTile(u, v, 8, 3, 21);
      const pebbles = tileableValueNoise(u, v, 24, 29);
      const grit = hash2(x, y, 31);
      const stone = Math.pow(pebbles, 1.5) * 0.65 + grit * 0.35;

      const r = 132 + dirt * 46 + (stone - 0.5) * 44;
      const g = 112 + dirt * 38 + (stone - 0.5) * 38;
      const b = 88 + dirt * 28 + (stone - 0.5) * 32;

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      img.data[idx + 3] = 255;

      height[y * size + x] = Math.max(0, Math.min(1, 0.35 + stone * 0.5 + dirt * 0.2));
      rough[y * size + x] = Math.max(0.65, Math.min(0.98, 0.88 - stone * 0.14));
    }
  }
  ctx.putImageData(img, 0, 0);
  const albedo = new THREE.CanvasTexture(canvas);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;

  return {
    albedo,
    normal: buildNormalFromHeight(height, size, 6.0),
    roughness: buildScalarTexture(rough, size),
    height: buildScalarTexture(height, size),
  };
}

function makeCliffTextures(size = 256): {
  albedo: THREE.CanvasTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
  height: THREE.DataTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Horizontal strata: on the cliff ribbon U runs across the profile
      // (up the cliff face) and V along the track, so bands must vary with
      // U to read as level sedimentary layers. (Varying with V gave the old
      // wood-grain swirl running along the road.) Gentle warp only.
      const warp = (fbmTile(u, v, 4, 3, 41) - 0.5) * 0.016;
      const bandCoord = u + warp;
      const strata = Math.sin(bandCoord * Math.PI * 4) * 0.5 + 0.5;
      const fineStrata = Math.sin(bandCoord * Math.PI * 12) * 0.5 + 0.5;
      // Hard layer boundaries: quantise part of the band signal
      const layerStep = Math.floor(bandCoord * 3) / 3;
      const grain = fbmTile(u, v, 16, 3, 47);
      const fissure = Math.abs(fbmTile(u, v, 8, 2, 53) - 0.5);
      const crevice = fissure < 0.012 ? (1.0 - fissure / 0.012) * 0.18 : 0.0;

      // Warm coastal sandstone ochre -> terracotta -> weathered grey-brown
      const band = strata * 0.5 + fineStrata * 0.22 + layerStep * 0.28;
      const r = (146 + band * 66 + (grain - 0.5) * 14) * (1 - crevice);
      const g = (104 + band * 48 + (grain - 0.5) * 11) * (1 - crevice);
      const b = (70 + band * 30 + (grain - 0.5) * 9) * (1 - crevice);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      img.data[idx + 3] = 255;

      height[y * size + x] = Math.max(0, Math.min(1, 0.45 + band * 0.35 + (grain - 0.5) * 0.07 - crevice * 0.5));
      rough[y * size + x] = Math.max(0.68, Math.min(0.98, 0.86 + crevice * 0.1 - band * 0.08));
    }
  }
  ctx.putImageData(img, 0, 0);
  const albedo = new THREE.CanvasTexture(canvas);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;

  return {
    albedo,
    normal: buildNormalFromHeight(height, size, 3.5),
    roughness: buildScalarTexture(rough, size),
    height: buildScalarTexture(height, size),
  };
}

function makeCurbTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#cf2a24';
  ctx.fillRect(0, 0, size, size / 2);
  // Subtle concrete wear
  for (let i = 0; i < 400; i++) {
    const x = hash2(i, 1, 70) * size;
    const y = hash2(i, 2, 70) * size;
    ctx.fillStyle = hash2(i, 3, 70) > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y, 3, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGuardrailTextures(size = 128): {
  albedo: THREE.CanvasTexture;
  normal: THREE.DataTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const height = new Float32Array(size * size);
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    // W-beam corrugation profile
    const rib = Math.sin(v * Math.PI * 4) * 0.5 + 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = tileableValueNoise(u, v * 0.25, 16, 83) * 0.18;
      const val = 172 + rib * 34 + brush * 30;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.round(val));
      img.data[idx + 1] = Math.min(255, Math.round(val + 3));
      img.data[idx + 2] = Math.min(255, Math.round(val + 7));
      img.data[idx + 3] = 255;
      height[y * size + x] = rib * 0.8 + brush * 0.2;
    }
  }
  ctx.putImageData(img, 0, 0);
  const albedo = new THREE.CanvasTexture(canvas);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  return {
    albedo,
    normal: buildNormalFromHeight(height, size, 3.5),
  };
}

function makeSmokeSprite(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x / size - 0.5) * 2;
      const dy = (y / size - 0.5) * 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = fbmTile(x / size, y / size, 4, 3, 99);
      const falloff = Math.max(0, 1 - dist * (0.95 + (n - 0.5) * 0.35));
      const alpha = Math.pow(falloff, 1.8) * (0.65 + n * 0.35);
      const shade = 225 + Math.round(n * 30);
      const idx = (y * size + x) * 4;
      img.data[idx] = shade;
      img.data[idx + 1] = shade;
      img.data[idx + 2] = Math.min(255, shade + 4);
      img.data[idx + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSparkSprite(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,240,1)');
  grad.addColorStop(0.3, 'rgba(255,195,80,0.9)');
  grad.addColorStop(0.7, 'rgba(255,95,20,0.35)');
  grad.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeContactShadowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(4,6,12,0.88)');
  grad.addColorStop(0.55, 'rgba(4,6,12,0.58)');
  grad.addColorStop(1, 'rgba(4,6,12,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function makeLensFlareTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  // Soft sun halo
  const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  radial.addColorStop(0, 'rgba(255,248,220,0.95)');
  radial.addColorStop(0.18, 'rgba(255,195,105,0.55)');
  radial.addColorStop(0.5, 'rgba(255,135,55,0.14)');
  radial.addColorStop(1, 'rgba(255,100,30,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal anamorphic streak
  const streak = ctx.createLinearGradient(0, cy, size, cy);
  streak.addColorStop(0, 'rgba(255,190,120,0)');
  streak.addColorStop(0.35, 'rgba(255,200,130,0.22)');
  streak.addColorStop(0.5, 'rgba(255,245,215,0.65)');
  streak.addColorStop(0.65, 'rgba(255,200,130,0.22)');
  streak.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, cy - size * 0.025, size, size * 0.05);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(): ProceduralTextureSet {
  const asphalt = makeAsphaltTextures(256);
  const gravel = makeGravelTextures(256);
  const cliff = makeCliffTextures(256);
  const guardrail = makeGuardrailTextures(128);

  return {
    asphaltAlbedo: asphalt.albedo,
    asphaltNormal: asphalt.normal,
    asphaltRoughness: asphalt.roughness,
    asphaltHeight: asphalt.height,
    gravelAlbedo: gravel.albedo,
    gravelNormal: gravel.normal,
    gravelRoughness: gravel.roughness,
    gravelHeight: gravel.height,
    cliffAlbedo: cliff.albedo,
    cliffNormal: cliff.normal,
    cliffRoughness: cliff.roughness,
    cliffHeight: cliff.height,
    curbAlbedo: makeCurbTexture(128),
    guardrailAlbedo: guardrail.albedo,
    guardrailNormal: guardrail.normal,
    smokeSprite: makeSmokeSprite(128),
    sparkSprite: makeSparkSprite(64),
    contactShadow: makeContactShadowTexture(128),
    lensFlare: makeLensFlareTexture(256),
    flakeNormal: makeFlakeNormalTexture(256),
  };
}

/** Tileable micro-flake tangent-space normal map for clearcoat paint (Upgrade #2). */
function makeFlakeNormalTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // Sparse bright flakes on a mostly-flat normal field.
      const flake = hash2(x, y, 917) > 0.965 ? 1 : 0;
      const nx = flake ? (hash2(x, y, 31) - 0.5) * 0.9 : (hash2(x, y, 47) - 0.5) * 0.08;
      const ny = flake ? (hash2(x, y, 53) - 0.5) * 0.9 : (hash2(x, y, 59) - 0.5) * 0.08;
      data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.needsUpdate = true;
  return tex;
}
