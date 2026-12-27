import * as THREE from 'three';

export interface CoastalOcean {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uRippleEnabled: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSkyHorizon: { value: THREE.Color };
    uSkyZenith: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
  };
  update(time: number): void;
}

export function createCoastalOcean(waterLevel = -10): CoastalOcean {
  // High enough subdivision near the bay for real Gerstner wave crests while keeping vertex count fast
  const geo = new THREE.PlaneGeometry(2400, 2400, 96, 96);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uRippleEnabled: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.7, 0.24, -0.66).normalize() },
    uSunColor: { value: new THREE.Color('#ffbe6b') },
    uSkyHorizon: { value: new THREE.Color('#f49b5a') },
    uSkyZenith: { value: new THREE.Color('#204073') },
    uShallowColor: { value: new THREE.Color('#22c8c0') },
    uDeepColor: { value: new THREE.Color('#0a3a5e') },
    uFogColor: { value: new THREE.Color('#e89c6a') },
    uFogDensity: { value: 0.00075 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uRippleEnabled;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 n = vec3(0.0, 1.0, 0.0);
        float crest = 0.0;

        if (uRippleEnabled > 0.5) {
          // Dual-direction Gerstner swells
          vec2 d1 = normalize(vec2(0.76, 0.65));
          vec2 d2 = normalize(vec2(-0.42, 0.91));
          float k1 = 0.055;
          float k2 = 0.095;
          float p1 = dot(wp.xz, d1) * k1 + uTime * 1.45;
          float p2 = dot(wp.xz, d2) * k2 + uTime * 2.05;

          float a1 = 0.55;
          float a2 = 0.28;
          wp.x += d1.x * cos(p1) * a1 * 0.45 + d2.x * cos(p2) * a2 * 0.4;
          wp.z += d1.y * cos(p1) * a1 * 0.45 + d2.y * cos(p2) * a2 * 0.4;
          wp.y += sin(p1) * a1 + sin(p2) * a2;

          // Analytical wave slope
          float dx = d1.x * k1 * a1 * cos(p1) + d2.x * k2 * a2 * cos(p2);
          float dz = d1.y * k1 * a1 * cos(p1) + d2.y * k2 * a2 * cos(p2);
          n = normalize(vec3(-dx, 1.0, -dz));
          crest = clamp((sin(p1) * 0.65 + sin(p2) * 0.35) * 0.5 + 0.5, 0.0, 1.0);
        }

        vWorldPos = wp.xyz;
        vNormal = n;
        vWaveCrest = crest;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRippleEnabled;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float distFromCenter = length(vWorldPos.xz);

        // Shallow turquoise near coastal bay rim (~180..360m), deep navy further out
        float shallowFactor = exp(-pow((distFromCenter - 210.0) / 145.0, 2.0));
        vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(shallowFactor, 0.0, 1.0));

        vec3 col = baseWater;

        if (uRippleEnabled > 0.5) {
          // Multi-frequency animated micro-ripples
          vec2 uv1 = vWorldPos.xz * 0.16 + vec2(uTime * 0.55, uTime * 0.35);
          vec2 uv2 = vWorldPos.xz * 0.31 + vec2(-uTime * 0.42, uTime * 0.62);
          float r1 = vnoise(uv1) - 0.5;
          float r2 = vnoise(uv2) - 0.5;
          vec3 N = normalize(vNormal + vec3((r1 + r2) * 0.24, 0.0, (r1 - r2) * 0.24));

          // Fresnel sky reflection
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 4.0);
          vec3 R = reflect(-V, N);
          vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.55));
          col = mix(baseWater, skyRefl, clamp(0.05 + fresnel * 0.27, 0.0, 0.45));

          // Crisp golden sun-glitter path
          vec3 H = normalize(uSunDir + V);
          float specBroad = pow(max(dot(N, H), 0.0), 48.0) * 0.10;
          float specSharp = pow(max(dot(N, H), 0.0), 340.0) * 1.05;
          col += uSunColor * (specBroad + specSharp);

          // Crashing shoreline surf foam bands near the inner coastal curve
          float shoreWave = sin(distFromCenter * 0.28 - uTime * 2.4 + vnoise(vWorldPos.xz * 0.06) * 4.5);
          float shoreMask = smoothstep(260.0, 145.0, distFromCenter) * smoothstep(75.0, 130.0, distFromCenter);
          float foamNoise = vnoise(vWorldPos.xz * 0.35 + vec2(uTime * 0.3, -uTime * 0.2));
          // Second counter-scrolling octave at incommensurate scale/angle:
          // breaks visible tiling in the foam bands.
          vec2 foamUv2 = mat2(0.8, -0.6, 0.6, 0.8) * vWorldPos.xz * 0.83
            + vec2(-uTime * 0.53, -uTime * 0.31);
          float foamNoise2 = vnoise(foamUv2);
          float foamDetail = foamNoise * 0.62 + foamNoise2 * 0.38;
          float foam = smoothstep(0.45, 0.85, shoreWave * 0.5 + 0.5 + foamDetail * 0.34) * shoreMask;
          float crestFoam = smoothstep(0.82, 0.98, vWaveCrest + foamDetail * 0.18) * 0.22;
          col = mix(col, vec3(0.96, 0.97, 0.98), clamp(foam * 0.78 + crestFoam, 0.0, 0.9));
        } else {
          // Baseline flat stylized water with subtle horizon blend
          float fresnel = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), V), 0.0, 1.0), 3.0);
          col = mix(baseWater, uSkyHorizon * 0.55, fresnel * 0.16);
        }

        // Exponential fog match
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = waterLevel;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms,
    update(time: number) {
      uniforms.uTime.value = time;
    },
  };
}
