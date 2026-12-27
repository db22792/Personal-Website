import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { openDatabase } from './db.js';
import { seedDatabase } from './seed.js';
import {
  validateAuthRegister,
  validateGhostSubmission,
  validatePresetSubmission,
  validateRunSubmission,
  validateUsername,
} from './validation.js';

const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || 'coastal-drive-golden-hour-secret';
const DB_PATH = process.env.DB_PATH || path.resolve(process.cwd(), 'data/coastal-drive.sqlite');

// Compact zero-dep HS256 JWT helpers
function signJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000) })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${parts[0]}.${parts[1]}`)
    .digest('base64url');
  if (parts[2] !== expected) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hex] = stored.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hex, 'hex'), Buffer.from(derived, 'hex'));
}

interface AuthedRequest extends Request {
  player?: { id: string; username: string; isGuest: boolean };
}

async function main() {
  const db = await openDatabase(DB_PATH);
  seedDatabase(db);

  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Simple CORS middleware
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Optional JWT auth extractor
  app.use((req: AuthedRequest, _res: Response, next: NextFunction) => {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) {
      const claims = verifyJwt(auth.slice(7));
      if (claims && typeof claims.sub === 'string' && typeof claims.username === 'string') {
        req.player = {
          id: claims.sub,
          username: claims.username,
          isGuest: Boolean(claims.isGuest),
        };
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'coastal-drive-api' });
  });

  // --- AUTH ---
  app.post('/api/auth/guest', (req, res) => {
    const v = validateUsername(req.body?.username);
    if (!v.success || !v.data) {
      res.status(400).json({ error: v.error });
      return;
    }
    const existing = db.get<{ id: string; username: string; is_guest: number; created_at: string }>(
      'SELECT id, username, is_guest, created_at FROM players WHERE username = ?',
      [v.data]
    );
    let id: string;
    let createdAt: string;
    if (existing && existing.is_guest === 1) {
      id = existing.id;
      createdAt = existing.created_at;
    } else if (existing) {
      id = `guest-${crypto.randomUUID().slice(0, 8)}`;
      createdAt = new Date().toISOString();
      const uniqueName = `${v.data}_${id.slice(-4)}`;
      db.run(
        'INSERT INTO players (id, username, password_hash, is_guest, created_at) VALUES (?, ?, NULL, 1, ?)',
        [id, uniqueName, createdAt]
      );
      const token = signJwt({ sub: id, username: uniqueName, isGuest: true });
      res.json({ token, player: { id, username: uniqueName, isGuest: true, createdAt } });
      return;
    } else {
      id = `guest-${crypto.randomUUID().slice(0, 8)}`;
      createdAt = new Date().toISOString();
      db.run(
        'INSERT INTO players (id, username, password_hash, is_guest, created_at) VALUES (?, ?, NULL, 1, ?)',
        [id, v.data, createdAt]
      );
    }
    const token = signJwt({ sub: id, username: v.data, isGuest: true });
    res.json({ token, player: { id, username: v.data, isGuest: true, createdAt } });
  });

  app.post('/api/auth/register', (req, res) => {
    const v = validateAuthRegister(req.body ?? {});
    if (!v.success || !v.data) {
      res.status(400).json({ error: v.error });
      return;
    }
    const exists = db.get('SELECT id FROM players WHERE username = ?', [v.data.username]);
    if (exists) {
      res.status(409).json({ error: 'Username already registered' });
      return;
    }
    const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
    const createdAt = new Date().toISOString();
    const pwHash = hashPassword(v.data.password);
    db.run(
      'INSERT INTO players (id, username, password_hash, is_guest, created_at) VALUES (?, ?, ?, 0, ?)',
      [id, v.data.username, pwHash, createdAt]
    );
    const token = signJwt({ sub: id, username: v.data.username, isGuest: false });
    res.status(201).json({
      token,
      player: { id, username: v.data.username, isGuest: false, createdAt },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const v = validateAuthRegister(req.body ?? {});
    if (!v.success || !v.data) {
      res.status(400).json({ error: v.error });
      return;
    }
    const row = db.get<{ id: string; username: string; password_hash: string | null; created_at: string }>(
      'SELECT id, username, password_hash, created_at FROM players WHERE username = ?',
      [v.data.username]
    );
    if (!row || !row.password_hash || !verifyPassword(v.data.password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const token = signJwt({ sub: row.id, username: row.username, isGuest: false });
    res.json({
      token,
      player: { id: row.id, username: row.username, isGuest: false, createdAt: row.created_at },
    });
  });

  app.get('/api/auth/me', (req: AuthedRequest, res) => {
    if (!req.player) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ player: req.player });
  });

  // --- LEADERBOARD & RUNS ---
  app.get('/api/leaderboard', (req, res) => {
    const circuit = req.query.circuit as string | undefined;
    const car = req.query.car as string | undefined;
    const sort = (req.query.sort as string) || 'lap';

    const where: string[] = [];
    const params: unknown[] = [];
    if (circuit === 'circuit' || circuit === 'endless') {
      where.push('circuit = ?');
      params.push(circuit);
    }
    if (car === 'arcade' || car === 'drift') {
      where.push('car_spec = ?');
      params.push(car);
    }
    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderBy =
      sort === 'drift'
        ? 'drift_score DESC'
        : sort === 'speed'
        ? 'top_speed_kmh DESC'
        : 'CASE WHEN best_lap_ms IS NULL THEN 99999999 ELSE best_lap_ms END ASC';

    const rows = db.all<Record<string, unknown>>(
      `SELECT id, player_id as playerId, username, circuit, car_spec as carSpec,
              best_lap_ms as bestLapMs, total_time_ms as totalTimeMs,
              drift_score as driftScore, top_speed_kmh as topSpeedKmh,
              near_misses as nearMisses, created_at as createdAt
       FROM race_runs ${whereClause} ORDER BY ${orderBy} LIMIT 30`,
      params
    );
    res.json({ runs: rows });
  });

  app.post('/api/runs', (req: AuthedRequest, res) => {
    const v = validateRunSubmission(req.body ?? {});
    if (!v.success || !v.data) {
      res.status(400).json({ error: v.error });
      return;
    }
    const id = `run-${crypto.randomUUID().slice(0, 10)}`;
    const playerId = req.player?.id ?? 'guest-anon';
    const username = req.player?.username ?? 'CoastalDriver';
    const createdAt = new Date().toISOString();

    db.run(
      'INSERT OR IGNORE INTO players (id, username, password_hash, is_guest, created_at) VALUES (?, ?, NULL, 1, ?)',
      [playerId, username, createdAt]
    );
    db.run(
      `INSERT INTO race_runs
       (id, player_id, username, circuit, car_spec, best_lap_ms, total_time_ms, drift_score, top_speed_kmh, near_misses, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        playerId,
        username,
        v.data.circuit,
        v.data.carSpec,
        v.data.bestLapMs,
        v.data.totalTimeMs,
        v.data.driftScore,
        v.data.topSpeedKmh,
        v.data.nearMisses,
        createdAt,
      ]
    );
    res.status(201).json({ id, ...v.data, username, createdAt });
  });

  // --- GHOST REPLAYS ---
  app.get('/api/ghosts', (_req, res) => {
    const rows = db.all<Record<string, unknown>>(
      `SELECT id, player_id as playerId, username, circuit, car_spec as carSpec,
              lap_time_ms as lapTimeMs, drift_score as driftScore,
              top_speed_kmh as topSpeedKmh, sample_count as sampleCount,
              created_at as createdAt
       FROM ghost_replays ORDER BY lap_time_ms ASC LIMIT 20`
    );
    res.json({ ghosts: rows });
  });

  app.get('/api/ghosts/:id', (req, res) => {
    const row = db.get<Record<string, unknown>>(
      `SELECT id, player_id as playerId, username, circuit, car_spec as carSpec,
              lap_time_ms as lapTimeMs, drift_score as driftScore,
              top_speed_kmh as topSpeedKmh, payload_gzip_base64 as payloadGzipBase64,
              sample_count as sampleCount, created_at as createdAt
       FROM ghost_replays WHERE id = ?`,
      [req.params.id]
    );
    if (!row) {
      res.status(404).json({ error: 'Ghost not found' });
      return;
    }
    res.json({ ghost: row });
  });

  app.post('/api/ghosts', (req: AuthedRequest, res) => {
    const v = validateGhostSubmission(req.body ?? {});
    if (!v.success || !v.data) {
      res.status(400).json({ error: v.error });
      return;
    }
    const id = `ghost-${crypto.randomUUID().slice(0, 10)}`;
    const playerId = req.player?.id ?? 'guest-anon';
    const username = req.player?.username ?? 'CoastalDriver';
    const createdAt = new Date().toISOString();
    db.run(
      'INSERT OR IGNORE INTO players (id, username, password_hash, is_guest, created_at) VALUES (?, ?, NULL, 1, ?)',
      [playerId, username, createdAt]
    );
    db.run(
      `INSERT INTO ghost_replays
       (id, player_id, username, circuit, car_spec, lap_time_ms, drift_score, top_speed_kmh, payload_gzip_base64, sample_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        playerId,
        username,
        v.data.circuit,
        v.data.carSpec,
        v.data.lapTimeMs,
        v.data.driftScore,
        v.data.topSpeedKmh,
        v.data.payloadGzipBase64,
        v.data.sampleCount,
        createdAt,
      ]
    );
    res.status(201).json({ id, username, lapTimeMs: v.data.lapTimeMs, sampleCount: v.data.sampleCount });
  });

  // --- GRAPHICS PRESETS CRUD ---
  app.get('/api/presets', (_req, res) => {
    const rows = db.all<{ id: string; player_id: string; name: string; settings_json: string; created_at: string }>(
      'SELECT id, player_id, name, settings_json, created_at FROM graphics_presets ORDER BY created_at DESC LIMIT 30'
    );
    res.json({
      presets: rows.map((r) => ({
        id: r.id,
        playerId: r.player_id,
        name: r.name,
        settings: JSON.parse(r.settings_json),
        createdAt: r.created_at,
      })),
    });
  });

  app.post('/api/presets', (req: AuthedRequest, res) => {
    const v = validatePresetSubmission(req.body ?? {});
    if (!v.success || !v.data) {
      res.status(400).json({ error: v.error });
      return;
    }
    const id = `preset-${crypto.randomUUID().slice(0, 10)}`;
    const playerId = req.player?.id ?? 'guest-anon';
    const createdAt = new Date().toISOString();
    db.run(
      'INSERT INTO graphics_presets (id, player_id, name, settings_json, created_at) VALUES (?, ?, ?, ?, ?)',
      [id, playerId, v.data.name, JSON.stringify(v.data.settings), createdAt]
    );
    res.status(201).json({
      preset: { id, playerId, name: v.data.name, settings: v.data.settings, createdAt },
    });
  });

  app.delete('/api/presets/:id', (req, res) => {
    if (req.params.id.startsWith('preset-showcase') || req.params.id.startsWith('preset-baseline')) {
      res.status(403).json({ error: 'Cannot delete system preset' });
      return;
    }
    db.run('DELETE FROM graphics_presets WHERE id = ?', [req.params.id]);
    res.json({ deleted: true, id: req.params.id });
  });

  app.listen(PORT, () => {
    console.log(`[Coastal Drive API] Listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('[Coastal Drive API] Startup failed:', err);
  process.exit(1);
});
