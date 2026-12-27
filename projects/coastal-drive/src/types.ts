import * as THREE from 'three';
export * from '../shared/types';
import type {
  CameraMode,
  CarSpec,
  GameMode,
  GraphicsSettings,
} from '../shared/types';

export interface TrackSample {
  s: number; // distance in meters from start
  t: number; // 0..1 normalized parameter
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  curvature: number;
  bankAngle: number;
  roadHalfWidth: number;
  isTunnel: boolean;
}

export interface TrackProjection {
  s: number;
  t: number;
  lateral: number; // +right (cliff/inland or ocean depending on winding)
  sample: TrackSample;
  distSq: number;
}

export interface InputState {
  throttle: number; // 0..1
  brake: number;    // 0..1
  steer: number;    // -1 (left) .. +1 (right)
  handbrake: boolean;
  nitro: boolean;
}

export interface CarState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;       // m/s
  speedKmh: number;
  rpm: number;         // 900 .. 8500
  gear: number;        // -1 (R), 1..6
  steerAngle: number;  // radians
  wheelSpin: number;   // radians
  slipAngle: number;   // radians
  isDrifting: boolean;
  isBraking: boolean;
  isNitro: boolean;
  nitro: number;       // 0..100
  trackS: number;
  lateral: number;
  lap: number;
  totalLaps: number;
  lapTimeMs: number;
  bestLapMs: number | null;
  totalTimeMs: number;
  sectorTimes: [number | null, number | null, number | null];
  driftScore: number;
  activeDriftPoints: number;
  driftCombo: number; // 1..5
  topSpeedKmh: number;
  nearMisses: number;
  finished: boolean;
  scrapeIntensity: number; // 0..1
  inTunnel: boolean;
}

export interface AiCarEntity {
  id: number;
  s: number;
  laneOffset: number;
  speed: number;
  baseSpeed: number;
  colorHex: number;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  nearMissCooldown: number;
}

export interface ToastEvent {
  text: string;
  subtext?: string;
  color: string;
  ttl: number;
}

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  score: number;
  lives: number;
  mode: GameMode;
  carSpec: CarSpec;
  cameraMode: CameraMode;
  fps: number;
  activeUpgrades: number;
  player: {
    x: number;
    y: number;
    z: number;
    speedKmh: number;
    gear: number;
    lap: number;
    driftScore: number;
    nitro: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  settings: GraphicsSettings;
  sim(seconds: number): void;
  startRace(mode?: GameMode, spec?: CarSpec): void;
  restart(): void;
  pause(): void;
  resume(): void;
  setAllUpgrades(enabled: boolean): void;
  stepNextUpgrade(): void;
  toggleUpgrade(key: keyof GraphicsSettings['upgrades']): void;
  setSplitCompare(enabled: boolean, pos?: number): void;
  cycleCamera(): void;
}

declare global {
  interface ImportMeta {
    readonly env: { readonly PROD: boolean; readonly DEV: boolean };
  }
  interface Window {
    game?: GameHandle;
    __COASTAL_API_URL__?: string;
  }
}
