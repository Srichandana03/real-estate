// Admin sign-out: the session must end on the server, and private answers must not be cached.
//
// Runs against a TerraVana server you choose (never your data unless you point it there):
//   TV_TEST_URL=http://localhost:5000 TV_TEST_ADMIN_EMAIL=... TV_TEST_ADMIN_PASSWORD=... npm test
// Note: signing out ends every session of that admin account, as the app does.
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.TV_TEST_URL || '').replace(/\/$/, '');
const EMAIL = process.env.TV_TEST_ADMIN_EMAIL;
const PASSWORD = process.env.TV_TEST_ADMIN_PASSWORD;
const skip = !BASE || !EMAIL || !PASSWORD ? 'set TV_TEST_URL, TV_TEST_ADMIN_EMAIL and TV_TEST_ADMIN_PASSWORD' : false;

const call = (path, { token, method = 'GET', body } = {}) => fetch(BASE + path, {
  method,
  headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

test('admin sign-out ends the session on the server', { skip }, async () => {
  const login = await call('/api/auth/login', { method: 'POST', body: { email: EMAIL, password: PASSWORD } });
  assert.equal(login.status, 200, 'admin can sign in');
  const { token } = await login.json();

  const before = await call('/api/admin/stats', { token });
  assert.equal(before.status, 200, 'token works before signing out');
  assert.match(before.headers.get('cache-control') || '', /no-store/, 'admin answers are not cached by the browser');

  const out = await call('/api/auth/logout', { token, method: 'POST' });
  assert.equal(out.status, 200, 'sign-out succeeds');

  const after = await call('/api/admin/stats', { token });
  assert.equal(after.status, 401, 'the old token no longer opens admin data');
  const me = await call('/api/auth/me', { token });
  assert.notEqual(me.status, 200, 'the old token is no longer a signed-in session');
});

test('admin data needs sign-in', { skip }, async () => {
  const res = await call('/api/admin/stats');
  assert.equal(res.status, 401);
});
