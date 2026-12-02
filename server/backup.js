// Full backup: all data (from the file or PostgreSQL, whichever is configured) plus every uploaded
// file (public photos and private owner documents), with SHA-256 checksums in manifest.json.
//
//   npm run backup                       -> server/backups/<timestamp>/
//   npm run backup -- --out D:\backups\terravana-today
//
// Safe to run while the server is running: it only reads. Backups contain private owner documents
// and personal data — keep them somewhere access-controlled.
import 'dotenv/config';
import path from 'path';
import { BACKUP_DIR, readCurrent, stamp, writeBackup } from './backend.js';

const i = process.argv.indexOf('--out');
const dir = path.resolve(i > 0 ? process.argv[i + 1] : path.join(BACKUP_DIR, stamp()));
try {
  const { backend, data } = await readCurrent();
  if (!data) { console.error('There is no data to back up yet (start the server once first).'); process.exit(1); }
  const m = writeBackup(dir, data, { backend, withUploads: true });
  console.log(`Backup written to ${dir}\n  storage: ${backend}\n  records: ${Object.entries(m.counts).map(([k, v]) => `${k} ${v}`).join(', ')}\n  uploaded files: ${m.uploads.length}`);
} catch (e) { console.error('Backup failed:', e.message); process.exit(1); }
