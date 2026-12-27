export type GameMode = 'circuit' | 'endless';
export type CarSpec = 'arcade' | 'drift';
export type TimeOfDay = 'golden' | 'dusk' | 'dawn';
export type QualityTier = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type CameraMode = 'chase' | 'cockpit' | 'orbit';

export interface GraphicsUpgradeFlags {
  photoscannedAssets: boolean; // 1. Procedural PBR albedo/roughness/normal maps
  clearcoatFlake: boolean;     // 2. Dual-tone Fresnel pearlescent + micro-flake paint
  dynamicReflections: boolean; // 3. Real-time CubeCamera reflections
  parallaxOcclusion: boolean;  // 4. Multi-step tangent-space POM depth shader
  leafTranslucency: boolean;   // 5. Backlit SSS + wind sway on coastal pines
  cascadedShadows: boolean;    // 6. Crisp PCF soft shadows
  rippleSimulation: boolean;   // 7. Dual-direction Gerstner ocean waves + foam
  volumetricSmoke: boolean;    // 8. Soft instanced billboard tire smoke
  heatHaze: boolean;           // 9. Post-processing UV refraction heat shimmer
  godRays: boolean;            // 10. Screen-space volumetric crepuscular shafts
  motionBlurBloom: boolean;    // 11. Velocity motion blur + selective bloom + ACES color grade
}

export type UpgradeKey = keyof GraphicsUpgradeFlags;

export interface UpgradeMeta {
  key: UpgradeKey;
  index: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const UPGRADE_LIST: UpgradeMeta[] = [
  {
    key: 'photoscannedAssets',
    index: 1,
    label: 'Photoscanned Assets',
    shortLabel: 'PBR Maps',
    description: 'High-res procedural PBR albedo, roughness & normal maps across asphalt, cliffs & guardrails.',
  },
  {
    key: 'clearcoatFlake',
    index: 2,
    label: 'Clearcoat Flake Shader',
    shortLabel: 'Clearcoat',
    description: 'Multi-layer metallic crimson-to-orange Fresnel pearlescent paint with micro-flake sparkle.',
  },
  {
    key: 'dynamicReflections',
    index: 3,
    label: 'Dynamic Reflections',
    shortLabel: 'CubeMap',
    description: 'Real-time CubeCamera environment reflections across bodywork and glass.',
  },
  {
    key: 'parallaxOcclusion',
    index: 4,
    label: 'Parallax Occlusion Mapping',
    shortLabel: 'POM Depth',
    description: 'Multi-step tangent-space raymarched depth on asphalt cracks, gravel shoulders & cliffs.',
  },
  {
    key: 'leafTranslucency',
    index: 5,
    label: 'Leaf Translucency',
    shortLabel: 'Foliage SSS',
    description: 'Backlit subsurface scattering & coastal wind sway on multi-tier pine foliage.',
  },
  {
    key: 'cascadedShadows',
    index: 6,
    label: 'Cascaded Shadow Maps',
    shortLabel: 'Soft Shadows',
    description: 'Crisp PCF soft shadows across the car, pines, cliffs, tunnel & guardrails.',
  },
  {
    key: 'rippleSimulation',
    index: 7,
    label: 'Ripple Simulation',
    shortLabel: 'Ocean Waves',
    description: 'Dual-direction Gerstner waves with Fresnel reflections, sun glitter & shoreline surf foam.',
  },
  {
    key: 'volumetricSmoke',
    index: 8,
    label: 'Volumetric Smoke',
    shortLabel: 'Tire Smoke',
    description: 'Soft instanced billboard tire smoke & drift trails driven by slip angle and wind.',
  },
  {
    key: 'heatHaze',
    index: 9,
    label: 'Heat Haze Distortion',
    shortLabel: 'Heat Haze',
    description: 'Post-processing UV refraction shimmer above sunlit asphalt and exhaust plumes.',
  },
  {
    key: 'godRays',
    index: 10,
    label: 'God Rays',
    shortLabel: 'God Rays',
    description: 'Screen-space volumetric crepuscular light shafts breaking through cliffs and pines.',
  },
  {
    key: 'motionBlurBloom',
    index: 11,
    label: 'Motion Blur & Bloom',
    shortLabel: 'Blur + Bloom',
    description: 'Velocity motion blur, selective emissive bloom & ACES Filmic split-tone grading.',
  },
];

export const BASELINE_UPGRADES: GraphicsUpgradeFlags = {
  photoscannedAssets: false,
  clearcoatFlake: false,
  dynamicReflections: false,
  parallaxOcclusion: false,
  leafTranslucency: false,
  cascadedShadows: false,
  rippleSimulation: false,
  volumetricSmoke: false,
  heatHaze: false,
  godRays: false,
  motionBlurBloom: false,
};

export const ALL_UPGRADES_ON: GraphicsUpgradeFlags = {
  photoscannedAssets: true,
  clearcoatFlake: true,
  dynamicReflections: true,
  parallaxOcclusion: true,
  leafTranslucency: true,
  cascadedShadows: true,
  rippleSimulation: true,
  volumetricSmoke: true,
  heatHaze: true,
  godRays: true,
  motionBlurBloom: true,
};

export interface GraphicsSettings {
  upgrades: GraphicsUpgradeFlags;
  timeOfDay: TimeOfDay;
  wetRoad: boolean;
  quality: QualityTier;
  splitCompare: boolean;
  splitPosition: number; // 0.1 .. 0.9
}

export function countActiveUpgrades(u: GraphicsUpgradeFlags): number {
  let c = 0;
  for (const item of UPGRADE_LIST) {
    if (u[item.key]) c++;
  }
  return c;
}

// Compact ghost sample tuple: [timeSec, x, y, z, yaw, pitch, roll, steer]
export type GhostSample = [number, number, number, number, number, number, number, number];

export interface PlayerProfile {
  id: string;
  username: string;
  isGuest: boolean;
  createdAt: string;
}

export interface RaceRunRecord {
  id: string;
  playerId: string;
  username: string;
  circuit: GameMode;
  carSpec: CarSpec;
  bestLapMs: number | null;
  totalTimeMs: number;
  driftScore: number;
  topSpeedKmh: number;
  nearMisses: number;
  createdAt: string;
}

export interface GhostReplayRecord {
  id: string;
  playerId: string;
  username: string;
  circuit: GameMode;
  carSpec: CarSpec;
  lapTimeMs: number;
  driftScore: number;
  topSpeedKmh: number;
  payloadGzipBase64?: string;
  sampleCount: number;
  createdAt: string;
}

export interface SavedGraphicsPreset {
  id: string;
  playerId: string;
  name: string;
  settings: GraphicsSettings;
  createdAt: string;
}
