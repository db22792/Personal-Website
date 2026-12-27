import path from 'node:path';
import zlib from 'node:zlib';
import { openDatabase, type DbAdapter } from './db.js';
import { ALL_UPGRADES_ON, BASELINE_UPGRADES, type GhostSample } from '../../shared/types.js';

function buildSeededGhostPayload(): { payloadGzipBase64: string; sampleCount: number } {
  // Smooth circular coastal lap ghost matching the circuit radius (~240m)
  const samples: GhostSample[] = [];
  const totalSec = 41.2;
  const count = 480;
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * totalSec;
    const a = (i / count) * Math.PI * 2;
    const x = Math.sin(a) * 240;
    const z = Math.cos(a) * 235;
    const y = 14 + Math.sin(a * 2) * 5;
    const yaw = a + Math.PI / 2;
    samples.push([
      Number(t.toFixed(3)),
      Number(x.toFixed(2)),
      Number(y.toFixed(2)),
      Number(z.toFixed(2)),
      Number(yaw.toFixed(3)),
      0,
      0,
      0,
    ]);
  }
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(samples), 'utf8'));
  return { payloadGzipBase64: gz.toString('base64'), sampleCount: samples.length };
}

export function seedDatabase(db: DbAdapter): void {
  const existing = db.get<{ cnt: number }>('SELECT COUNT(*) as cnt FROM race_runs');
  if (existing && Number(existing.cnt) > 0) return;

  const now = new Date().toISOString();
  const players = [
    { id: 'seed-p1', username: 'ApexValkyrie' },
    { id: 'seed-p2', username: 'PacificDrift' },
    { id: 'seed-p3', username: 'SunsetGT' },
    { id: 'seed-p4', username: 'CliffRunner' },
  ];
  for (const p of players) {
    db.run(
      'INSERT OR IGNORE INTO players (id, username, password_hash, is_guest, created_at) VALUES (?, ?, NULL, 1, ?)',
      [p.id, p.username, now]
    );
  }

  const runs = [
    ['seed-r1', 'seed-p1', 'ApexValkyrie', 'circuit', 'arcade', 41240, 125810, 8420, 318, 7],
    ['seed-r2', 'seed-p2', 'PacificDrift', 'circuit', 'drift', 43890, 133220, 16850, 292, 11],
    ['seed-r3', 'seed-p3', 'SunsetGT', 'circuit', 'arcade', 45120, 138400, 6340, 309, 5],
    ['seed-r4', 'seed-p4', 'CliffRunner', 'endless', 'drift', 44600, 192400, 21400, 304, 16],
  ];
  for (const r of runs) {
    db.run(
      `INSERT OR IGNORE INTO race_runs
       (id, player_id, username, circuit, car_spec, best_lap_ms, total_time_ms, drift_score, top_speed_kmh, near_misses, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...r, now]
    );
  }

  const ghost = buildSeededGhostPayload();
  db.run(
    `INSERT OR IGNORE INTO ghost_replays
     (id, player_id, username, circuit, car_spec, lap_time_ms, drift_score, top_speed_kmh, payload_gzip_base64, sample_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'seed-ghost-1',
      'seed-p1',
      'ApexValkyrie',
      'circuit',
      'arcade',
      41240,
      8420,
      318,
      ghost.payloadGzipBase64,
      ghost.sampleCount,
      now,
    ]
  );

  const presets = [
    {
      id: 'preset-showcase',
      name: 'Golden Showcase (11/11)',
      settings: {
        upgrades: { ...ALL_UPGRADES_ON },
        timeOfDay: 'golden',
        wetRoad: false,
        quality: 'high',
        splitCompare: false,
        splitPosition: 0.5,
      },
    },
    {
      id: 'preset-dusk-wet',
      name: 'Coastal Dusk Wet Road',
      settings: {
        upgrades: { ...ALL_UPGRADES_ON },
        timeOfDay: 'dusk',
        wetRoad: true,
        quality: 'high',
        splitCompare: false,
        splitPosition: 0.5,
      },
    },
    {
      id: 'preset-baseline',
      name: 'Pure Baseline (0/11)',
      settings: {
        upgrades: { ...BASELINE_UPGRADES },
        timeOfDay: 'golden',
        wetRoad: false,
        quality: 'medium',
        splitCompare: false,
        splitPosition: 0.5,
      },
    },
  ];
  for (const pr of presets) {
    db.run(
      'INSERT OR IGNORE INTO graphics_presets (id, player_id, name, settings_json, created_at) VALUES (?, ?, ?, ?, ?)',
      [pr.id, 'system', pr.name, JSON.stringify(pr.settings), now]
    );
  }
}

// Allow running directly via `npm run seed`
const isMain = process.argv[1] && path.basename(process.argv[1]).startsWith('seed');
if (isMain) {
  const dbPath = process.env.DB_PATH || path.resolve(process.cwd(), 'data/coastal-drive.sqlite');
  openDatabase(dbPath).then((db) => {
    seedDatabase(db);
    console.log(`[Coastal Drive] Seeded SQLite database at ${dbPath}`);
  });
}
