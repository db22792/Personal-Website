import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { GraphicsSettings } from './types';

export interface PostFxPipeline {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  showcasePass: ShaderPass;
  baselineTarget: THREE.WebGLRenderTarget;
  setSize(w: number, h: number, scale?: number): void;
  setEffectQuality(godraySteps: number, blurTaps: number): void;
  updateUniforms(params: {
    time: number;
    speedNorm: number;
    sunScreenPos: THREE.Vector2;
    sunVisible: number;
    settings: GraphicsSettings;
  }): void;
  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    settings: GraphicsSettings,
    applyBaselineVisuals: (isBaseline: boolean) => void
  ): void;
  dispose(): void;
}

const SHOWCASE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tBaseline: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uSpeed: { value: 0 },
    uHeatHaze: { value: 0 },
    uGodRays: { value: 0 },
    uMotionBlur: { value: 0 },
    uSunScreen: { value: new THREE.Vector2(0.5, 0.72) },
    uSunVisible: { value: 1.0 },
    uSplitEnabled: { value: 0 },
    uSplitPos: { value: 0.5 },
    uGodraySteps: { value: 14 },
    uBlurTaps: { value: 3 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tBaseline;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uHeatHaze;
    uniform float uGodRays;
    uniform float uMotionBlur;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    uniform float uSplitEnabled;
    uniform float uSplitPos;
    uniform float uGodraySteps;
    uniform float uBlurTaps;

    varying vec2 vUv;

    // Narkowicz ACES filmic approximation: monotonic, so HDR yellows /
    // sodium orange / brake red roll off to white instead of wrapping
    // channels and flipping green/cyan (the old glow "eye" artifacts).
    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      // Live Before/After Split-Screen Comparison: left = Baseline, right = Active Upgraded
      if (uSplitEnabled > 0.5 && vUv.x < uSplitPos) {
        vec4 baseCol = texture2D(tBaseline, vUv);
        // Subtle crisp divider line
        float edge = smoothstep(0.0022, 0.0, abs(vUv.x - uSplitPos));
        gl_FragColor = vec4(mix(baseCol.rgb, vec3(1.0, 0.82, 0.48), edge), 1.0);
        return;
      }

      vec2 uv = vUv;

      // Upgrade #9: Heat Haze Distortion (UV refraction shimmer above sunlit asphalt & exhaust)
      if (uHeatHaze > 0.5) {
        float lowerMask = smoothstep(0.62, 0.08, uv.y);
        float exhaustMask = exp(-length((uv - vec2(0.5, 0.25)) * vec2(4.2, 5.5)));
        float amp = (0.0014 + uSpeed * 0.0024) * (lowerMask * 0.65 + exhaustMask * 1.15);
        float wave1 = sin(uv.y * 55.0 - uTime * 9.5 + uv.x * 14.0);
        float wave2 = cos(uv.x * 42.0 + uTime * 7.2 - uv.y * 30.0);
        uv.x += wave1 * amp;
        uv.y += wave2 * amp * 0.6;
        uv = clamp(uv, vec2(0.001), vec2(0.999));
      }

      vec3 col = texture2D(tDiffuse, uv).rgb;

      // Upgrade #11: velocity motion blur. Tap count is tier-gated:
      // 1-3 taps Low/Auto-low, 6 High, 8 jittered taps Ultra only.
      if (uMotionBlur > 0.5 && uSpeed > 0.18) {
        vec2 toEdge = uv - vec2(0.5, 0.48);
        float edgeWeight = smoothstep(0.16, 0.68, length(toEdge));
        vec2 blurDir = toEdge * (0.018 * uSpeed * edgeWeight);
        float jitter = hash12(vUv * vec2(1920.0, 1080.0) + fract(uTime)) - 0.5;
        vec3 acc = col;
        float taps = 1.0;
        for (int i = 1; i <= 8; i++) {
          if (float(i) > uBlurTaps) break;
          float t = (float(i) + jitter * 0.7) / max(uBlurTaps, 1.0);
          acc += texture2D(tDiffuse, clamp(uv - blurDir * t, 0.001, 0.999)).rgb;
          taps += 1.0;
        }
        col = acc / taps;
      }

      // Upgrade #10: Screen-Space Volumetric God Rays (crepuscular light shafts from sun)
      if (uGodRays > 0.5 && uSunVisible > 0.02) {
        vec2 delta = (uv - uSunScreen) * (0.72 / max(uGodraySteps, 1.0));
        vec2 sampleUv = uv;
        float decay = 1.0;
        vec3 rays = vec3(0.0);
        for (int i = 0; i < 14; i++) {
          if (float(i) >= uGodraySteps) break;
          sampleUv -= delta;
          vec3 sCol = texture2D(tDiffuse, clamp(sampleUv, 0.001, 0.999)).rgb;
          float lum = dot(sCol, vec3(0.299, 0.587, 0.114));
          float bright = smoothstep(0.68, 1.15, lum);
          rays += sCol * bright * decay;
          decay *= 0.91;
        }
        float sunProx = 1.0 - smoothstep(0.0, 0.95, length(uv - uSunScreen));
        col += rays * (0.042 * uSunVisible * (0.45 + sunProx * 0.75)) * vec3(1.05, 0.88, 0.65);
        // Subtle anamorphic horizontal flare through the sun disc
        float flareBand = exp(-abs(vUv.y - uSunScreen.y) * 42.0)
          * exp(-abs(vUv.x - uSunScreen.x) * 3.2);
        col += vec3(0.95, 0.72, 0.42) * flareBand * 0.045 * uSunVisible;
      }

      // Proper ACES filmic roll-off (replaces hard clamp + non-monotonic
      // S-curve). Sun disc / chrome highlights stay bright, colours never wrap.
      col = aces(col * 1.22);

      // Upgrade #11: Warm-Shadow / Teal-Ocean Split-Toning + Soft Cinematic Vignette
      if (uMotionBlur > 0.5) {
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        // Subtle teal lift in deep shadows + golden warmth in mid-highlights
        vec3 shadowTint = vec3(0.92, 1.02, 1.08);
        vec3 hiTint = vec3(1.07, 1.01, 0.93);
        col *= mix(shadowTint, hiTint, smoothstep(0.18, 0.78, lum));
        // Soft cinematic vignette
        float vig = 1.0 - smoothstep(0.48, 1.12, length((vUv - 0.5) * vec2(1.35, 1.05)));
        col *= mix(0.76, 1.0, vig);
      }

      if (uSplitEnabled > 0.5) {
        float edge = smoothstep(0.0022, 0.0, abs(vUv.x - uSplitPos));
        col = mix(col, vec3(1.0, 0.82, 0.48), edge);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createPostFxPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera
): PostFxPipeline {
  const size = new THREE.Vector2();
  renderer.getSize(size);
  const w = Math.max(1, size.x);
  const h = Math.max(1, size.y);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Quarter-res selective UnrealBloomPass (bloom is blurry anyway) (high threshold so only headlights, brake lights, sun, sparks & nitro bloom)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(w * 0.25)), Math.max(1, Math.floor(h * 0.25))),
    0.27, // modest strength
    0.34, // tight radius
    1.02  // HDR threshold: only emissive lights / sun / sparks / nitro bloom,
          // never specular paint or glass reflections (the old "eye" blobs)
  );
  bloomPass.enabled = false;
  composer.addPass(bloomPass);

  const showcasePass = new ShaderPass(SHOWCASE_SHADER);
  composer.addPass(showcasePass);

  const baselineTarget = new THREE.WebGLRenderTarget(Math.floor(w * 0.75), Math.floor(h * 0.75), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  showcasePass.uniforms.tBaseline.value = baselineTarget.texture;

  return {
    composer,
    bloomPass,
    showcasePass,
    baselineTarget,
    setSize(newW: number, newH: number, scale = 1) {
      // Post chain renders at scale x CSS size (composer multiplies by
      // renderer pixel ratio internally via setPixelRatio below).
      const cw = Math.max(1, Math.floor(newW * scale));
      const ch = Math.max(1, Math.floor(newH * scale));
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(cw, ch);
      bloomPass.resolution.set(Math.max(1, Math.floor(cw * 0.25)), Math.max(1, Math.floor(ch * 0.25)));
      baselineTarget.setSize(Math.max(1, Math.floor(cw * 0.6)), Math.max(1, Math.floor(ch * 0.6)));
    },
    setEffectQuality(godraySteps: number, blurTaps: number) {
      showcasePass.uniforms.uGodraySteps.value = godraySteps;
      showcasePass.uniforms.uBlurTaps.value = blurTaps;
    },
    updateUniforms({ time, speedNorm, sunScreenPos, sunVisible, settings }) {
      const u = showcasePass.uniforms;
      u.uTime.value = time;
      u.uSpeed.value = speedNorm;
      u.uHeatHaze.value = settings.upgrades.heatHaze ? 1.0 : 0.0;
      u.uGodRays.value = settings.upgrades.godRays ? 1.0 : 0.0;
      u.uMotionBlur.value = settings.upgrades.motionBlurBloom ? 1.0 : 0.0;
      u.uSunScreen.value.copy(sunScreenPos);
      u.uSunVisible.value = sunVisible;
      u.uSplitEnabled.value = settings.splitCompare ? 1.0 : 0.0;
      u.uSplitPos.value = settings.splitPosition;
      bloomPass.enabled = settings.upgrades.motionBlurBloom;
    },
    render(rendererInst, sceneInst, cameraInst, settings, applyBaselineVisuals) {
      const u = settings.upgrades;
      const postActive = settings.splitCompare || u.heatHaze || u.godRays || u.motionBlurBloom;
      if (!postActive) {
        // Baseline / no post upgrades: render straight to screen.
        // Truly zero post-processing, and the fastest path (60 FPS friendly).
        rendererInst.setRenderTarget(null);
        rendererInst.render(sceneInst, cameraInst);
        return;
      }
      if (settings.splitCompare) {
        // Render Baseline pass into offscreen target, then restore active upgrades for main composer pass
        applyBaselineVisuals(true);
        rendererInst.setRenderTarget(baselineTarget);
        rendererInst.render(sceneInst, cameraInst);
        rendererInst.setRenderTarget(null);
        applyBaselineVisuals(false);
      }
      composer.render();
    },
    dispose() {
      baselineTarget.dispose();
      bloomPass.dispose();
      composer.dispose();
    },
  };
}
