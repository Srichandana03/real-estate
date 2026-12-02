// Data storage. Two back ends, same interface:
//   - PostgreSQL  when DATABASE_URL is set in .env  (recommended for real use)
//   - a JSON file when it is not                    (zero-setup default)
//
// The server keeps the data in memory (`db.data`). A request that changes something must call
// `await db.commit()` before it answers. commit() writes to the backend; if the write fails, the
// in-memory data is put back exactly as it was after the last successful commit and the caller
// gets a StorageError, so nothing that was not saved ever looks saved.
// Work that must only happen once the data is safely stored (emails, WhatsApp, SMS) is queued
// with db.afterCommit(fn); it is dropped if the commit fails.
import fs from 'fs';
import path from 'path';
import { buildSeed } from './seed.js';
import {
  BACKUP_DIR, DATA_DIR, StorageError, counts, describeError, fileRead, fileWrite, migrate,
  pgConnect, pgEnsureSchema, pgReadAll, pgWriteDiff, removePidFile, writeBackup,
} from './backend.js';

export { DATA_DIR, StorageError };
const usePg = !!process.env.DATABASE_URL;

let data;
let pool = null;
let persisted = {};
let lastGood = '';

function fail(msg) {
  console.error(`\n  TerraVana could not start.\n  ${msg.split('\n').join('\n  ')}\n`);
  process.exit(1);
}

async function init() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (usePg) {
    pool = await pgConnect();
    await pgEnsureSchema(pool);
    const loaded = await pgReadAll(pool);
    persisted = loaded.persisted;
    if (loaded.data) data = loaded.data;
    else {
      // Empty database: bring across an existing db.json if there is one, otherwise the demo data.
      const fromFile = fileRead();
      data = fromFile || buildSeed();
      console.log(fromFile ? '  PostgreSQL was empty — copying the data from server/data/db.json.' : '  PostgreSQL was empty — loading the demo listings.');
    }
    migrate(data);
    try { await pgWriteDiff(pool, data, persisted); } catch (e) { throw new StorageError(`Could not write the initial data to PostgreSQL: ${describeError(e)}`); }
    // Read back what was written so we know the database really holds it.
    const check = await pgReadAll(pool);
    const want = counts(data), got = counts(check.data);
    if (JSON.stringify(want) !== JSON.stringify(got)) throw new StorageError(`PostgreSQL verification failed: expected ${JSON.stringify(want)}, found ${JSON.stringify(got)}.`);
  } else {
    data = fileRead();
    if (!data) data = buildSeed();
    if (migrate(data) || !fs.existsSync(path.join(DATA_DIR, 'db.json'))) fileWrite(data);
  }
  lastGood = JSON.stringify(data);
}

try { await init(); } catch (e) { fail(e instanceof StorageError ? e.message : `Storage start-up failed: ${describeError(e)}`); }

let queue = Promise.resolve();
let afterHooks = [];

async function write() {
  try {
    if (usePg) await pgWriteDiff(pool, data, persisted);
    else fileWrite(data);
  } catch (e) {
    console.error(`Database write failed — the change was not saved and has been undone: ${describeError(e)}`);
    data = JSON.parse(lastGood);
    afterHooks = [];
    throw new StorageError('We could not save that just now. Nothing was changed — please try again in a moment.');
  }
  lastGood = JSON.stringify(data);
  const hooks = afterHooks; afterHooks = [];
  // Run in the background so a slow mail server never delays the response.
  for (const h of hooks) Promise.resolve().then(h).catch((e) => console.error('After-save task failed:', e.message));
}

export const db = {
  get data() { return data; },
  backend: usePg ? 'PostgreSQL' : 'file (server/data/db.json)',
  isPg: usePg,
  commit() { const p = queue.then(write, write); queue = p.catch(() => {}); return p; },
  afterCommit(fn) { afterHooks.push(fn); },
  nextId(kind, prefix) { data.counters[kind] = (data.counters[kind] || 1000) + 1; return `${prefix}-${data.counters[kind]}`; },
};

// ---------- automatic data snapshots ----------
// Once a day (and at start-up if today's is missing) the data is written to
// server/backups/auto-YYYY-MM-DD/ with a checksum manifest. The newest 14 are kept.
// Uploaded files are not included; `npm run backup` makes a full copy with uploads.
export function autoSnapshot() {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const dir = path.join(BACKUP_DIR, `auto-${day}`);
    if (fs.existsSync(path.join(dir, 'manifest.json'))) return;
    writeBackup(dir, JSON.parse(lastGood), { backend: usePg ? 'postgresql' : 'file', withUploads: false, kind: 'auto' });
    const autos = fs.readdirSync(BACKUP_DIR).filter((d) => /^auto-\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    for (const old of autos.slice(0, -14)) fs.rmSync(path.join(BACKUP_DIR, old), { recursive: true, force: true });
  } catch (e) { console.error('Automatic snapshot failed:', e.message); }
}

const bye = async () => {
  await queue;
  await pool?.end().catch(() => {});
  removePidFile();
  process.exit(0);
};
process.on('SIGINT', bye);
process.on('SIGTERM', bye);
process.on('exit', removePidFile);
