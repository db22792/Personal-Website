import fs from 'node:fs';
import path from 'node:path';

export interface DbAdapter {
  exec(sql: string): void;
  run(sql: string, params?: unknown[]): void;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined;
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[];
  persist(): void;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  is_guest INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS race_runs (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  username TEXT NOT NULL,
  circuit TEXT NOT NULL,
  car_spec TEXT NOT NULL,
  best_lap_ms INTEGER,
  total_time_ms INTEGER NOT NULL,
  drift_score INTEGER NOT NULL,
  top_speed_kmh INTEGER NOT NULL,
  near_misses INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(id)
);

CREATE TABLE IF NOT EXISTS ghost_replays (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  username TEXT NOT NULL,
  circuit TEXT NOT NULL,
  car_spec TEXT NOT NULL,
  lap_time_ms INTEGER NOT NULL,
  drift_score INTEGER NOT NULL,
  top_speed_kmh INTEGER NOT NULL,
  payload_gzip_base64 TEXT NOT NULL,
  sample_count INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(id)
);

CREATE TABLE IF NOT EXISTS graphics_presets (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  name TEXT NOT NULL,
  settings_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

export async function openDatabase(dbFilePath: string): Promise<DbAdapter> {
  fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });

  // Prefer sql.js (zero native build deps) when installed
  try {
    const modName = 'sql.js';
    const sqlJsMod = await import(modName);
    const initSqlJs = sqlJsMod.default ?? sqlJsMod;
    const SQL = await initSqlJs();
    const initial = fs.existsSync(dbFilePath) ? fs.readFileSync(dbFilePath) : undefined;
    const db = new SQL.Database(initial);
    db.run(SCHEMA_SQL);

    const persist = () => {
      const bytes = db.export();
      fs.writeFileSync(dbFilePath, Buffer.from(bytes));
    };

    const adapter: DbAdapter = {
      exec(sql: string) {
        db.run(sql);
        persist();
      },
      run(sql: string, params: unknown[] = []) {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        stmt.step();
        stmt.free();
        persist();
      },
      get<T>(sql: string, params: unknown[] = []): T | undefined {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        const row = stmt.step() ? (stmt.getAsObject() as T) : undefined;
        stmt.free();
        return row;
      },
      all<T>(sql: string, params: unknown[] = []): T[] {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        const rows: T[] = [];
        while (stmt.step()) {
          rows.push(stmt.getAsObject() as T);
        }
        stmt.free();
        return rows;
      },
      persist,
    };
    persist();
    return adapter;
  } catch {
    // Seamless fallback to Node.js 24 built-in node:sqlite (zero external deps!)
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(dbFilePath);
    db.exec(SCHEMA_SQL);

    return {
      exec(sql: string) {
        db.exec(sql);
      },
      run(sql: string, params: unknown[] = []) {
        const stmt = db.prepare(sql);
        stmt.run(...(params as (string | number | null | Uint8Array)[]));
      },
      get<T>(sql: string, params: unknown[] = []): T | undefined {
        const stmt = db.prepare(sql);
        return stmt.get(...(params as (string | number | null | Uint8Array)[])) as T | undefined;
      },
      all<T>(sql: string, params: unknown[] = []): T[] {
        const stmt = db.prepare(sql);
        return stmt.all(...(params as (string | number | null | Uint8Array)[])) as T[];
      },
      persist() {
        // DatabaseSync writes directly to file
      },
    };
  }
}
