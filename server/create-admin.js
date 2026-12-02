// Create the first admin, reset a staff password, or remove a staff account.
//
//   npm run create-admin                              asks for email, name and password
//   npm run create-admin -- --email you@example.com --name "Your Name"
//   npm run create-admin -- --email sales@example.com --role sales
//   npm run create-admin -- --email old@example.com --remove
//
// The password is typed at a hidden prompt (or taken from the ADMIN_PASSWORD environment variable
// for unattended setups). It is never accepted as a command-line argument, so it does not end up in
// shell history or process lists, and it is never printed.
// Stop the server first: it keeps the data in memory and would overwrite the change.
import 'dotenv/config';
import readline from 'readline';
import bcrypt from 'bcryptjs';
import { fileRead, fileWrite, isRetiredDefault, migrate, pgConnect, pgEnsureSchema, pgReadAll, pgWriteDiff, refuseIfServerRunning } from './backend.js';
import { buildSeed } from './seed.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = (k) => args.includes(`--${k}`);

// One reader for every prompt (so piped input works too). While a hidden prompt is active,
// typed characters are not echoed.
let rl = null, muted = false;
const queued = [], waiting = [];
function reader() {
  if (rl) return rl;
  rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  rl._writeToOutput = (s) => { if (!muted) process.stdout.write(s); };
  rl.on('line', (l) => (waiting.length ? waiting.shift()(l.trim()) : queued.push(l.trim())));
  rl.on('close', () => { while (waiting.length) waiting.shift()(''); });
  return rl;
}
function ask(q, { hidden = false } = {}) {
  reader();
  process.stdout.write(q);
  muted = hidden;
  return new Promise((resolve) => {
    const done = (a) => { muted = false; if (hidden) process.stdout.write('\n'); resolve(a); };
    queued.length ? done(queued.shift()) : waiting.push(done);
  });
}

await refuseIfServerRunning('change staff accounts');

const usePg = !!process.env.DATABASE_URL;
let pool, persisted = {}, data;
if (usePg) {
  pool = await pgConnect();
  await pgEnsureSchema(pool);
  const r = await pgReadAll(pool);
  persisted = r.persisted;
  data = r.data || buildSeed();
} else data = fileRead() || buildSeed();
migrate(data);

const email = (opt('email') || await ask('Admin email: ')).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { console.error('That is not a valid email address.'); process.exit(1); }
const existing = data.users.find((u) => u.email === email);

if (flag('remove')) {
  if (!existing || !['admin', 'sales'].includes(existing.role)) { console.error('No staff account with that email.'); process.exit(1); }
  if (existing.role === 'admin' && data.users.filter((u) => u.role === 'admin').length === 1) { console.error('Refusing to remove the only admin account. Create another admin first.'); process.exit(1); }
  data.users = data.users.filter((u) => u !== existing);
} else {
  const role = opt('role') || existing?.role || 'admin';
  if (!['admin', 'sales'].includes(role)) { console.error('--role must be admin or sales.'); process.exit(1); }
  if (existing && !['admin', 'sales'].includes(existing.role) && !flag('promote')) {
    console.error(`${email} is a ${existing.role} account. Add --promote if you really want to turn it into a staff account.`); process.exit(1);
  }
  const name = opt('name') || existing?.name || await ask('Full name: ');
  let password = process.env.ADMIN_PASSWORD || '';
  if (!password) {
    password = await ask('New password (at least 10 characters, hidden): ', { hidden: true });
    const again = await ask('Type it again: ', { hidden: true });
    if (password !== again) { console.error('The two passwords do not match.'); process.exit(1); }
  }
  if (password.length < 10) { console.error('The password must be at least 10 characters.'); process.exit(1); }
  if (isRetiredDefault(password) || password.toLowerCase() === email) { console.error('That password is not allowed. Please choose another.'); process.exit(1); }
  const hash = bcrypt.hashSync(password, 10);
  if (existing) Object.assign(existing, { name, role, passwordHash: hash, mustChangePassword: false, emailVerified: true, tokenVersion: (existing.tokenVersion || 0) + 1 });
  else {
    data.counters.user = (data.counters.user || 1000) + 1;
    data.users.push({ id: `U-${data.counters.user}`, name, email, phone: '', role, passwordHash: hash, emailVerified: true, mustChangePassword: false, tokenVersion: 0, savedSearches: [], notifications: [], createdAt: new Date().toISOString() });
  }
}

try {
  if (usePg) { await pgWriteDiff(pool, data, persisted); await pool.end(); } else fileWrite(data);
} catch (e) { console.error('Could not save:', e.message); process.exit(1); }
rl?.close();
console.log(flag('remove') ? `Removed ${email}.` : existing ? `Updated ${email}. Other sessions for this account have been signed out.` : `Created ${opt('role') || 'admin'} account ${email}. Start the server with npm start and sign in at /admin.`);
