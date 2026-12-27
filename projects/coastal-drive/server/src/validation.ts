import zlib from 'node:zlib';
import type { CarSpec, GameMode, GhostSample, GraphicsSettings } from '../../shared/types.js';

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export function validateUsername(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') return { success: false, error: 'Username must be a string' };
  const clean = raw.trim();
  if (clean.length < 2 || clean.length > 24) {
    return { success: false, error: 'Username must be 2–24 characters' };
  }
  if (!/^[a-zA-Z0-9_\- ]+$/.test(clean)) {
    return { success: false, error: 'Username contains invalid characters' };
  }
  return { success: true, data: clean };
}

export function validateAuthRegister(body: Record<string, unknown>): ValidationResult<{ username: string; password: string }> {
  const u = validateUsername(body.username);
  if (!u.success || !u.data) return { success: false, error: u.error };
  if (typeof body.password !== 'string' || body.password.length < 6 || body.password.length > 72) {
    return { success: false, error: 'Password must be 6–72 characters' };
  }
  return { success: true, data: { username: u.data, password: body.password } };
}

export interface ValidatedRunPayload {
  circuit: GameMode;
  carSpec: CarSpec;
  bestLapMs: number | null;
  totalTimeMs: number;
  driftScore: number;
  topSpeedKmh: number;
  nearMisses: number;
}

export function validateRunSubmission(body: Record<string, unknown>): ValidationResult<ValidatedRunPayload> {
  const circuit = body.circuit;
  const carSpec = body.carSpec;
  if (circuit !== 'circuit' && circuit !== 'endless') {
    return { success: false, error: 'Invalid circuit mode' };
  }
  if (carSpec !== 'arcade' && carSpec !== 'drift') {
    return { success: false, error: 'Invalid carSpec' };
  }
  const bestLapMs = body.bestLapMs === null || body.bestLapMs === undefined ? null : Number(body.bestLapMs);
  const totalTimeMs = Number(body.totalTimeMs);
  const driftScore = Number(body.driftScore);
  const topSpeedKmh = Number(body.topSpeedKmh);
  const nearMisses = Number(body.nearMisses ?? 0);

  // Strict server-side anti-cheat sanity limits
  if (!Number.isFinite(topSpeedKmh) || topSpeedKmh < 0 || topSpeedKmh > 410) {
    return { success: false, error: 'Impossible topSpeedKmh (> 410 km/h rejected)' };
  }
  if (bestLapMs !== null && (!Number.isFinite(bestLapMs) || bestLapMs < 25000 || bestLapMs > 600000)) {
    return { success: false, error: 'Impossible bestLapMs (< 25s or > 10m rejected)' };
  }
  if (!Number.isFinite(totalTimeMs) || totalTimeMs < 5000 || totalTimeMs > 3600000) {
    return { success: false, error: 'Invalid totalTimeMs' };
  }
  if (!Number.isFinite(driftScore) || driftScore < 0 || driftScore > 250000) {
    return { success: false, error: 'Impossible driftScore (> 250,000 rejected)' };
  }
  if (!Number.isFinite(nearMisses) || nearMisses < 0 || nearMisses > 500) {
    return { success: false, error: 'Invalid nearMisses count' };
  }

  return {
    success: true,
    data: {
      circuit,
      carSpec,
      bestLapMs: bestLapMs === null ? null : Math.round(bestLapMs),
      totalTimeMs: Math.round(totalTimeMs),
      driftScore: Math.round(driftScore),
      topSpeedKmh: Math.round(topSpeedKmh),
      nearMisses: Math.round(nearMisses),
    },
  };
}

export interface ValidatedGhostPayload {
  circuit: GameMode;
  carSpec: CarSpec;
  lapTimeMs: number;
  driftScore: number;
  topSpeedKmh: number;
  payloadGzipBase64: string;
  sampleCount: number;
}

export function validateGhostSubmission(body: Record<string, unknown>): ValidationResult<ValidatedGhostPayload> {
  const circuit = body.circuit;
  const carSpec = body.carSpec;
  if (circuit !== 'circuit' && circuit !== 'endless') {
    return { success: false, error: 'Invalid circuit mode' };
  }
  if (carSpec !== 'arcade' && carSpec !== 'drift') {
    return { success: false, error: 'Invalid carSpec' };
  }
  const lapTimeMs = Number(body.lapTimeMs);
  const driftScore = Number(body.driftScore ?? 0);
  const topSpeedKmh = Number(body.topSpeedKmh ?? 0);
  const payloadGzipBase64 = body.payloadGzipBase64;

  if (!Number.isFinite(lapTimeMs) || lapTimeMs < 25000 || lapTimeMs > 600000) {
    return { success: false, error: 'Impossible ghost lapTimeMs' };
  }
  if (!Number.isFinite(topSpeedKmh) || topSpeedKmh < 0 || topSpeedKmh > 410) {
    return { success: false, error: 'Impossible ghost topSpeedKmh' };
  }
  if (typeof payloadGzipBase64 !== 'string' || payloadGzipBase64.length < 16 || payloadGzipBase64.length > 260000) {
    return { success: false, error: 'Invalid compressed ghost payload size' };
  }

  // Decompress and check for ghost teleportation spikes!
  let samples: GhostSample[];
  try {
    const gz = Buffer.from(payloadGzipBase64, 'base64');
    const raw = zlib.gunzipSync(gz).toString('utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 5 || parsed.length > 4000) {
      return { success: false, error: 'Ghost sample count out of bounds' };
    }
    samples = parsed as GhostSample[];
  } catch {
    return { success: false, error: 'Corrupt gzip+base64 ghost payload' };
  }

  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (!Array.isArray(cur) || cur.length < 8) {
      return { success: false, error: 'Malformed ghost sample tuple' };
    }
    const dt = cur[0] - prev[0];
    if (dt <= 0) continue;
    const dx = cur[1] - prev[1];
    const dy = cur[2] - prev[2];
    const dz = cur[3] - prev[3];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const speedMps = dist / dt;
    // Reject teleportation spikes > 130 m/s (~468 km/h)
    if (speedMps > 130) {
      return { success: false, error: `Ghost teleportation spike detected (${Math.round(speedMps * 3.6)} km/h)` };
    }
  }

  return {
    success: true,
    data: {
      circuit,
      carSpec,
      lapTimeMs: Math.round(lapTimeMs),
      driftScore: Math.round(driftScore),
      topSpeedKmh: Math.round(topSpeedKmh),
      payloadGzipBase64,
      sampleCount: samples.length,
    },
  };
}

export function validatePresetSubmission(body: Record<string, unknown>): ValidationResult<{ name: string; settings: GraphicsSettings }> {
  if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.trim().length > 36) {
    return { success: false, error: 'Preset name must be 1–36 characters' };
  }
  if (!body.settings || typeof body.settings !== 'object') {
    return { success: false, error: 'Missing settings object' };
  }
  return {
    success: true,
    data: {
      name: body.name.trim(),
      settings: body.settings as GraphicsSettings,
    },
  };
}
