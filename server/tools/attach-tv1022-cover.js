// Attaches the source-controlled illustrative cover image to the AUDIT-TEST rental TV-1022.
//
//   npm run attach-tv1022-cover
//
// TV-1022 exists only in a local database (it was created during testing), so the image cannot be
// set through the seed data. This script changes just that one listing, in place, using the same
// storage code as the server (file or PostgreSQL). It never exports, replaces or resets the data.
// - Stop the server first (it refuses to run while the server is running, like create-admin).
// - Safe to run more than once: the image is only added once and the note only once.
// - If TV-1022 is not in this database, nothing is changed.
import 'dotenv/config';
import { fileRead, fileWrite, migrate, pgConnect, pgEnsureSchema, pgReadAll, pgWriteDiff, refuseIfServerRunning } from '../backend.js';

const LISTING_ID = 'TV-1022';
const COVER = '/img/bright-2bhk-living-room-madhapur.png'; // client/public/img, shipped with the build
const NOTE = 'Photo: illustrative image for this test listing, not a photograph of the actual flat.';

await refuseIfServerRunning('change listing photos');

const usePg = !!process.env.DATABASE_URL;
let pool, persisted = {}, data;
if (usePg) {
  pool = await pgConnect();
  await pgEnsureSchema(pool);
  const r = await pgReadAll(pool);
  persisted = r.persisted;
  data = r.data;
} else data = fileRead();
if (!data) { console.log('No data yet (start the server once first). Nothing changed.'); process.exit(0); }
migrate(data);

const p = (data.properties || []).find((x) => x.id === LISTING_ID);
if (!p) {
  console.log(`${LISTING_ID} is not in this database. Nothing changed.`);
  if (pool) await pool.end();
  process.exit(0);
}

const before = JSON.stringify({ images: p.images, description: p.description });
p.images = [COVER, ...(p.images || []).filter((src) => src !== COVER)];
if (!String(p.description || '').includes(NOTE)) p.description = `${String(p.description || '').trim()}${p.description ? '\n\n' : ''}${NOTE}`;
if (JSON.stringify({ images: p.images, description: p.description }) === before) {
  console.log(`${LISTING_ID} already uses the illustrative cover. Nothing changed.`);
  if (pool) await pool.end();
  process.exit(0);
}
p.updatedAt = new Date().toISOString();

try {
  if (usePg) { await pgWriteDiff(pool, data, persisted); await pool.end(); } else fileWrite(data);
} catch (e) { console.error('Could not save:', e.message); process.exit(1); }
console.log(`${LISTING_ID}: cover set to ${COVER} (other photos kept after it) and the illustrative-image note added to the description.`);
