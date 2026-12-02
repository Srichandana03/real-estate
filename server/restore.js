// Restore a backup made by `npm run backup` into THIS installation's configured storage
// (server/data/db.json, or PostgreSQL when DATABASE_URL is set) and server/uploads.
//
//   npm run restore -- server/backups/2026-12-01T10-00-00
//   npm run restore -- <backup folder> --force     replace existing data (a safety backup is made first)
//
// Every checksum is verified before anything is written. Stop the server first.
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { BACKUP_DIR, UPLOAD_DIR, counts, fileWrite, migrate, pgConnect, pgReadAll, pgReplaceAll, readBackup, readCurrent, refuseIfServerRunning, stamp, writeBackup } from './backend.js';

const src = process.argv.slice(2).find((a) => !a.startsWith('--'));
const force = process.argv.includes('--force');
if (!src) { console.error('Usage: npm run restore -- <backup folder> [--force]'); process.exit(1); }
await refuseIfServerRunning('restore a backup');

try {
  const { manifest, data } = readBackup(path.resolve(src));
  console.log(`Backup from ${manifest.createdAt} (${manifest.backend}) — checksums OK.`);

  const current = await readCurrent();
  const hasUploads = fs.existsSync(UPLOAD_DIR) && fs.readdirSync(UPLOAD_DIR, { recursive: true }).some((f) => fs.statSync(path.join(UPLOAD_DIR, String(f))).isFile());
  if ((current.data || hasUploads) && !force) {
    console.error(`This installation already has data (${current.data ? Object.entries(counts(current.data)).map(([k, v]) => `${k} ${v}`).join(', ') : 'uploaded files'}).\nRe-run with --force to replace it. A safety backup of the current data is taken first.`);
    process.exit(1);
  }
  if (current.data || hasUploads) {
    const safety = path.join(BACKUP_DIR, `before-restore-${stamp()}`);
    writeBackup(safety, current.data || {}, { backend: current.backend, withUploads: true, kind: 'before-restore' });
    console.log(`Safety backup of the current data: ${safety}`);
  }

  migrate(data);
  if (process.env.DATABASE_URL) {
    const pool = await pgConnect();
    await pgReplaceAll(pool, data);
    const got = counts((await pgReadAll(pool)).data);
    await pool.end();
    if (JSON.stringify(got) !== JSON.stringify(counts(data))) throw new Error(`verification failed: expected ${JSON.stringify(counts(data))}, found ${JSON.stringify(got)}`);
  } else fileWrite(data);

  if (manifest.uploads) {
    for (const sub of ['public', 'private']) fs.rmSync(path.join(UPLOAD_DIR, sub), { recursive: true, force: true });
    for (const f of manifest.uploads) {
      const dst = path.join(UPLOAD_DIR, f.path);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(path.resolve(src), 'uploads', f.path), dst);
    }
    for (const sub of ['public', 'private']) fs.mkdirSync(path.join(UPLOAD_DIR, sub), { recursive: true });
  }
  console.log(`Restored into ${process.env.DATABASE_URL ? 'PostgreSQL' : 'server/data/db.json'}: ${Object.entries(counts(data)).map(([k, v]) => `${k} ${v}`).join(', ')}; uploaded files: ${manifest.uploads ? manifest.uploads.length : 'not included in this backup (left unchanged)'}.\nSigned-in sessions from the old installation will need to sign in again if JWT_SECRET differs.`);
} catch (e) { console.error('Restore failed:', e.message); process.exit(1); }
