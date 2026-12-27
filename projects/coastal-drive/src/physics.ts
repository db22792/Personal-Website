import * as THREE from 'three';
import type { CoastalTrack } from './track';
import type { CoastalVfx } from './vfx';
import type {
  AiCarEntity,
  CarSpec,
  CarState,
  GameMode,
  GhostSample,
  InputState,
  ToastEvent,
} from './types';

export interface PhysicsCallbacks {
  onGearShift?: (newGear: number, upshift: boolean) => void;
  onNitroRelease?: () => void;
  onGuardrailHit?: (intensity: number) => void;
  onToast?: (toast: ToastEvent) => void;
  onLapComplete?: (lap: number, lapTimeMs: number, bestLapMs: number) => void;
  onRaceFinish?: (state: CarState, recordedGhost: GhostSample[]) => void;
}

export class DrivingSimulation {
  public state: CarState;
  public mode: GameMode = 'circuit';
  public carSpec: CarSpec = 'arcade';
  public aiCars: AiCarEntity[] = [];
  public recordedGhost: GhostSample[] = [];
  public activeGhostSamples: GhostSample[] = [];
  public ghostEnabled = true;

  private track: CoastalTrack;
  private vfx: CoastalVfx;
  private cb: PhysicsCallbacks;
  private ghostRecordAccum = 0;
  private lastTrackT = 0;
  private lastSector = 0;
  private wasNitro = false;
  private driftGraceTimer = 0;
  private skidAccum = 0;
  private smokeAccum = 0;

  // Reusable scratch vectors (zero per-frame GC spikes)
  private readonly fwd = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly normalTmp = new THREE.Vector3();

  constructor(
    track: CoastalTrack,
    vfx: CoastalVfx,
    aiCars: AiCarEntity[],
    cb: PhysicsCallbacks = {}
  ) {
    this.track = track;
    this.vfx = vfx;
    this.aiCars = aiCars;
    this.cb = cb;
    this.state = this.createInitialState();
    this.reset(this.mode, this.carSpec);
  }

  private createInitialState(): CarState {
    const start = this.track.sampleAtS(8);
    const yaw = Math.atan2(start.tangent.x, start.tangent.z);
    return {
      pos: start.pos.clone().addScaledVector(start.up, 0.05),
      vel: new THREE.Vector3(),
      yaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      speedKmh: 0,
      rpm: 1050,
      gear: 1,
      steerAngle: 0,
      wheelSpin: 0,
      slipAngle: 0,
      isDrifting: false,
      isBraking: false,
      isNitro: false,
      nitro: 100,
      trackS: 8,
      lateral: 0,
      lap: 1,
      totalLaps: 3,
      lapTimeMs: 0,
      bestLapMs: null,
      totalTimeMs: 0,
      sectorTimes: [null, null, null],
      driftScore: 0,
      activeDriftPoints: 0,
      driftCombo: 1,
      topSpeedKmh: 0,
      nearMisses: 0,
      finished: false,
      scrapeIntensity: 0,
      inTunnel: false,
    };
  }

  public reset(mode: GameMode, spec: CarSpec): void {
    this.mode = mode;
    this.carSpec = spec;
    const start = this.track.sampleAtS(8);
    const yaw = Math.atan2(start.tangent.x, start.tangent.z);
    const s = this.state;
    s.pos.copy(start.pos).addScaledVector(start.up, 0.05);
    s.vel.set(0, 0, 0);
    s.yaw = yaw;
    s.pitch = 0;
    s.roll = 0;
    s.speed = 0;
    s.speedKmh = 0;
    s.rpm = 1050;
    s.gear = 1;
    s.steerAngle = 0;
    s.wheelSpin = 0;
    s.slipAngle = 0;
    s.isDrifting = false;
    s.isBraking = false;
    s.isNitro = false;
    s.nitro = 100;
    s.trackS = 8;
    s.lateral = 0;
    s.lap = 1;
    s.totalLaps = mode === 'circuit' ? 3 : 999;
    s.lapTimeMs = 0;
    s.bestLapMs = null;
    s.totalTimeMs = 0;
    s.sectorTimes = [null, null, null];
    s.driftScore = 0;
    s.activeDriftPoints = 0;
    s.driftCombo = 1;
    s.topSpeedKmh = 0;
    s.nearMisses = 0;
    s.finished = false;
    s.scrapeIntensity = 0;
    s.inTunnel = false;

    this.lastTrackT = start.t;
    this.lastSector = 0;
    this.recordedGhost = [];
    this.ghostRecordAccum = 0;
    this.driftGraceTimer = 0;
    this.wasNitro = false;
    this.vfx.reset();

    // Place AI cars spread around the coastal circuit
    const laneChoices = [-3.2, 3.2, -2.8, 3.0, -3.1, 2.9];
    for (let i = 0; i < this.aiCars.length; i++) {
      const ai = this.aiCars[i];
      ai.s = (120 + i * (this.track.length / this.aiCars.length)) % this.track.length;
      ai.laneOffset = laneChoices[i % laneChoices.length];
      ai.speed = ai.baseSpeed;
      ai.nearMissCooldown = 0;
      const sp = this.track.sampleAtS(ai.s);
      ai.pos.copy(sp.pos).addScaledVector(sp.right, ai.laneOffset);
      ai.yaw = Math.atan2(sp.tangent.x, sp.tangent.z);
    }
  }

  /**
   * Advance lap/total timers by REAL elapsed time. Called once per rendered
   * frame with the true frame dt (not the capped physics dt), so a slow
   * device never runs the lap timer in slow motion even when physics
   * substeps are capped and cannot fully catch up.
   */
  public advanceTimers(realDt: number, playing: boolean): void {
    if (!playing || this.state.finished) return;
    const dtMs = Math.max(0, realDt) * 1000;
    this.state.lapTimeMs += dtMs;
    this.state.totalTimeMs += dtMs;
  }

  public step(dt: number, input: InputState, smokeEnabled: boolean, playing: boolean): void {
    const s = this.state;

    // Always advance AI traffic so the world feels alive on title screen too
    this.updateAiTraffic(dt, playing);

    if (!playing || s.finished) {
      s.scrapeIntensity = Math.max(0, s.scrapeIntensity - dt * 4);
      return;
    }

    const isDriftSpec = this.carSpec === 'drift';

    // Car forward & right unit vectors on XZ plane
    this.fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    this.right.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));

    const vForward = s.vel.dot(this.fwd);
    const vLateral = s.vel.dot(this.right);
    const absSpeed = Math.abs(vForward);

    // Speed-sensitive steering (crisp at low speed, stable & planted at high speed)
    const speedFactor = THREE.MathUtils.clamp(absSpeed / 65, 0, 1);
    const maxSteer = THREE.MathUtils.lerp(0.56, 0.21, speedFactor * 0.85);
    const targetSteer = -input.steer * maxSteer;
    s.steerAngle = THREE.MathUtils.lerp(s.steerAngle, targetSteer, Math.min(1, dt * 11));

    // Nitro boost
    const wantsNitro = input.nitro && s.nitro > 1.5 && input.throttle > 0.1;
    s.isNitro = wantsNitro;
    if (wantsNitro) {
      s.nitro = Math.max(0, s.nitro - dt * 26);
    } else {
      s.nitro = Math.min(100, s.nitro + dt * 2.2);
      if (this.wasNitro) {
        this.cb.onNitroRelease?.();
      }
    }
    this.wasNitro = wantsNitro;

    // Longitudinal acceleration, braking & reverse
    const maxSpeed = isDriftSpec ? 76 : 82; // ~275–295 km/h normal, ~335 km/h with nitro
    const topSpeed = wantsNitro ? maxSpeed * 1.18 : maxSpeed;
    const engineAccel = (isDriftSpec ? 27.5 : 29.5) * (wantsNitro ? 1.55 : 1.0);
    const brakeForce = 44.0;

    let accel = 0;
    s.isBraking = false;
    if (input.throttle > 0) {
      const powerBand = 1.0 - Math.pow(THREE.MathUtils.clamp(vForward / topSpeed, 0, 1), 1.85);
      accel += input.throttle * engineAccel * Math.max(0.08, powerBand);
    }
    if (input.brake > 0) {
      if (vForward > 1.5) {
        accel -= input.brake * brakeForce;
        s.isBraking = true;
      } else {
        accel -= input.brake * 16.0; // Reverse
        s.isBraking = true;
      }
    }

    // Aerodynamic drag & rolling resistance
    const drag = -vForward * Math.abs(vForward) * 0.0028 - vForward * 0.18;
    const newVForward = THREE.MathUtils.clamp(vForward + (accel + drag) * dt, -20, topSpeed);

    // Lateral grip & handbrake drift physics with natural counter-steer feel
    const handbrakeDrift = input.handbrake && absSpeed > 14;
    const baseGrip = isDriftSpec ? 5.2 : 7.8;
    const lateralGrip = handbrakeDrift ? (isDriftSpec ? 1.55 : 2.1) : baseGrip;

    // Yaw rate from steering + drift slip boost
    const steerSign = vForward >= -0.5 ? 1 : -1;
    const turnAuthority = THREE.MathUtils.clamp(absSpeed / 8.5, 0, 1);
    const driftTurnBoost = handbrakeDrift ? (isDriftSpec ? 1.55 : 1.38) : 1.0;
    const yawRate = s.steerAngle * 3.15 * turnAuthority * steerSign * driftTurnBoost;
    s.yaw += yawRate * dt;

    // Recompute basis after yaw update
    this.fwd.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    this.right.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));

    // Lateral velocity decays according to tire grip (lower grip = sweeping drift slide)
    let newVLateral = vLateral * Math.exp(-lateralGrip * dt);
    if (handbrakeDrift) {
      // Kick tail out smoothly into the turn
      newVLateral += -s.steerAngle * absSpeed * (isDriftSpec ? 0.42 : 0.32) * dt;
    }

    // Reconstruct world velocity
    s.vel.set(0, 0, 0)
      .addScaledVector(this.fwd, newVForward)
      .addScaledVector(this.right, newVLateral);

    // Advance position
    s.pos.addScaledVector(s.vel, dt);

    // Project onto coastal spline for road elevation, banking & guardrail collision
    const proj = this.track.projectPoint(s.pos, s.trackS);
    const sp = proj.sample;
    s.trackS = proj.s;
    s.lateral = proj.lateral;
    s.inTunnel = sp.isTunnel;

    // Snap car height cleanly onto banked road surface
    const surfaceHeight = sp.pos.y + sp.right.y * proj.lateral;
    s.pos.y = surfaceHeight + 0.04;

    // Guardrail collision & metallic spark deflection
    const wallLimit = sp.roadHalfWidth + 0.65;
    s.scrapeIntensity = Math.max(0, s.scrapeIntensity - dt * 5);
    if (Math.abs(proj.lateral) > wallLimit) {
      const side = Math.sign(proj.lateral);
      const excess = Math.abs(proj.lateral) - wallLimit;
      // Push back inside guardrail
      s.pos.addScaledVector(sp.right, -side * excess);
      s.lateral = side * wallLimit;

      // Remove outward velocity component + mild friction scrub
      const outwardVel = s.vel.dot(sp.right) * side;
      if (outwardVel > 0) {
        s.vel.addScaledVector(sp.right, -side * outwardVel * 1.18);
        s.vel.multiplyScalar(0.94);
        const impact = THREE.MathUtils.clamp(outwardVel / 18 + absSpeed / 95, 0.2, 1.0);
        s.scrapeIntensity = impact;
        this.normalTmp.copy(sp.right).multiplyScalar(-side);
        this.tmpA.copy(s.pos).addScaledVector(sp.right, side * 0.95);
        this.tmpA.y += 0.55;
        this.vfx.emitSparks(this.tmpA, this.normalTmp, Math.ceil(impact * 8));
        this.cb.onGuardrailHit?.(impact);
      }
    }

    // Compute telemetry
    s.speed = s.vel.length();
    s.speedKmh = s.speed * 3.6;
    if (s.speedKmh > s.topSpeedKmh) s.topSpeedKmh = s.speedKmh;
    s.wheelSpin += (newVForward / 0.36) * dt;

    // Slip angle & Drift scoring (x1–x5 combo)
    s.slipAngle = absSpeed > 6 ? Math.atan2(Math.abs(newVLateral), Math.abs(newVForward) + 0.1) : 0;
    const activelyDrifting = s.slipAngle > 0.19 && s.speedKmh > 48;
    s.isDrifting = activelyDrifting;

    if (activelyDrifting) {
      this.driftGraceTimer = 1.35;
      const pts = (s.slipAngle * 140 + s.speedKmh * 0.6) * dt * s.driftCombo;
      s.activeDriftPoints += pts;
      s.driftCombo = Math.min(5, 1 + Math.floor(s.activeDriftPoints / 420));
      // Drifting refills nitro!
      s.nitro = Math.min(100, s.nitro + dt * 9.5);
    } else if (this.driftGraceTimer > 0) {
      this.driftGraceTimer -= dt;
      if (this.driftGraceTimer <= 0 && s.activeDriftPoints > 0) {
        const banked = Math.round(s.activeDriftPoints);
        s.driftScore += banked;
        if (banked >= 150) {
          this.cb.onToast?.({
            text: `DRIFT BANKED +${banked.toLocaleString()}`,
            subtext: `x${s.driftCombo} COMBO`,
            color: '#ffb84d',
            ttl: 2.0,
          });
        }
        s.activeDriftPoints = 0;
        s.driftCombo = 1;
      }
    }

    // Skidmarks & Volumetric Smoke emission during drifts or hard braking
    const tireSlip = activelyDrifting ? THREE.MathUtils.clamp(s.slipAngle * 2.2, 0.25, 1) : 0;
    if (tireSlip > 0.15) {
      this.skidAccum += dt;
      this.smokeAccum += dt;
      // Rear tire world positions
      this.tmpA
        .copy(s.pos)
        .addScaledVector(this.fwd, -1.36)
        .addScaledVector(this.right, -0.92);
      this.tmpB
        .copy(s.pos)
        .addScaledVector(this.fwd, -1.36)
        .addScaledVector(this.right, 0.92);

      if (this.skidAccum >= 0.025) {
        this.skidAccum = 0;
        this.vfx.emitSkidmark(this.tmpA, this.tmpB, this.fwd, sp.up, tireSlip);
      }
      if (this.smokeAccum >= 0.032) {
        this.smokeAccum = 0;
        this.vfx.emitSmoke(this.tmpA, s.vel, tireSlip, smokeEnabled);
        this.vfx.emitSmoke(this.tmpB, s.vel, tireSlip, smokeEnabled);
      }
    }

    // 6-Speed Gearbox & RPM simulation
    const prevGear = s.gear;
    const gearMaxKmh = [0, 62, 108, 156, 206, 258, 345];
    if (newVForward < -1.0) {
      s.gear = -1;
      s.rpm = 1600 + Math.min(5200, Math.abs(s.speedKmh) * 85);
    } else {
      let g = 1;
      for (let i = 1; i <= 6; i++) {
        if (s.speedKmh > gearMaxKmh[i] * 0.96 && i < 6) g = i + 1;
      }
      s.gear = g;
      const gMin = gearMaxKmh[g - 1] * 0.72;
      const gMax = gearMaxKmh[g];
      const ratio = THREE.MathUtils.clamp((s.speedKmh - gMin) / (gMax - gMin), 0, 1);
      const targetRpm = 1400 + ratio * 6900 + (wantsNitro ? 450 : 0);
      s.rpm = THREE.MathUtils.lerp(s.rpm, Math.min(8400, targetRpm), Math.min(1, dt * 12));
    }
    if (prevGear !== s.gear && prevGear > 0 && s.gear > 0) {
      this.cb.onGearShift?.(s.gear, s.gear > prevGear);
    }

    // Suspension pitch (squat on throttle/nitro, dive on brake) & body roll
    const targetPitch =
      (s.isBraking ? 0.042 : 0) -
      (input.throttle > 0.2 ? (wantsNitro ? 0.042 : 0.022) : 0);
    const targetRoll = THREE.MathUtils.clamp(
      -s.steerAngle * (absSpeed / 55) * 0.24 - (newVLateral / 38) * 0.06,
      -0.11,
      0.11
    );
    s.pitch = THREE.MathUtils.lerp(s.pitch, targetPitch, Math.min(1, dt * 8));
    s.roll = THREE.MathUtils.lerp(s.roll, targetRoll, Math.min(1, dt * 8));

    // Sectors & Lap Progression (timers advance via advanceTimers(realDt)
    // once per frame, so they track wall-clock time at any frame rate)

    const curT = proj.t;
    const curSector = Math.min(2, Math.floor(curT * 3));
    if (curSector > this.lastSector) {
      s.sectorTimes[this.lastSector] = Math.round(s.lapTimeMs);
      this.lastSector = curSector;
    }

    // Detect forward crossing of start/finish line (t wraps from >0.85 to <0.15)
    if (this.lastTrackT > 0.82 && curT < 0.18) {
      const completedLapMs = Math.round(s.lapTimeMs);
      if (completedLapMs > 12000) {
        if (s.bestLapMs === null || completedLapMs < s.bestLapMs) {
          s.bestLapMs = completedLapMs;
        }
        this.cb.onLapComplete?.(s.lap, completedLapMs, s.bestLapMs);

        if (this.mode === 'circuit' && s.lap >= s.totalLaps) {
          // Bank any active drift score
          if (s.activeDriftPoints > 0) {
            s.driftScore += Math.round(s.activeDriftPoints);
            s.activeDriftPoints = 0;
          }
          s.finished = true;
          this.cb.onRaceFinish?.(s, this.recordedGhost.slice());
        } else {
          s.lap += 1;
          s.lapTimeMs = 0;
          s.sectorTimes = [null, null, null];
          this.lastSector = 0;
          // Start fresh ghost recording on new lap if first lap was completed
          if (this.mode === 'circuit') {
            this.recordedGhost = [];
          }
        }
      }
    }
    this.lastTrackT = curT;

    // Record compact ghost tuple at ~15 Hz
    this.ghostRecordAccum += dt;
    if (this.ghostRecordAccum >= 1 / 15 && this.recordedGhost.length < 3600) {
      this.ghostRecordAccum = 0;
      this.recordedGhost.push([
        Number((s.lapTimeMs / 1000).toFixed(3)),
        Number(s.pos.x.toFixed(2)),
        Number(s.pos.y.toFixed(2)),
        Number(s.pos.z.toFixed(2)),
        Number(s.yaw.toFixed(3)),
        Number(s.pitch.toFixed(3)),
        Number(s.roll.toFixed(3)),
        Number(s.steerAngle.toFixed(3)),
      ]);
    }
  }

  private updateAiTraffic(dt: number, checkInteractions: boolean): void {
    const p = this.state;
    for (const ai of this.aiCars) {
      ai.s = (ai.s + ai.speed * dt) % this.track.length;
      const sp = this.track.sampleAtS(ai.s);
      ai.pos.copy(sp.pos).addScaledVector(sp.right, ai.laneOffset);
      ai.pos.y += 0.04;
      ai.yaw = Math.atan2(sp.tangent.x, sp.tangent.z);

      ai.mesh.position.copy(ai.pos);
      ai.mesh.rotation.set(0, ai.yaw, 0);

      if (ai.nearMissCooldown > 0) ai.nearMissCooldown -= dt;

      if (checkInteractions) {
        const dx = p.pos.x - ai.pos.x;
        const dz = p.pos.z - ai.pos.z;
        const distSq = dx * dx + dz * dz;

        // Car-to-car collision deflection
        if (distSq < 5.6 && distSq > 0.001) {
          const dist = Math.sqrt(distSq);
          const push = (2.38 - dist) * 0.65;
          const nx = dx / dist;
          const nz = dz / dist;
          p.pos.x += nx * push;
          p.pos.z += nz * push;
          p.vel.x += nx * 8;
          p.vel.z += nz * 8;
          p.vel.multiplyScalar(0.86);
          this.normalTmp.set(nx, 0.3, nz);
          this.vfx.emitSparks(p.pos, this.normalTmp, 7);
          this.cb.onGuardrailHit?.(0.75);
        } else if (
          distSq < 19.5 &&
          distSq >= 5.8 &&
          p.speedKmh > 90 &&
          ai.nearMissCooldown <= 0
        ) {
          // Near-miss bonus! Refills nitro & awards drift bonus
          ai.nearMissCooldown = 3.0;
          p.nearMisses += 1;
          p.nitro = Math.min(100, p.nitro + 24);
          p.driftScore += 250;
          this.cb.onToast?.({
            text: 'NEAR MISS! +250',
            subtext: '+24% NITRO',
            color: '#4de1ff',
            ttl: 1.8,
          });
        }
      }
    }
  }

  public sampleGhostAt(timeSec: number, outPos: THREE.Vector3): {
    visible: boolean;
    yaw: number;
    pitch: number;
    roll: number;
  } {
    const arr = this.activeGhostSamples;
    if (!this.ghostEnabled || arr.length < 2) {
      return { visible: false, yaw: 0, pitch: 0, roll: 0 };
    }
    const maxT = arr[arr.length - 1][0];
    if (maxT <= 0.1) return { visible: false, yaw: 0, pitch: 0, roll: 0 };
    const t = timeSec % maxT;

    // Binary search for bracketing frames
    let lo = 0;
    let hi = arr.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid][0] <= t) lo = mid;
      else hi = mid;
    }
    const a = arr[lo];
    const b = arr[hi];
    const span = Math.max(0.0001, b[0] - a[0]);
    const f = THREE.MathUtils.clamp((t - a[0]) / span, 0, 1);

    outPos.set(
      THREE.MathUtils.lerp(a[1], b[1], f),
      THREE.MathUtils.lerp(a[2], b[2], f),
      THREE.MathUtils.lerp(a[3], b[3], f)
    );
    // Shortest-angle yaw interpolation
    let dyaw = b[4] - a[4];
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    return {
      visible: true,
      yaw: a[4] + dyaw * f,
      pitch: THREE.MathUtils.lerp(a[5], b[5], f),
      roll: THREE.MathUtils.lerp(a[6], b[6], f),
    };
  }
}
