import { gzipSync, gunzipSync, strFromU8, strToU8 } from 'fflate';
import {
  ALL_UPGRADES_ON,
  BASELINE_UPGRADES,
  type CarSpec,
  type GameMode,
  type GhostReplayRecord,
  type GhostSample,
  type GraphicsSettings,
  type PlayerProfile,
  type RaceRunRecord,
  type SavedGraphicsPreset,
} from './types';
import type { CoastalTrack } from './track';

const TOKEN_KEY = 'coastal_drive_jwt';
// Dev-only diagnostics: static Vercel build falls back to localStorage
// silently in production (no console spam for players).
const debugLog = (...args: unknown[]) => {
  if (import.meta.env.DEV) console.debug('[coastal-api]', ...args);
};
const LOCAL_RUNS_KEY = 'coastal_drive_local_runs_v1';
const LOCAL_PRESETS_KEY = 'coastal_drive_local_presets_v1';
const LOCAL_PLAYER_KEY = 'coastal_drive_local_player_v1';

function detectApiBase(): string | null {
  if (typeof window === 'undefined') return null;
  if (window.__COASTAL_API_URL__) return window.__COASTAL_API_URL__;
  const port = window.location.port;
  // Only issue live backend fetches when running on Vite dev server (5173) or Express server (3001)
  if (port === '5173' || port === '3001') {
    return '/api';
  }
  return null;
}

export function compressGhostSamples(samples: GhostSample[]): string {
  const json = JSON.stringify(samples);
  const gz = gzipSync(strToU8(json));
  let bin = '';
  for (let i = 0; i < gz.length; i++) bin += String.fromCharCode(gz[i]);
  return btoa(bin);
}

export function decompressGhostSamples(base64: string): GhostSample[] {
  try {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const raw = strFromU8(gunzipSync(bytes));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    debugLog('ghost decompress failed:', err);
    return [];
  }
}

export function generateSeededGhostSamples(track: CoastalTrack, lapTimeSec = 41.2): GhostSample[] {
  const samples: GhostSample[] = [];
  const stepSec = 1 / 12;
  const count = Math.floor(lapTimeSec / stepSec);
  for (let i = 0; i <= count; i++) {
    const t = i * stepSec;
    const frac = (t / lapTimeSec) % 1;
    const sp = track.sampleAtS(frac * track.length);
    // Slight racing line apex weave
    const lat = Math.sin(frac * Math.PI * 10) * 2.1;
    const px = sp.pos.x + sp.right.x * lat;
    const py = sp.pos.y + sp.right.y * lat + 0.04;
    const pz = sp.pos.z + sp.right.z * lat;
    const yaw = Math.atan2(sp.tangent.x, sp.tangent.z);
    samples.push([
      Number(t.toFixed(3)),
      Number(px.toFixed(2)),
      Number(py.toFixed(2)),
      Number(pz.toFixed(2)),
      Number(yaw.toFixed(3)),
      0,
      Number((-sp.curvature * 0.04).toFixed(3)),
      Number((sp.curvature * 0.2).toFixed(3)),
    ]);
  }
  return samples;
}

const SEEDED_RUNS: RaceRunRecord[] = [
  {
    id: 'seed-1',
    playerId: 'seed-p1',
    username: 'ApexValkyrie',
    circuit: 'circuit',
    carSpec: 'arcade',
    bestLapMs: 41240,
    totalTimeMs: 125810,
    driftScore: 8420,
    topSpeedKmh: 318,
    nearMisses: 7,
    createdAt: '2026-12-20T18:00:00Z',
  },
  {
    id: 'seed-2',
    playerId: 'seed-p2',
    username: 'PacificDrift',
    circuit: 'circuit',
    carSpec: 'drift',
    bestLapMs: 43890,
    totalTimeMs: 133220,
    driftScore: 16850,
    topSpeedKmh: 292,
    nearMisses: 11,
    createdAt: '2026-12-21T19:15:00Z',
  },
  {
    id: 'seed-3',
    playerId: 'seed-p3',
    username: 'SunsetGT',
    circuit: 'circuit',
    carSpec: 'arcade',
    bestLapMs: 45120,
    totalTimeMs: 138400,
    driftScore: 6340,
    topSpeedKmh: 309,
    nearMisses: 5,
    createdAt: '2026-12-22T20:10:00Z',
  },
  {
    id: 'seed-4',
    playerId: 'seed-p4',
    username: 'CliffRunner',
    circuit: 'endless',
    carSpec: 'drift',
    bestLapMs: 44600,
    totalTimeMs: 192400,
    driftScore: 21400,
    topSpeedKmh: 304,
    nearMisses: 16,
    createdAt: '2026-12-23T17:40:00Z',
  },
];

const SEEDED_PRESETS: SavedGraphicsPreset[] = [
  {
    id: 'preset-showcase',
    playerId: 'system',
    name: 'Golden Showcase (11/11)',
    settings: {
      upgrades: { ...ALL_UPGRADES_ON },
      timeOfDay: 'golden',
      wetRoad: false,
      quality: 'high',
      splitCompare: false,
      splitPosition: 0.5,
    },
    createdAt: '2026-12-20T00:00:00Z',
  },
  {
    id: 'preset-dusk-wet',
    playerId: 'system',
    name: 'Neon Dusk Wet Asphalt',
    settings: {
      upgrades: { ...ALL_UPGRADES_ON },
      timeOfDay: 'dusk',
      wetRoad: true,
      quality: 'high',
      splitCompare: false,
      splitPosition: 0.5,
    },
    createdAt: '2026-12-20T00:00:00Z',
  },
  {
    id: 'preset-baseline',
    playerId: 'system',
    name: 'Pure Baseline (0/11)',
    settings: {
      upgrades: { ...BASELINE_UPGRADES },
      timeOfDay: 'golden',
      wetRoad: false,
      quality: 'medium',
      splitCompare: false,
      splitPosition: 0.5,
    },
    createdAt: '2026-12-20T00:00:00Z',
  },
];

export class CoastalApiClient {
  private apiBase: string | null;
  private token: string | null = null;
  public currentPlayer: PlayerProfile | null = null;
  private seededGhostSamples: GhostSample[];

  constructor(track: CoastalTrack) {
    this.apiBase = detectApiBase();
    this.seededGhostSamples = generateSeededGhostSamples(track, 41.2);
    try {
      this.token = localStorage.getItem(TOKEN_KEY);
      const savedP = localStorage.getItem(LOCAL_PLAYER_KEY);
      if (savedP) this.currentPlayer = JSON.parse(savedP);
    } catch {
      // Ignore storage restrictions
    }
    if (!this.currentPlayer) {
      this.currentPlayer = {
        id: 'guest-local',
        username: 'CoastalDriver',
        isGuest: true,
        createdAt: new Date().toISOString(),
      };
    }
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T | null> {
    if (!this.apiBase) return null;
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(init?.headers as Record<string, string> | undefined),
      };
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      const res = await fetch(`${this.apiBase}${path}`, { ...init, headers });
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    }
  }

  public async loginGuest(username: string): Promise<PlayerProfile> {
    const clean = username.trim().slice(0, 24) || 'CoastalDriver';
    const remote = await this.request<{ token: string; player: PlayerProfile }>('/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ username: clean }),
    });
    if (remote?.player) {
      this.token = remote.token;
      this.currentPlayer = remote.player;
      try {
        localStorage.setItem(TOKEN_KEY, remote.token);
        localStorage.setItem(LOCAL_PLAYER_KEY, JSON.stringify(remote.player));
      } catch (err) { debugLog('local fallback:', err); }
      return remote.player;
    }
    this.currentPlayer = {
      id: `guest-${Date.now()}`,
      username: clean,
      isGuest: true,
      createdAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(LOCAL_PLAYER_KEY, JSON.stringify(this.currentPlayer));
    } catch (err) { debugLog('local fallback:', err); }
    return this.currentPlayer;
  }

  public async register(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
    const remote = await this.request<{ token: string; player: PlayerProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (remote?.player) {
      this.token = remote.token;
      this.currentPlayer = remote.player;
      try {
        localStorage.setItem(TOKEN_KEY, remote.token);
        localStorage.setItem(LOCAL_PLAYER_KEY, JSON.stringify(remote.player));
      } catch (err) { debugLog('local fallback:', err); }
      return { ok: true };
    }
    await this.loginGuest(username);
    return { ok: true };
  }

  public async login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
    const remote = await this.request<{ token: string; player: PlayerProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (remote?.player) {
      this.token = remote.token;
      this.currentPlayer = remote.player;
      try {
        localStorage.setItem(TOKEN_KEY, remote.token);
        localStorage.setItem(LOCAL_PLAYER_KEY, JSON.stringify(remote.player));
      } catch (err) { debugLog('local fallback:', err); }
      return { ok: true };
    }
    await this.loginGuest(username);
    return { ok: true };
  }

  public async getLeaderboard(params: {
    circuit?: GameMode | '';
    car?: CarSpec | '';
    sort: 'lap' | 'drift' | 'speed';
  }): Promise<RaceRunRecord[]> {
    const qs = new URLSearchParams();
    if (params.circuit) qs.set('circuit', params.circuit);
    if (params.car) qs.set('car', params.car);
    qs.set('sort', params.sort);
    const remote = await this.request<{ runs: RaceRunRecord[] }>(`/leaderboard?${qs.toString()}`);
    if (remote?.runs) return remote.runs;

    let local: RaceRunRecord[] = [];
    try {
      const raw = localStorage.getItem(LOCAL_RUNS_KEY);
      if (raw) local = JSON.parse(raw);
    } catch (err) { debugLog('local fallback:', err); }
    let merged = [...SEEDED_RUNS, ...local];
    if (params.circuit) merged = merged.filter((r) => r.circuit === params.circuit);
    if (params.car) merged = merged.filter((r) => r.carSpec === params.car);
    merged.sort((a, b) => {
      if (params.sort === 'lap') return (a.bestLapMs ?? 999999) - (b.bestLapMs ?? 999999);
      if (params.sort === 'drift') return b.driftScore - a.driftScore;
      return b.topSpeedKmh - a.topSpeedKmh;
    });
    return merged.slice(0, 20);
  }

  public async submitRun(run: {
    circuit: GameMode;
    carSpec: CarSpec;
    bestLapMs: number | null;
    totalTimeMs: number;
    driftScore: number;
    topSpeedKmh: number;
    nearMisses: number;
  }): Promise<void> {
    const remote = await this.request('/runs', {
      method: 'POST',
      body: JSON.stringify(run),
    });
    if (remote) return;
    try {
      const raw = localStorage.getItem(LOCAL_RUNS_KEY);
      const list: RaceRunRecord[] = raw ? JSON.parse(raw) : [];
      list.push({
        id: `local-${Date.now()}`,
        playerId: this.currentPlayer?.id ?? 'guest',
        username: this.currentPlayer?.username ?? 'CoastalDriver',
        ...run,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(LOCAL_RUNS_KEY, JSON.stringify(list.slice(-30)));
    } catch (err) { debugLog('local fallback:', err); }
  }

  public async getGhosts(): Promise<GhostReplayRecord[]> {
    const remote = await this.request<{ ghosts: GhostReplayRecord[] }>('/ghosts');
    if (remote?.ghosts?.length) return remote.ghosts;
    return [
      {
        id: 'seed-ghost-1',
        playerId: 'seed-p1',
        username: 'ApexValkyrie',
        circuit: 'circuit',
        carSpec: 'arcade',
        lapTimeMs: 41240,
        driftScore: 8420,
        topSpeedKmh: 318,
        sampleCount: this.seededGhostSamples.length,
        createdAt: '2026-12-20T18:00:00Z',
      },
    ];
  }

  public async fetchGhostSamples(ghostId: string): Promise<GhostSample[]> {
    if (ghostId === 'seed-ghost-1') return this.seededGhostSamples;
    const remote = await this.request<{ ghost: GhostReplayRecord }>(`/ghosts/${ghostId}`);
    if (remote?.ghost?.payloadGzipBase64) {
      return decompressGhostSamples(remote.ghost.payloadGzipBase64);
    }
    return this.seededGhostSamples;
  }

  public async uploadGhost(payload: {
    circuit: GameMode;
    carSpec: CarSpec;
    lapTimeMs: number;
    driftScore: number;
    topSpeedKmh: number;
    samples: GhostSample[];
  }): Promise<boolean> {
    if (payload.samples.length < 10) return false;
    const payloadGzipBase64 = compressGhostSamples(payload.samples);
    const remote = await this.request('/ghosts', {
      method: 'POST',
      body: JSON.stringify({
        circuit: payload.circuit,
        carSpec: payload.carSpec,
        lapTimeMs: payload.lapTimeMs,
        driftScore: payload.driftScore,
        topSpeedKmh: payload.topSpeedKmh,
        payloadGzipBase64,
      }),
    });
    return Boolean(remote);
  }

  public async getPresets(): Promise<SavedGraphicsPreset[]> {
    const remote = await this.request<{ presets: SavedGraphicsPreset[] }>('/presets');
    if (remote?.presets) return remote.presets;
    let local: SavedGraphicsPreset[] = [];
    try {
      const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
      if (raw) local = JSON.parse(raw);
    } catch (err) { debugLog('local fallback:', err); }
    return [...SEEDED_PRESETS, ...local];
  }

  public async savePreset(name: string, settings: GraphicsSettings): Promise<SavedGraphicsPreset> {
    const remote = await this.request<{ preset: SavedGraphicsPreset }>('/presets', {
      method: 'POST',
      body: JSON.stringify({ name, settings }),
    });
    if (remote?.preset) return remote.preset;
    const preset: SavedGraphicsPreset = {
      id: `local-preset-${Date.now()}`,
      playerId: this.currentPlayer?.id ?? 'guest',
      name: name.trim().slice(0, 32) || 'Custom Preset',
      settings: JSON.parse(JSON.stringify(settings)),
      createdAt: new Date().toISOString(),
    };
    try {
      const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
      const list: SavedGraphicsPreset[] = raw ? JSON.parse(raw) : [];
      list.push(preset);
      localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(list.slice(-15)));
    } catch (err) { debugLog('local fallback:', err); }
    return preset;
  }

  public async deletePreset(id: string): Promise<void> {
    await this.request(`/presets/${id}`, { method: 'DELETE' });
    try {
      const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
      if (!raw) return;
      const list: SavedGraphicsPreset[] = JSON.parse(raw);
      localStorage.setItem(
        LOCAL_PRESETS_KEY,
        JSON.stringify(list.filter((p) => p.id !== id))
      );
    } catch (err) { debugLog('local fallback:', err); }
  }
}
