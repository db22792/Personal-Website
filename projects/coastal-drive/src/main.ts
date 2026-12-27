import * as THREE from 'three';
import {
  ALL_UPGRADES_ON,
  BASELINE_UPGRADES,
  countActiveUpgrades,
  UPGRADE_LIST,
  type AiCarEntity,
  type CameraMode,
  type CarSpec,
  type GameMode,
  type GraphicsSettings,
  type InputState,
  type QualityTier,
  type TimeOfDay,
  type UpgradeKey,
} from './types';
import { createProceduralTextures } from './textures';
import { createCoastalTrack } from './track';
import { createCoastalOcean } from './ocean';
import { createLivingAtmosphere } from './atmosphere';
import { createCoastalProps } from './props';
import { createAiCarMesh, createGhostCarMesh, createSportsCar } from './carModel';
import { createCoastalVfx } from './vfx';
import { DrivingSimulation } from './physics';
import { createPostFxPipeline } from './postfx';
import { createProceduralAudio } from './audio';
import { CoastalApiClient } from './api';
import { CoastalUI } from './ui';

async function bootstrap(): Promise<void> {
  // PWA: offline app shell after first load (production builds only, so the
  // dev server never serves stale cached modules).
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* offline support is best-effort; the game runs without it */
      });
    });
  }

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  // Loading progress on the PLAY button; yields let the browser paint it
  // between heavy procedural-build stages instead of one long freeze.
  const startBtnEl = document.getElementById('btn-start') as HTMLButtonElement | null;
  const setLoadProgress = async (pct: number) => {
    if (startBtnEl && startBtnEl.disabled) startBtnEl.textContent = `LOADING ${pct}%`;
    await new Promise((r) => requestAnimationFrame(r));
  };
  await setLoadProgress(10);

  // 1. Renderer setup with capped DPR & ACESFilmic tone mapping
  const renderer = new THREE.WebGLRenderer({
    canvas,
    // MSAA only affects the default framebuffer, which the post chain
    // bypasses — it cost a full-screen resolve every frame for nothing.
    antialias: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  const isMobileLike = Math.min(window.innerWidth, window.innerHeight) < 600 ||
    (navigator.maxTouchPoints > 0 && window.innerWidth < 1100);
  const baseDpr = Math.min(window.devicePixelRatio || 1, isMobileLike ? 1.25 : 1.5);
  renderer.setPixelRatio(baseDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.info.autoReset = false; // accumulate whole frame (shadows+cube+post)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft removed in three 0.186

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // 2. Scene, Camera & Balanced 3-Point Golden-Hour Lighting
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2('#e89c6a', 0.00072);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.25,
    2400
  );

  const hemiLight = new THREE.HemisphereLight(0xffcca0, 0x3a4856, 1.25);
  scene.add(hemiLight);

  // Upgrade #6: two shadow cascades sharing the sun direction.
  // Near cascade (2048, tight 34m frustum following the car) keeps wheels /
  // guardrails crisp; far cascade (1024, 90m frustum) covers cliffs, pines,
  // arches and tunnel. Intensity is split between them so total sunlight is
  // unchanged whether shadows are on or off.
  const sunLight = new THREE.DirectionalLight(0xffd08a, 2.7 * 0.68);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 160;
  const shadowExtent = 34;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.radius = 3;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunLightFar = new THREE.DirectionalLight(0xffd08a, 2.7 * 0.32);
  sunLightFar.castShadow = true;
  sunLightFar.shadow.mapSize.set(1024, 1024);
  sunLightFar.shadow.camera.near = 5;
  sunLightFar.shadow.camera.far = 260;
  const farExtent = 90;
  sunLightFar.shadow.camera.left = -farExtent;
  sunLightFar.shadow.camera.right = farExtent;
  sunLightFar.shadow.camera.top = farExtent;
  sunLightFar.shadow.camera.bottom = -farExtent;
  sunLightFar.shadow.bias = -0.0006;
  sunLightFar.shadow.normalBias = 0.06;
  sunLightFar.shadow.radius = 4;
  scene.add(sunLightFar);
  scene.add(sunLightFar.target);

  const fillLight = new THREE.DirectionalLight(0x6aa8dc, 0.65);
  fillLight.position.set(120, 60, 140);
  scene.add(fillLight);

  // 3. Procedural Textures, Track, Ocean, Atmosphere, Props, Car, AI & VFX
  await setLoadProgress(30);
  const textures = createProceduralTextures();
  const track = createCoastalTrack(textures);
  scene.add(track.group);

  const ocean = createCoastalOcean(-10);
  scene.add(ocean.mesh);

  const atmosphere = createLivingAtmosphere(textures.lensFlare);
  scene.add(atmosphere.group);

  await setLoadProgress(55);
  const props = createCoastalProps(track, textures);
  scene.add(props.group);

  const carRig = createSportsCar(textures);
  scene.add(carRig.root);

  const ghostMesh = createGhostCarMesh();
  scene.add(ghostMesh);

  // Spawn 6 AI Traffic / Rival cars along the coastal highway
  const aiColors = [0x2b6fe0, 0xf2b21e, 0x18a07a, 0x7a3fd1, 0xe8edf2, 0xd14a1e];
  const aiCars: AiCarEntity[] = aiColors.map((hex, i) => {
    const mesh = createAiCarMesh(hex, textures.contactShadow);
    scene.add(mesh);
    return {
      id: i,
      s: 0,
      laneOffset: i % 2 === 0 ? -3.1 : 3.1,
      speed: 24 + (i % 3) * 6,
      baseSpeed: 24 + (i % 3) * 6,
      colorHex: hex,
      mesh,
      pos: new THREE.Vector3(),
      yaw: 0,
      nearMissCooldown: 0,
    };
  });

  const vfx = createCoastalVfx(textures);
  scene.add(vfx.group);

  // 4. Graphics Settings — PLAY defaults: All 11 upgrades ON, 3-Lap Circuit,
  // Arcade-Sim. Baseline/stepper/split stay one tap away in GFX / MENU.
  const settings: GraphicsSettings = {
    upgrades: { ...ALL_UPGRADES_ON },
    timeOfDay: 'golden',
    wetRoad: false,
    quality: 'auto',
    splitCompare: false,
    splitPosition: 0.5,
  };

  let farShadowAllowed = true;
  let currentPostScale = 0.85;
  let shadowsAllowed = true;
  let cubeEvery = 4; // cube-camera update every Nth frame (0 = off, low AUTO tier)
  let currentHeadlightBoost = 0.3;
  let baseHemiIntensity = 1.9;
  let baseExposure = 1.18;

  const applyTimeOfDay = (tod: TimeOfDay) => {
    settings.timeOfDay = tod;
    const pal = atmosphere.applyTimeOfDay(tod);
    fog.color.copy(pal.fogColor);
    fog.density = pal.fogDensity;
    hemiLight.color.copy(pal.hemiSky);
    hemiLight.groundColor.copy(pal.hemiGround);
    baseHemiIntensity = pal.hemiIntensity;
    hemiLight.intensity = pal.hemiIntensity;
    sunLight.color.copy(pal.sunColor);
    sunLight.intensity = pal.dirIntensity * 0.68;
    sunLightFar.color.copy(pal.sunColor);
    sunLightFar.intensity = pal.dirIntensity * 0.32;
    fillLight.color.copy(pal.fillColor);
    fillLight.intensity = pal.fillIntensity;
    baseExposure = pal.exposure;
    renderer.toneMappingExposure = pal.exposure;
    currentHeadlightBoost = pal.headlightIntensity;
    props.lampBulbMat.emissiveIntensity = pal.streetlampEmissive;

    ocean.uniforms.uSunDir.value.copy(pal.sunDir);
    ocean.uniforms.uSunColor.value.copy(pal.sunColor);
    ocean.uniforms.uSkyHorizon.value.copy(pal.horizon);
    ocean.uniforms.uSkyZenith.value.copy(pal.zenith);
    ocean.uniforms.uFogColor.value.copy(pal.fogColor);
    ocean.uniforms.uFogDensity.value = pal.fogDensity;

    props.foliageUniforms.uSunDir.value.copy(pal.sunDir);
    props.foliageUniforms.uSunColor.value.copy(pal.sunColor);
  };

  const applyGraphicsState = (forceBaseline = false) => {
    const u = forceBaseline ? BASELINE_UPGRADES : settings.upgrades;
    const wet = forceBaseline ? false : settings.wetRoad;
    track.applyGraphics(u.photoscannedAssets, u.parallaxOcclusion, wet, u.cascadedShadows);
    props.applyGraphics(u.photoscannedAssets, u.leafTranslucency, u.cascadedShadows);
    carRig.applyGraphics(u.clearcoatFlake, u.dynamicReflections, u.cascadedShadows);
    ocean.uniforms.uRippleEnabled.value = u.rippleSimulation ? 1.0 : 0.0;
    // Toggle only the light's castShadow. Flipping renderer.shadowMap.enabled
    // would force every material to recompile (big hitch, and the split-compare
    // pass calls this twice per frame) — castShadow is free and instant.
    sunLight.castShadow = u.cascadedShadows && shadowsAllowed;
    // AUTO scaler may drop the far cascade at low tiers (near stays).
    sunLightFar.castShadow = u.cascadedShadows && farShadowAllowed && shadowsAllowed;
    // Shadowed/PBR scene reads darker than flat baseline: compensate with
    // ambient + exposure so All-11 stays golden, not muddy-black. This also
    // runs per split-compare pass, so both halves keep their own exposure.
    const lift = u.cascadedShadows ? 1 : 0;
    hemiLight.intensity = baseHemiIntensity * (1 + lift * 0.45);
    renderer.toneMappingExposure = baseExposure * (1 + lift * 0.16);
  };

  // Quality: manual tiers are fixed; AUTO measures FPS and steps between
  // internal tiers (pixel ratio -> cube throttle/off -> far cascade off ->
  // near shadow size) with hysteresis + cooldown so it never oscillates.
  interface QualityParams { dpr: number; postScale: number; cubeEvery: number; cubeSize: number; farShadow: boolean; nearShadow: number; godraySteps: number; blurTaps: number }
  const deviceDpr = () => window.devicePixelRatio || 1;
  const dprCap = isMobileLike ? 1.25 : 1.5;
  // Tier 0 = High, 1 = Balanced (AUTO start on most devices), 2 = Smooth,
  // 3 = Potato-saver. All 11 upgrades stay ON at every tier — only render
  // scale / effect resolution / shadow size / cube rate scale down.
  const AUTO_TIERS: QualityParams[] = [
    { dpr: Math.min(deviceDpr(), dprCap), postScale: 1, cubeEvery: 6, cubeSize: 256, farShadow: true, nearShadow: 2048, godraySteps: 14, blurTaps: 3 },
    { dpr: Math.min(deviceDpr(), isMobileLike ? 1.1 : 1.25), postScale: 0.85, cubeEvery: 10, cubeSize: 192, farShadow: false, nearShadow: 1024, godraySteps: 10, blurTaps: 2 },
    { dpr: 0.85, postScale: 0.7, cubeEvery: 16, cubeSize: 128, farShadow: false, nearShadow: 1024, godraySteps: 7, blurTaps: 1 },
    { dpr: 0.65, postScale: 0.55, cubeEvery: 0, cubeSize: 128, farShadow: false, nearShadow: 512, godraySteps: 5, blurTaps: 1 },
    // Emergency (software rendering / very weak GPU): tiny backing store,
    // shadow maps OFF (contact blob keeps car grounded), post at 45%.
    { dpr: 0.45, postScale: 0.45, cubeEvery: 0, cubeSize: 128, farShadow: false, nearShadow: 0, godraySteps: 4, blurTaps: 1 },
  ];
  // Start Balanced, not maxed: stepping UP after proven headroom is smooth,
  // starting laggy and stepping down feels broken. Weak devices start lower.
  const startAutoTier = () => {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as { deviceMemory?: number }).deviceMemory || 4;
    if (isMobileLike && (cores <= 4 || mem <= 3)) return 2;
    return 1;
  };
  let autoTier = 0;
  let autoCooldownUntil = 0;
  let autoLowWindows = 0;
  let autoHighWindows = 0;
  let autoWindowTime = 0;
  let autoWindowFrames = 0;

  const applyQualityParams = (q: QualityParams) => {
    renderer.setPixelRatio(q.dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    currentPostScale = q.postScale;
    postfx.setSize(window.innerWidth, window.innerHeight, q.postScale);
    postfx.setEffectQuality(q.godraySteps, q.blurTaps);
    if (carRig.cubeRenderTarget.width !== q.cubeSize) {
      carRig.cubeRenderTarget.setSize(q.cubeSize, q.cubeSize);
    }
    cubeEvery = q.cubeEvery;
    farShadowAllowed = q.farShadow;
    shadowsAllowed = q.nearShadow > 0;
    if (q.nearShadow > 0 && sunLight.shadow.mapSize.x !== q.nearShadow) {
      sunLight.shadow.mapSize.set(q.nearShadow, q.nearShadow);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    applyGraphicsState(false);
  };

  const applyQualityTier = (tier: QualityTier) => {
    settings.quality = tier;
    try { localStorage.setItem('coastal_drive_quality', tier); } catch { /* private mode */ }
    if (tier === 'auto') {
      autoTier = startAutoTier();
      autoLowWindows = 0;
      autoHighWindows = 0;
      autoWindowTime = 0;
      autoWindowFrames = 0;
      applyQualityParams(AUTO_TIERS[autoTier]);
    } else if (tier === 'low') {
      applyQualityParams(AUTO_TIERS[3]);
    } else if (tier === 'medium') {
      applyQualityParams(AUTO_TIERS[1]);
    } else if (tier === 'high') {
      applyQualityParams(AUTO_TIERS[0]);
    } else {
      applyQualityParams({ dpr: Math.min(deviceDpr(), 2.0), postScale: 1, cubeEvery: 4, cubeSize: 512, farShadow: true, nearShadow: 2048, godraySteps: 14, blurTaps: 3 });
    }
  };

  /** Called every frame; only acts in AUTO. Fast step-down (0.8 s windows,
   *  multi-tier jump when FPS is dire), slow step-up with hysteresis. */
  const updateAutoScaler = (rawDt: number, nowSec: number) => {
    if (settings.quality !== 'auto' || rawDt <= 0) return;
    autoWindowTime += Math.min(rawDt, 1);
    autoWindowFrames++;
    if (autoWindowTime < 0.8) return;
    const fps = autoWindowFrames / autoWindowTime;
    autoWindowTime = 0;
    autoWindowFrames = 0;
    if (nowSec < autoCooldownUntil) return;
    if (fps < 45 && autoTier < AUTO_TIERS.length - 1) {
      const jump = fps < 15 ? 4 : fps < 25 ? 2 : 1; // dire FPS: straight to emergency
      autoTier = Math.min(AUTO_TIERS.length - 1, autoTier + jump);
      autoHighWindows = 0;
      autoCooldownUntil = nowSec + 1.6;
      applyQualityParams(AUTO_TIERS[autoTier]);
    } else if (fps > 57 && autoTier > 0) {
      autoHighWindows++;
      if (autoHighWindows >= 4) { // ~3.2 s of proven headroom to step up
        autoTier--;
        autoHighWindows = 0;
        autoCooldownUntil = nowSec + 5;
        applyQualityParams(AUTO_TIERS[autoTier]);
      }
    } else {
      autoHighWindows = 0;
    }
  };

  // 5. Post-Processing, Audio, API & Simulation
  await setLoadProgress(75);
  const postfx = createPostFxPipeline(renderer, scene, camera);
  const audio = createProceduralAudio();
  const api = new CoastalApiClient(track);

  let screen: 'title' | 'playing' | 'gameover' = 'title';
  let paused = false;
  let drawerPaused = false;
  let cameraMode: CameraMode = 'chase';
  let shakeIntensity = 0;

  let ui!: CoastalUI;

  const sim = new DrivingSimulation(track, vfx, aiCars, {
    onGearShift(_gear, upshift) {
      audio.playGearShift(upshift);
    },
    onNitroRelease() {
      audio.playTurboChirp();
    },
    onGuardrailHit(intensity) {
      shakeIntensity = Math.max(shakeIntensity, intensity * 0.45);
      audio.playGuardrailImpact(intensity);
    },
    onToast(toast) {
      ui.pushToast(toast);
    },
    onLapComplete(lap, lapTimeMs, bestLapMs) {
      ui.pushToast({
        text: `LAP ${lap} COMPLETE`,
        subtext: `BEST ${(bestLapMs / 1000).toFixed(2)}s · LAST ${(lapTimeMs / 1000).toFixed(2)}s`,
        color: '#ffd27a',
        ttl: 3.0,
      });
    },
    onRaceFinish(state, recordedGhost) {
      screen = 'gameover';
      ui.showFinishSummary(state);
      void api.submitRun({
        circuit: sim.mode,
        carSpec: sim.carSpec,
        bestLapMs: state.bestLapMs,
        totalTimeMs: Math.round(state.totalTimeMs),
        driftScore: Math.round(state.driftScore),
        topSpeedKmh: Math.round(state.topSpeedKmh),
        nearMisses: state.nearMisses,
      });
      if (recordedGhost.length > 20 && state.bestLapMs) {
        void api.uploadGhost({
          circuit: sim.mode,
          carSpec: sim.carSpec,
          lapTimeMs: state.bestLapMs,
          driftScore: Math.round(state.driftScore),
          topSpeedKmh: Math.round(state.topSpeedKmh),
          samples: recordedGhost,
        });
      }
    },
  });

  // Load default seeded ghost so players can race against a ghost immediately
  api.fetchGhostSamples('seed-ghost-1').then((samples) => {
    sim.activeGhostSamples = samples;
  });

  ui = new CoastalUI(track, api, {
    onStartRace(mode: GameMode, spec: CarSpec) {
      audio.unlock();
      // PLAY default: All 11 upgrades on (drawer can change them live after).
      settings.upgrades = { ...ALL_UPGRADES_ON };
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      ui.syncRaceSetup(mode, spec);
      drawerPaused = false;
      paused = false;
      ui.setDrawerOpen(false);
      sim.reset(mode, spec);
      screen = 'playing';
      cameraMode = 'chase';
      ui.setScreen('playing');
      ui.pushToast({
        text: mode === 'circuit' ? '3-LAP COASTAL CIRCUIT' : 'ENDLESS COASTAL HIGHWAY',
        subtext: spec === 'drift' ? 'DRIFT SPEC' : 'ARCADE-SIM',
        color: '#ffb84d',
        ttl: 2.5,
      });
    },
    onRestart() {
      audio.unlock();
      drawerPaused = false;
      paused = false;
      ui.setDrawerOpen(false);
      sim.reset(sim.mode, sim.carSpec);
      screen = 'playing';
      ui.setScreen('playing');
    },
    onChangeRaceSetup(mode: GameMode, spec: CarSpec) {
      // Drawer Race Mode / Handling change restarts the race immediately
      // with the new setup (stated in the drawer UI).
      audio.unlock();
      drawerPaused = false;
      paused = false;
      ui.setDrawerOpen(false);
      sim.reset(mode, spec);
      screen = 'playing';
      cameraMode = 'chase';
      ui.setScreen('playing');
      ui.syncRaceSetup(mode, spec);
      syncWindowState();
      ui.pushToast({
        text: mode === 'circuit' ? '3-LAP COASTAL CIRCUIT' : 'ENDLESS COASTAL HIGHWAY',
        subtext: spec === 'drift' ? 'DRIFT SPEC · RACE RESTARTED' : 'ARCADE-SIM · RACE RESTARTED',
        color: '#ffb84d',
        ttl: 2.5,
      });
    },
    onCycleCamera() {
      cameraMode = cameraMode === 'chase' ? 'cockpit' : cameraMode === 'cockpit' ? 'orbit' : 'chase';
    },
    onToggleMute() {
      audio.unlock();
      return audio.toggleMute();
    },
    onToggleUpgrade(key: UpgradeKey) {
      audio.unlock();
      settings.upgrades[key] = !settings.upgrades[key];
      audio.playUpgradeToggle(settings.upgrades[key]);
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    onSetAllUpgrades(enabled: boolean) {
      audio.unlock();
      settings.upgrades = enabled ? { ...ALL_UPGRADES_ON } : { ...BASELINE_UPGRADES };
      audio.playUpgradeToggle(enabled);
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    onStepNextUpgrade() {
      audio.unlock();
      const next = UPGRADE_LIST.find((u) => !settings.upgrades[u.key]);
      if (next) {
        settings.upgrades[next.key] = true;
        audio.playUpgradeToggle(true);
        ui.pushToast({
          text: `#${next.index} ${next.label.toUpperCase()}`,
          subtext: `${countActiveUpgrades(settings.upgrades)}/11 UPGRADES ACTIVE`,
          color: '#ffd27a',
          ttl: 2.0,
        });
      } else {
        settings.upgrades = { ...BASELINE_UPGRADES };
        audio.playUpgradeToggle(false);
      }
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    onSetTimeOfDay(tod: TimeOfDay) {
      audio.unlock();
      audio.playUpgradeToggle(true);
      applyTimeOfDay(tod);
      ui.syncGraphicsUI(settings);
    },
    onSetWetRoad(wet: boolean) {
      audio.unlock();
      settings.wetRoad = wet;
      audio.playUpgradeToggle(wet);
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
    },
    onSetQuality(q: QualityTier) {
      applyQualityTier(q);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    onSetSplitCompare(enabled: boolean, pos?: number) {
      settings.splitCompare = enabled;
      if (pos !== undefined) settings.splitPosition = pos;
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    onSelectGhost(ghostId: string) {
      void api.fetchGhostSamples(ghostId).then((samples) => {
        sim.activeGhostSamples = samples;
        sim.ghostEnabled = true;
        ui.pushToast({ text: 'GHOST LOADED', color: '#38e8ff', ttl: 1.8 });
      });
    },
    onToggleGhost(enabled: boolean) {
      sim.ghostEnabled = enabled;
      if (!enabled) ghostMesh.visible = false;
    },
    async onUploadBestGhost() {
      if (sim.recordedGhost.length < 15) {
        ui.pushToast({ text: 'COMPLETE A LAP FIRST', color: '#ff6666', ttl: 2.0 });
        return;
      }
      const ok = await api.uploadGhost({
        circuit: sim.mode,
        carSpec: sim.carSpec,
        lapTimeMs: sim.state.bestLapMs ?? Math.round(sim.state.lapTimeMs),
        driftScore: Math.round(sim.state.driftScore),
        topSpeedKmh: Math.round(sim.state.topSpeedKmh),
        samples: sim.recordedGhost,
      });
      ui.pushToast({
        text: ok ? 'GHOST UPLOADED!' : 'SAVED LOCALLY',
        color: '#38e8ff',
        ttl: 2.0,
      });
    },
    onApplyPreset(presetSettings: GraphicsSettings) {
      audio.unlock();
      settings.upgrades = { ...presetSettings.upgrades };
      settings.wetRoad = presetSettings.wetRoad;
      settings.splitCompare = presetSettings.splitCompare;
      settings.splitPosition = presetSettings.splitPosition;
      applyTimeOfDay(presetSettings.timeOfDay);
      applyQualityTier(presetSettings.quality);
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
    },
    onDrawerOpenChange(open: boolean) {
      // GFX/MENU pauses the race (sim + lap timer); closing resumes with no
      // time jump because the physics accumulator is drained while paused.
      drawerPaused = open && screen === 'playing';
      if (open) keys.clear();
    },
  });

  applyTimeOfDay('golden');
  // Restore saved quality (Auto default) and apply its render scale now,
  // before first frame — no maxed-out first seconds on weak devices.
  try {
    const savedQ = localStorage.getItem('coastal_drive_quality');
    if (savedQ === 'low' || savedQ === 'medium' || savedQ === 'high' || savedQ === 'ultra' || savedQ === 'auto') {
      settings.quality = savedQ;
    }
  } catch { /* private mode */ }
  applyQualityTier(settings.quality);
  applyGraphicsState(false);
  ui.syncGraphicsUI(settings);
  ui.syncRaceSetup(sim.mode, sim.carSpec);

  // 6. Keyboard & Hardware Gamepad Input
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    keys.add(e.code);
    audio.unlock();

    if (e.code === 'KeyC' && screen === 'playing') {
      cameraMode = cameraMode === 'chase' ? 'cockpit' : cameraMode === 'cockpit' ? 'orbit' : 'chase';
    } else if (e.code === 'KeyR' && screen === 'playing') {
      sim.reset(sim.mode, sim.carSpec);
    } else if (e.code === 'KeyM') {
      const muted = audio.toggleMute();
      const btn = document.getElementById('btn-mute');
      if (btn) btn.textContent = muted ? 'MUTE: ON' : 'SFX';
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  const inputState: InputState = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
  function readInput(): InputState {
    let throttle = keys.has('KeyW') || keys.has('ArrowUp') || ui.touch.gas ? 1 : 0;
    let brake = keys.has('KeyS') || keys.has('ArrowDown') || ui.touch.brake ? 1 : 0;
    let steer = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft') || ui.touch.left) steer -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || ui.touch.right) steer += 1;
    let handbrake = keys.has('Space') || ui.touch.drift;
    let nitro = keys.has('ShiftLeft') || keys.has('ShiftRight') || ui.touch.nitro;

    // Hardware Gamepad support
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      const ax0 = pad.axes[0] ?? 0;
      if (Math.abs(ax0) > 0.12) steer = THREE.MathUtils.clamp(ax0, -1, 1);
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      if (rt > 0.1) throttle = Math.max(throttle, rt);
      if (lt > 0.1) brake = Math.max(brake, lt);
      if (pad.buttons[0]?.pressed) handbrake = true;
      if (pad.buttons[1]?.pressed || pad.buttons[5]?.pressed) nitro = true;
    }

    inputState.throttle = throttle;
    inputState.brake = brake;
    inputState.steer = steer;
    inputState.handbrake = handbrake;
    inputState.nitro = nitro;
    return inputState;
  }

  // 7. Camera Controller (Offset Low Chase Cam, Hood/Cockpit Cam, Cinematic Orbit)
  const camPosSmooth = new THREE.Vector3();
  const camTargetSmooth = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const sunWorldPos = new THREE.Vector3();
  const sunNdc = new THREE.Vector3();
  const sunScreen = new THREE.Vector2(0.5, 0.72);
  const ghostPos = new THREE.Vector3();
  let camInitialized = false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let lastCamModeKey = '';

  function updateCamera(dt: number, elapsed: number) {
    const s = sim.state;
    const fwdX = Math.sin(s.yaw);
    const fwdZ = Math.cos(s.yaw);
    const rightX = Math.cos(s.yaw);
    const rightZ = -Math.sin(s.yaw);

    if (screen === 'title') {
      // Fixed hero framing: front three-quarter from the ocean side, car
      // centred between the title (top) and PLAY button (bottom), cliff
      // behind it. Only a very slow, tiny drift — framing never wanders.
      // Rear three-quarter from the cliff side: car + wing + brake bar in
      // frame, road and ocean bay ahead of it, start arch behind camera.
      const drift = Math.sin(elapsed * 0.07) * 0.35;
      desiredCamPos.set(
        s.pos.x - fwdX * 7.4 - rightX * (4.6 + drift),
        s.pos.y + 2.4,
        s.pos.z - fwdZ * 7.4 - rightZ * (4.6 + drift)
      );
      desiredTarget.set(s.pos.x + fwdX * 1.2, s.pos.y + 0.72, s.pos.z + fwdZ * 1.2);
      camera.fov = THREE.MathUtils.lerp(camera.fov, 50, Math.min(1, dt * 4));
      camera.updateProjectionMatrix();
    } else if (cameraMode === 'orbit') {
      // Cinematic golden-hour orbit framing the sculpted sports car + ocean bay
      const angle = elapsed * 0.24 + 0.6;
      const dist = 7.4;
      desiredCamPos.set(
        s.pos.x + Math.cos(angle) * dist,
        s.pos.y + 2.35 + Math.sin(elapsed * 0.4) * 0.25,
        s.pos.z + Math.sin(angle) * dist
      );
      desiredTarget.set(s.pos.x, s.pos.y + 0.85, s.pos.z);
      camera.fov = THREE.MathUtils.lerp(camera.fov, 54, Math.min(1, dt * 4));
      camera.updateProjectionMatrix();
    } else if (cameraMode === 'cockpit') {
      // Driver-eye cockpit cam: eye behind the animated steering wheel
      // (wheel local x=-0.34, z=0.30), looking over dash + hood panel.
      // The solid body/glass shells are hidden in this mode (setCockpitView)
      // so no bodywork can block the view.
      // Eye higher + further back so road + hood + wheel share the frame
      // (wheel/dash occupy only the bottom ~third, not the bottom half).
      desiredCamPos.set(
        s.pos.x - rightX * 0.34 - fwdX * 0.62,
        s.pos.y + 1.24,
        s.pos.z - rightZ * 0.34 - fwdZ * 0.62
      );
      desiredTarget.set(
        s.pos.x - rightX * 0.12 + fwdX * 22,
        s.pos.y + 0.98,
        s.pos.z - rightZ * 0.12 + fwdZ * 22
      );
      const targetFov = 62 + (s.speedKmh / 320) * 14 + (s.isNitro ? 6 : 0);
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6));
      camera.updateProjectionMatrix();
    } else {
      // Offset low chase cam with speed FOV kick, drift lateral sway & micro-shake
      const speedNorm = THREE.MathUtils.clamp(s.speedKmh / 290, 0, 1);
      const chaseDist = 6.7 + speedNorm * 0.95 + (s.isNitro ? 0.55 : 0);
      const chaseHeight = 2.32 - speedNorm * 0.16;
      const driftSway = -s.steerAngle * 1.45;

      // Slight constant lateral offset: rear three-quarter view so the
      // outboard wheels/rims and contact shadow read clearly.
      desiredCamPos.set(
        s.pos.x - fwdX * chaseDist + rightX * (driftSway + 1.05),
        s.pos.y + chaseHeight,
        s.pos.z - fwdZ * chaseDist + rightZ * (driftSway + 1.05)
      );
      desiredTarget.set(
        s.pos.x + fwdX * 9.5,
        s.pos.y + 0.95,
        s.pos.z + fwdZ * 9.5
      );

      const targetFov = 60 + speedNorm * 16 + (s.isNitro ? 7 : 0);
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 5.5));
      camera.updateProjectionMatrix();
    }

    // Snap (no swoop through bodywork) whenever the camera mode changes.
    const modeKey = screen === 'title' ? 'title' : cameraMode;
    if (!camInitialized || modeKey !== lastCamModeKey) {
      camPosSmooth.copy(desiredCamPos);
      camTargetSmooth.copy(desiredTarget);
      camInitialized = true;
      lastCamModeKey = modeKey;
      carRig.setCockpitView(screen === 'playing' && cameraMode === 'cockpit');
      const wantNear = cameraMode === 'cockpit' && screen === 'playing' ? 0.05 : 0.25;
      if (camera.near !== wantNear) {
        camera.near = wantNear;
        camera.updateProjectionMatrix();
      }
    } else {
      const followRate = cameraMode === 'cockpit' ? 28 : 9.5;
      camPosSmooth.lerp(desiredCamPos, Math.min(1, dt * followRate));
      camTargetSmooth.lerp(desiredTarget, Math.min(1, dt * (followRate + 2)));
    }

    // High-speed & guardrail micro-shake
    shakeIntensity = Math.max(0, shakeIntensity - dt * 2.5);
    const speedShake = screen === 'playing' && s.speedKmh > 180 ? ((s.speedKmh - 180) / 140) * 0.035 : 0;
    const totalShake = reducedMotion ? 0 : shakeIntensity + speedShake;
    camera.position.copy(camPosSmooth);
    if (totalShake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * totalShake;
      camera.position.y += (Math.random() - 0.5) * totalShake;
    }
    camera.lookAt(camTargetSmooth);
  }

  // Sync car mesh & sun shadow frustum
  function syncSceneFromSim(dt: number, elapsed: number) {
    const s = sim.state;
    carRig.root.position.copy(s.pos);
    carRig.root.rotation.set(0, s.yaw, 0);
    carRig.updateVisuals({
      dt,
      time: elapsed,
      steerAngle: s.steerAngle,
      wheelSpin: s.wheelSpin,
      pitch: s.pitch,
      roll: s.roll,
      isBraking: s.isBraking,
      isNitro: s.isNitro,
      headlightBoost: (currentHeadlightBoost + (s.inTunnel ? 1.4 : 0)) * (cameraMode === 'cockpit' && screen === 'playing' ? 0.22 : 1),
    });

    // Follow player tightly with shadow frustum
    const sunDir = atmosphere.skyUniforms.uSunDir.value;
    sunLight.position.copy(s.pos).addScaledVector(sunDir, 68);
    sunLight.target.position.copy(s.pos);
    sunLight.target.updateMatrixWorld();
    sunLightFar.position.copy(s.pos).addScaledVector(sunDir, 120);
    sunLightFar.target.position.copy(s.pos);
    sunLightFar.target.updateMatrixWorld();

    // Ghost replay car playback
    const ghostSample = sim.sampleGhostAt(s.lapTimeMs / 1000, ghostPos);
    ghostMesh.visible = screen === 'playing' && ghostSample.visible && ghostPos.distanceTo(s.pos) > 6;
    if (ghostMesh.visible) {
      ghostMesh.position.copy(ghostPos);
      ghostMesh.rotation.set(ghostSample.pitch, ghostSample.yaw, ghostSample.roll);
    }
  }

  // 8. WebGL2 Shader Warm-Up behind start gate — with a hard timeout so a
  // slow/software WebGL device can never sit forever on "WARMING SHADERS...".
  // If warm-up wins the race we also render one frame; if it times out the
  // remaining shaders simply compile on the first real frames instead.
  await setLoadProgress(90);
  syncSceneFromSim(0.016, 0);
  updateCamera(0.016, 0);
  try {
    const warmed = await Promise.race([
      renderer.compileAsync(scene, camera).then(() => true),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2500)),
    ]);
    if (warmed) postfx.composer.render();
  } catch {
    // Fallback if software WebGL skips parallel compile
  }
  ui.setReady();
  ui.setScreen('title');

  // 9. Resize handling
  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    postfx.setSize(w, h, currentPostScale);
    ui.setScreen(screen);
  };
  window.addEventListener('resize', onResize);

  // 10. Expose deterministic window.game handle for playtests & inspection
  const gameHandle = {
    state: {
      screen: 'title' as 'title' | 'playing' | 'gameover',
      score: 0,
      lives: 3,
      mode: sim.mode,
      carSpec: sim.carSpec,
      cameraMode: cameraMode as CameraMode,
      paused: false,
      fps: 60,
      autoTier: 0,
      quality: settings.quality as QualityTier,
      perf: { drawCalls: 0, triangles: 0, pixelRatio: 1, canvasW: 0, canvasH: 0, frameMs: 0, frames: 0 },
      lapTimeMs: 0,
      activeUpgrades: 0,
      player: {
        x: sim.state.pos.x,
        y: sim.state.pos.y,
        z: sim.state.pos.z,
        speedKmh: 0,
        gear: 1,
        lap: 1,
        driftScore: 0,
        nitro: 100,
      },
    },
    settings,
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = 1 / 60;
      const testInput: InputState =
        screen === 'playing'
          ? { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }
          : { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
      for (let i = 0; i < steps; i++) {
        sim.advanceTimers(dt, screen === 'playing');
        sim.step(dt, testInput, settings.upgrades.volumetricSmoke, screen === 'playing');
      }
      syncSceneFromSim(dt, elapsedTotal);
      updateCamera(dt, elapsedTotal);
      syncWindowState();
    },
    startRace(mode: GameMode = 'circuit', spec: CarSpec = 'arcade') {
      sim.reset(mode, spec);
      ui.syncRaceSetup(mode, spec);
      syncWindowState();
      screen = 'playing';
      cameraMode = 'chase';
      ui.setScreen('playing');
      syncWindowState();
    },
    restart() {
      sim.reset(sim.mode, sim.carSpec);
      screen = 'playing';
      ui.setScreen('playing');
      syncWindowState();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    setAllUpgrades(enabled: boolean) {
      settings.upgrades = enabled ? { ...ALL_UPGRADES_ON } : { ...BASELINE_UPGRADES };
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    stepNextUpgrade() {
      const next = UPGRADE_LIST.find((u) => !settings.upgrades[u.key]);
      if (next) settings.upgrades[next.key] = true;
      else settings.upgrades = { ...BASELINE_UPGRADES };
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    toggleUpgrade(key: UpgradeKey) {
      settings.upgrades[key] = !settings.upgrades[key];
      applyGraphicsState(false);
      ui.syncGraphicsUI(settings);
      syncWindowState();
    },
    setSplitCompare(enabled: boolean, pos?: number) {
      settings.splitCompare = enabled;
      if (pos !== undefined) settings.splitPosition = pos;
      ui.syncGraphicsUI(settings);
    },
    cycleCamera() {
      cameraMode = cameraMode === 'chase' ? 'cockpit' : cameraMode === 'cockpit' ? 'orbit' : 'chase';
      syncWindowState();
    },
    setDrawerOpen(open: boolean) {
      ui.setDrawerOpen(open);
      syncWindowState();
    },
  };
  window.game = gameHandle;

  function syncWindowState() {
    const s = sim.state;
    gameHandle.state.screen = screen;
    gameHandle.state.score = Math.round(s.driftScore + s.topSpeedKmh);
    gameHandle.state.mode = sim.mode;
    gameHandle.state.carSpec = sim.carSpec;
    gameHandle.state.cameraMode = cameraMode;
    gameHandle.state.paused = paused || drawerPaused;
    gameHandle.state.autoTier = autoTier;
    gameHandle.state.quality = settings.quality;
    gameHandle.state.lapTimeMs = Math.round(s.lapTimeMs);
    gameHandle.state.fps = Math.round(smoothedFps);
    gameHandle.state.perf.drawCalls = renderer.info.render.calls;
    gameHandle.state.perf.triangles = renderer.info.render.triangles;
    gameHandle.state.perf.pixelRatio = renderer.getPixelRatio();
    gameHandle.state.perf.canvasW = renderer.domElement.width;
    gameHandle.state.perf.canvasH = renderer.domElement.height;
    gameHandle.state.perf.frameMs = Number(frameMsEma.toFixed(2));
    gameHandle.state.perf.frames = frameCounter;
    gameHandle.state.activeUpgrades = countActiveUpgrades(settings.upgrades);
    gameHandle.state.player.x = Number(s.pos.x.toFixed(2));
    gameHandle.state.player.y = Number(s.pos.y.toFixed(2));
    gameHandle.state.player.z = Number(s.pos.z.toFixed(2));
    gameHandle.state.player.speedKmh = Math.round(s.speedKmh);
    gameHandle.state.player.gear = s.gear;
    gameHandle.state.player.lap = s.lap;
    gameHandle.state.player.driftScore = Math.round(s.driftScore);
    gameHandle.state.player.nitro = Math.round(s.nitro);
  }

  // 11. Main Animation Loop (wall-clock dt + fixed 60 Hz physics accumulator)
  // Wall-clock performance.now(), not the rAF timestamp: lap timers must
  // track real elapsed time even when frames are slow/throttled.
  let lastNowMs = -1;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lastNowMs = -1; // hidden time never counts
  });
  const cubeCamPos = new THREE.Vector3();
  let physicsAccum = 0;
  let elapsedTotal = 0;
  let frameCounter = 0;
  let smoothedFps = 60;
  let frameMsEma = 16.7;

  function animate() {
    requestAnimationFrame(animate);
    renderer.info.reset();
    const nowMs = performance.now();
    const rawDt = lastNowMs < 0 ? 1 / 60 : Math.max(0, (nowMs - lastNowMs) / 1000);
    lastNowMs = nowMs;
    // Real elapsed time drives the lap timer; a generous 5 s cap only
    // guards extreme hitches (tab-hide resets the clock below, so hiding
    // the tab never adds lap time). Physics substeps are capped separately.
    const realDt = Math.min(rawDt, 5.0);
    const dt = Math.min(rawDt, 0.1); // visuals/camera smoothing step
    if (drawerPaused && frameCounter % 2 === 1) {
      // GFX drawer open: render at half rate (preview still live, GPU rests)
      syncWindowState();
      return;
    }
    if (paused || drawerPaused) {
      // Frozen race: no sim step, no lap-timer advance, accumulator drained
      // so resume has no time jump. Still render so GFX toggles / split
      // slider preview live behind the drawer.
      physicsAccum = 0;
      frameCounter++;
      syncSceneFromSim(0, elapsedTotal);
      updateCamera(0.016, elapsedTotal);
      postfx.updateUniforms({
        time: elapsedTotal,
        speedNorm: THREE.MathUtils.clamp(sim.state.speedKmh / 290, 0, 1),
        sunScreenPos: sunScreen,
        sunVisible: 1,
        settings,
      });
      postfx.render(renderer, scene, camera, settings, (isBaseline) => {
        applyGraphicsState(isBaseline);
      });
      if (screen === 'playing') {
        ui.updateHud({
          dt: Math.min(rawDt, 0.1), // toasts expire even while race paused
          state: sim.state,
          fps: smoothedFps,
          cameraMode,
          aiCars,
          ghostPos: ghostMesh.visible ? ghostPos : null,
        });
      }
      syncWindowState();
      return;
    }

    elapsedTotal += realDt;
    frameCounter++;
    if (rawDt > 0.0001) {
      smoothedFps = THREE.MathUtils.lerp(smoothedFps, Math.min(120, 1 / rawDt), 0.08);
      frameMsEma = frameMsEma * 0.92 + Math.min(rawDt * 1000, 250) * 0.08;
    }
    updateAutoScaler(rawDt, elapsedTotal);

    const input = readInput();
    // Lap/total timers = real elapsed time, even if physics cannot catch up.
    sim.advanceTimers(realDt, screen === 'playing');
    physicsAccum += realDt;
    const fixedDt = 1 / 60;
    let substeps = 0;
    while (physicsAccum >= fixedDt && substeps < 8) {
      sim.step(fixedDt, input, settings.upgrades.volumetricSmoke, screen === 'playing');
      physicsAccum -= fixedDt;
      substeps++;
    }
    // Drop un-catchable physics backlog (spiral-of-death guard). The timer
    // above already counted this real time, so no slow-motion lap times.
    if (physicsAccum >= fixedDt) physicsAccum = 0;

    syncSceneFromSim(dt, elapsedTotal);
    updateCamera(dt, elapsedTotal);

    ocean.update(elapsedTotal);
    atmosphere.update(elapsedTotal, dt, camera.position);
    props.update(elapsedTotal);
    vfx.update(dt, camera, settings.upgrades.volumetricSmoke);

    // Update Upgrade #3 CubeCamera reflections (throttled; AUTO low tier
    // stretches the interval, lowest tier turns it off entirely)
    if (settings.upgrades.dynamicReflections && cubeEvery > 0 && frameCounter % cubeEvery === 0 &&
        (sim.state.speedKmh > 4 || screen === 'title' || frameCounter % (cubeEvery * 8) === 0)) {
      carRig.root.visible = false;
      cubeCamPos.set(sim.state.pos.x, sim.state.pos.y + 1.15, sim.state.pos.z);
      carRig.cubeCamera.position.copy(cubeCamPos);
      carRig.cubeCamera.update(renderer, scene);
      carRig.root.visible = true;
    }

    // Project Sun position to screen-space UV for Upgrade #10 God Rays
    sunWorldPos
      .copy(camera.position)
      .addScaledVector(atmosphere.skyUniforms.uSunDir.value, 900);
    sunNdc.copy(sunWorldPos).project(camera);
    const sunInFront = sunNdc.z < 1.0 ? 1.0 : 0.0;
    sunScreen.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);

    postfx.updateUniforms({
      time: elapsedTotal,
      speedNorm: THREE.MathUtils.clamp(sim.state.speedKmh / 290, 0, 1),
      sunScreenPos: sunScreen,
      sunVisible: sunInFront,
      settings,
    });

    postfx.render(renderer, scene, camera, settings, (isBaseline) => {
      applyGraphicsState(isBaseline);
    });

    audio.update({
      playing: screen === 'playing',
      rpm: sim.state.rpm,
      speedKmh: sim.state.speedKmh,
      slipAngle: sim.state.slipAngle,
      isNitro: sim.state.isNitro,
      scrapeIntensity: sim.state.scrapeIntensity,
      dt,
    });

    if (screen === 'playing') {
      ui.updateHud({
        dt,
        state: sim.state,
        fps: smoothedFps,
        cameraMode,
        aiCars,
        ghostPos: ghostMesh.visible ? ghostPos : null,
      });
    }

    syncWindowState();
  }

  requestAnimationFrame(animate);
}

void bootstrap().catch((err: unknown) => {
  // Never leave the player staring at "WARMING SHADERS..." after a load error.
  console.error('Coastal Drive failed to start:', err);
  const btn = document.getElementById('btn-start') as HTMLButtonElement | null;
  if (btn) {
    btn.removeAttribute('disabled');
    btn.dataset.gate = 'error';
    btn.textContent = 'LOAD ERROR — TAP TO RETRY';
    btn.addEventListener('click', () => window.location.reload(), { once: true });
  }
});
