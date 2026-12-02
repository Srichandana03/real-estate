// Clears saved data so the demo listings are loaded again on the next start.
// A full backup (data + uploads) is taken first, and the server must be stopped.
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { BACKUP_DIR, DB_FILE, readCurrent, refuseIfServerRunning, stamp, writeBackup } from './backend.js';

await refuseIfServerRunning('reset the data');
const current = await readCurrent().catch(() => ({ data: null }));
if (current.data) {
  const dir = path.join(BACKUP_DIR, `before-reset-${stamp()}`);
  writeBackup(dir, current.data, { backend: current.backend, withUploads: true, kind: 'before-reset' });
  console.log(`Backup of the current data: ${dir}`);
}
if (process.env.DATABASE_URL) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query('DROP TABLE IF EXISTS properties, plantations, projects, leads, visits, submissions, users, notifications, app_config');
  await pool.end();
  if (fs.existsSync(DB_FILE)) fs.renameSync(DB_FILE, DB_FILE + '.old');
  console.log('PostgreSQL tables dropped. Demo data will be loaded the next time the server starts.');
} else {
  if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
  console.log('Demo data reset. It will be re-created the next time the server starts.');
}
console.log('There is no admin account after a reset. Run: npm run create-admin');
