// Low-level storage helpers shared by the server (store.js) and the maintenance scripts
// (create-admin, backup, restore, reset). Nothing here runs on import.
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_DIR = __dirname;
export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOAD_DIR = path.join(__dirname, 'uploads');
export const BACKUP_DIR = path.join(__dirname, 'backups');
export const DB_FILE = path.join(DATA_DIR, 'db.json');
export const SCHEMA_VERSION = 4;

// Each of these becomes one PostgreSQL table: id (primary key) + data (JSONB) + a few
// generated columns so the common fields can be indexed and queried with plain SQL.
export const TABLES = {
  properties: { listing_type: 'listingType', category: 'category', city: 'city', status: 'status', approval: 'approval' },
  plantations: { city: 'city', status: 'status' },
  projects: { category: 'category', city: 'city' },
  leads: { type: 'type', status: 'status', source: 'source', phone: 'phone' },
  visits: { status: 'status', visit_date: 'date' },
  submissions: { status: 'status' },
  users: { email: 'email', role: 'role' },
  notifications: {},
  tasks: { lead_id: 'leadId', status: 'status', assignee_id: 'assigneeId', due_date: 'dueDate' },
  ledger: { plantation_id: 'plantationId', entry_date: 'date', entry_type: 'type' },
  milestones: { plantation_id: 'plantationId', milestone_date: 'date' },
  templates: { kind: 'kind' },
  agreements: { user_id: 'userId', status: 'status', kind: 'kind' },
  payments: { user_id: 'userId', status: 'status' },
};
export const CONFIG_KEYS = ['settings', 'amenities', 'counters', 'meta'];

export class StorageError extends Error {}
// Node reports refused connections as an AggregateError with an empty message; show the codes.
export const describeError = (e) => e?.message || [...new Set((e?.errors || []).map((x) => `${x.code || ''} ${x.address || ''}:${x.port || ''}`.trim()))].join(', ') || e?.code || String(e);

// ---------- file backend ----------
// Returns null when there is no file yet. A file that exists but cannot be read is an error:
// we never silently replace it with demo data.
export function fileRead(file = DB_FILE) {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  try { return JSON.parse(text); } catch (e) {
    throw new StorageError(`${file} exists but is not valid JSON (${e.message}). It has not been changed. Restore it from a backup (npm run restore) or move it aside to start fresh.`);
  }
}
// Atomic replace: write a temporary file, flush it to disk, then rename over the old one.
export function fileWrite(data, file = DB_FILE) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, JSON.stringify(data, null, 1)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  try { fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}

// ---------- PostgreSQL backend ----------
export async function pgConnect(url = process.env.DATABASE_URL) {
  const { default: pg } = await import('pg');
  const ssl = /sslmode=require/.test(url) || process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined;
  const pool = new pg.Pool({ connectionString: url, ssl, connectionTimeoutMillis: 10000 });
  // Without this, a dropped idle connection would crash the whole process.
  pool.on('error', (e) => console.error('PostgreSQL connection error:', e.message));
  try { await pool.query('SELECT 1'); } catch (e) {
    await pool.end().catch(() => {});
    // Refused connections arrive as an AggregateError with an empty message; show the codes instead.
    const why = describeError(e);
    let host = '';
    try { const u = new URL(url); host = ` at ${u.hostname}:${u.port || 5432}`; } catch { /* unparsable URL */ }
    throw new StorageError(`Could not connect to PostgreSQL${host}: ${why}.\n  Check that PostgreSQL is running and DATABASE_URL in .env is correct, or remove DATABASE_URL to use the built-in file storage.`);
  }
  const { rows } = await pool.query("SELECT current_setting('server_encoding') AS server, current_setting('client_encoding') AS client, current_database() AS db");
  const enc = rows[0];
  if (enc.server !== 'UTF8') {
    await pool.end().catch(() => {});
    throw new StorageError(`Database "${enc.db}" uses the ${enc.server} encoding. TerraVana needs UTF8 (listings contain characters such as ₹ and —).\n  Create a UTF-8 database and point DATABASE_URL at it, for example:\n    CREATE DATABASE terravana ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0;`);
  }
  if (enc.client !== 'UTF8') await pool.query("SET client_encoding = 'UTF8'");
  return pool;
}

export async function pgEnsureSchema(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [t, cols] of Object.entries(TABLES)) {
      const gen = Object.entries(cols).map(([c, k]) => `, ${c} TEXT GENERATED ALWAYS AS (data->>'${k}') STORED`).join('');
      await client.query(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, data JSONB NOT NULL${gen}, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
      for (const c of Object.keys(cols)) await client.query(`CREATE INDEX IF NOT EXISTS ${t}_${c}_idx ON ${t} (${c})`);
    }
    await client.query('CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(email))');
    await client.query('CREATE TABLE IF NOT EXISTS app_config (key TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw new StorageError(`Could not create the PostgreSQL tables: ${e.message}`);
  } finally { client.release(); }
}

// Reads everything. Returns { data, persisted } where data is null for an empty database and
// persisted is a snapshot (table -> Map(id -> JSON text)) used to write only what changed.
export async function pgReadAll(pool) {
  const data = {}, persisted = {};
  for (const t of Object.keys(TABLES)) {
    const { rows } = await pool.query(`SELECT id, data FROM ${t} ORDER BY data->>'createdAt' DESC NULLS LAST, id`);
    data[t] = rows.map((r) => r.data);
    persisted[t] = new Map(rows.map((r) => [r.id, JSON.stringify(r.data)]));
  }
  const cfg = await pool.query('SELECT key, data FROM app_config');
  cfg.rows.forEach((r) => { data[r.key] = r.data; });
  persisted.app_config = new Map(cfg.rows.map((r) => [r.key, JSON.stringify(r.data)]));
  return { data: data.settings ? data : null, persisted };
}

// Writes the difference between `data` and `persisted` in one transaction. Throws on any
// failure; `persisted` is only updated after COMMIT succeeds, so it always matches the database.
export async function pgWriteDiff(pool, data, persisted) {
  const ops = [], after = [];
  for (const t of Object.keys(TABLES)) {
    const old = persisted[t] || new Map();
    const seen = new Set();
    for (const row of data[t] || []) {
      const json = JSON.stringify(row);
      seen.add(row.id);
      if (old.get(row.id) === json) continue;
      ops.push([`INSERT INTO ${t} (id, data) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`, [row.id, json]]);
      after.push(() => { (persisted[t] ||= new Map()).set(row.id, json); });
    }
    for (const id of old.keys()) if (!seen.has(id)) { ops.push([`DELETE FROM ${t} WHERE id = $1`, [id]]); after.push(() => persisted[t].delete(id)); }
  }
  for (const k of CONFIG_KEYS) {
    if (data[k] === undefined) continue;
    const json = JSON.stringify(data[k]);
    if (persisted.app_config?.get(k) === json) continue;
    ops.push(['INSERT INTO app_config (key, data) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = now()', [k, json]]);
    after.push(() => { (persisted.app_config ||= new Map()).set(k, json); });
  }
  if (!ops.length) return 0;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [sql, params] of ops) await client.query(sql, params);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
  after.forEach((f) => f());
  return ops.length;
}

// Used by restore: replace every row in one transaction.
export async function pgReplaceAll(pool, data) {
  await pgEnsureSchema(pool);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const t of Object.keys(TABLES)) {
      await client.query(`DELETE FROM ${t}`);
      for (const row of data[t] || []) await client.query(`INSERT INTO ${t} (id, data) VALUES ($1, $2::jsonb)`, [row.id, JSON.stringify(row)]);
    }
    await client.query('DELETE FROM app_config');
    for (const k of CONFIG_KEYS) if (data[k] !== undefined) await client.query('INSERT INTO app_config (key, data) VALUES ($1, $2::jsonb)', [k, JSON.stringify(data[k])]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { client.release(); }
}

// Reads the current data from whichever backend is configured, without changing anything.
export async function readCurrent() {
  if (!process.env.DATABASE_URL) return { backend: 'file', data: fileRead() };
  const pool = await pgConnect();
  try { await pgEnsureSchema(pool); return { backend: 'postgresql', data: (await pgReadAll(pool)).data }; } finally { await pool.end().catch(() => {}); }
}

// ---------- data upgrades (idempotent; run on every start) ----------
// Passwords that shipped in earlier versions of the README. Accounts still using one of them
// must choose a new password at their next sign-in.
const RETIRED_DEFAULT_PASSWORDS = ['Admin@123', 'Sales@123'];
export const isRetiredDefault = (pw) => RETIRED_DEFAULT_PASSWORDS.includes(String(pw));

export function migrate(data) {
  const before = JSON.stringify(data);
  for (const k of [...Object.keys(TABLES)]) data[k] ??= [];
  data.counters ??= {};
  data.meta ??= {};
  for (const u of data.users) {
    u.savedSearches ??= [];
    u.notifications ??= [];
    u.saved ??= [];   // saved property ids (signed-in users; guests keep theirs in the browser)
    u.compare ??= []; // up to three property ids
    u.tokenVersion ??= 0;
    // Accounts created before email verification existed start unverified, so they cannot
    // claim enquiries by email until the owner proves the address. Staff accounts are internal.
    u.emailVerified ??= ['admin', 'sales'].includes(u.role);
    if (u.mustChangePassword === undefined) u.mustChangePassword = ['admin', 'sales'].includes(u.role) && RETIRED_DEFAULT_PASSWORDS.some((pw) => u.passwordHash && bcrypt.compareSync(pw, u.passwordHash));
  }
  for (const u of data.users) u.investments ??= [];
  data.meta.schemaVersion = SCHEMA_VERSION;
  return JSON.stringify(data) !== before;
}

// ---------- "is the server running?" lock ----------
// The server keeps all data in memory, so maintenance scripts must not write while it runs.
// The server writes {pid, port, instance} here; scripts confirm it is really this server (and not
// a stale file whose PID now belongs to something else) by asking /api/health for the instance id.
export const PID_FILE = path.join(DATA_DIR, '.server.pid');
export const INSTANCE_ID = crypto.randomBytes(8).toString('hex');
export function writePidFile(port) { fs.writeFileSync(PID_FILE, JSON.stringify({ pid: process.pid, port: Number(port), instance: INSTANCE_ID })); }
export function removePidFile() {
  try { if (JSON.parse(fs.readFileSync(PID_FILE, 'utf8')).instance === INSTANCE_ID) fs.rmSync(PID_FILE); } catch { /* not ours or already gone */ }
}
export async function serverRunning() {
  let info;
  try { info = JSON.parse(fs.readFileSync(PID_FILE, 'utf8')); } catch { return 0; }
  try { process.kill(info.pid, 0); } catch { return 0; }
  try {
    const r = await fetch(`http://127.0.0.1:${info.port}/api/health`, { signal: AbortSignal.timeout(1500) });
    const j = await r.json();
    return j.instance === info.instance ? info.pid : 0;
  } catch { return 0; }
}
export async function refuseIfServerRunning(what) {
  const pid = await serverRunning();
  if (pid) { console.error(`\n  The TerraVana server is running (process ${pid}). Stop it (Ctrl + C) before you ${what}.\n`); process.exit(1); }
}

// ---------- backups ----------
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}
export const counts = (data) => Object.fromEntries(Object.keys(TABLES).map((t) => [t, (data?.[t] || []).length]));

// Writes <dir>/data.json, optional <dir>/uploads/**, and <dir>/manifest.json with SHA-256 of everything.
export function writeBackup(dir, data, { backend, withUploads = true, kind = 'manual' } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const json = JSON.stringify(data, null, 1);
  fs.writeFileSync(path.join(dir, 'data.json'), json);
  const files = [];
  if (withUploads) {
    for (const rel of listFiles(UPLOAD_DIR)) {
      const src = path.join(UPLOAD_DIR, rel), dst = path.join(dir, 'uploads', rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      const buf = fs.readFileSync(dst);
      files.push({ path: rel, bytes: buf.length, sha256: sha256(buf) });
    }
  }
  const manifest = { format: 'terravana-backup', version: 1, kind, createdAt: new Date().toISOString(), backend, schemaVersion: data?.meta?.schemaVersion || 1, counts: counts(data), data: { bytes: Buffer.byteLength(json), sha256: sha256(json) }, uploads: withUploads ? files : null };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1));
  return manifest;
}

// Checks every hash in a backup. Returns { manifest, data } or throws.
export function readBackup(dir) {
  const mf = path.join(dir, 'manifest.json');
  if (!fs.existsSync(mf)) throw new StorageError(`${dir} is not a TerraVana backup (manifest.json is missing).`);
  const manifest = JSON.parse(fs.readFileSync(mf, 'utf8'));
  if (manifest.format !== 'terravana-backup') throw new StorageError('manifest.json is not a TerraVana backup manifest.');
  const json = fs.readFileSync(path.join(dir, 'data.json'));
  if (sha256(json) !== manifest.data.sha256) throw new StorageError('data.json does not match its checksum — the backup is damaged.');
  for (const f of manifest.uploads || []) {
    const p = path.join(dir, 'uploads', f.path);
    if (!fs.existsSync(p) || sha256(fs.readFileSync(p)) !== f.sha256) throw new StorageError(`Uploaded file ${f.path} is missing or damaged in the backup.`);
  }
  return { manifest, data: JSON.parse(json) };
}

export const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
