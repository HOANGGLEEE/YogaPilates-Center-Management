const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hashPassword, verifyPassword, isHash } = require('../common/password');
const dbPath = require.resolve('../common/db');
let authAccount;
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
  query(_sql, _params, callback) { callback(null, authAccount ? [authAccount] : []); },
  promise() { return { query: async () => [[]] }; },
} };
process.env.AUTH_TOKEN_SECRET = 'test-only-secret-with-enough-entropy';
const { requireRole, signToken } = require('../middleware/auth');

test('legacy password verifies once and bcrypt verifies afterwards', async () => {
  assert.equal(await verifyPassword('Legacy123!', 'Legacy123!'), true);
  const hash = await hashPassword('Legacy123!');
  assert.equal(isHash(hash), true);
  assert.equal(await verifyPassword('Legacy123!', hash), true);
  assert.equal(await verifyPassword('wrong', hash), false);
});

test('role authorization rejects customer admin access', () => {
  const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json() { return this; } });
  let next = false;
  const admin = response();
  requireRole('ADMIN')({ auth: { VaiTro: 'CUSTOMER' } }, admin, () => { next = true; });
  assert.equal(admin.code, 403);
  assert.equal(next, false);
});

test('clients use backend auth and the account router exposes no generic CRUD', () => {
  const root = path.join(__dirname, '..', '..');
  const mobile = fs.readFileSync(path.join(root, 'Mobile/src/context/AuthContext.tsx'), 'utf8');
  const route = fs.readFileSync(path.join(root, 'BE/routes/taikhoan.route.js'), 'utf8');
  const website = fs.readFileSync(path.join(root, 'Website/src/services/catalog.ts'), 'utf8');
  assert.doesNotMatch(mobile, /getAccounts\(|\.MatKhau\s*===|const SEED/);
  assert.match(mobile, /restoreAccount\(\)/);
  // Staff accounts are managed through /auth/admin/employees; /taikhoan only registers members and changes passwords.
  assert.deepEqual(route.match(/router\.\w+\('[^']+'/g), ["router.post('/register'", "router.post('/:TaiKhoanID/change-password'"]);
  assert.match(website, /adminFetch/);
});

test('change password verifies old hash and stores a new hash', async () => {
  const model = require('../models/taikhoan.model');
  const controller = require('../controllers/taikhoan.controller');
  const oldGet = model.getPasswordById, oldChange = model.changePassword;
  const currentHash = await hashPassword('Current123!');
  let stored;
  model.getPasswordById = (_id, callback) => callback(null, [{ TaiKhoanID: 5, MatKhau: currentHash, TrangThai: 'ACTIVE' }]);
  model.changePassword = (_id, password, callback) => { stored = password; callback(null, true); };
  try {
    await new Promise((resolve, reject) => {
      const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { try { assert.equal(this.statusCode, 200); assert.ok(body.message); resolve(); } catch (error) { reject(error); } } };
      controller.changePassword({ params: { TaiKhoanID: 5 }, body: { MatKhauHienTai: 'Current123!', MatKhauMoi: 'Next4567!' } }, res);
    });
    assert.equal(isHash(stored), true);
    assert.equal(await verifyPassword('Next4567!', stored), true);
  } finally { model.getPasswordById = oldGet; model.changePassword = oldChange; }
});

test('reset password route hashes before database update', () => {
  const source = fs.readFileSync(path.join(__dirname, '../routes/recovery.route.js'), 'utf8');
  assert.match(source, /await hashPassword\(password\)/);
});

test('protected API rejects anonymous, CUSTOMER admin access, and account 5 reading 7', async () => {
  authAccount = { TaiKhoanID: 5, Email: 'member@example.test', VaiTro: 'CUSTOMER', TrangThai: 'ACTIVE' };
  const app = require('../app');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Authorization: `Bearer ${signToken(authAccount)}` };
  try {
    assert.equal((await fetch(`${base}/taikhoan`)).status, 401);
    assert.equal((await fetch(`${base}/taikhoan`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/hoivien/account/7`, { headers })).status, 403);
    // Checkout uses the account id in the path: another member's cart and contact details must stay private.
    assert.equal((await fetch(`${base}/donhang/checkout/7`, { headers })).status, 403);
    assert.equal((await fetch(`${base}/donhang/checkout/7`, { method: 'POST', headers })).status, 403);
    // Renewals are created by staff on the website; members must not renew someone else's registration.
    assert.equal((await fetch(`${base}/dangkygoitap/9/renew`, { method: 'POST', headers })).status, 403);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('admin member update only accepts profile fields', async () => {
  const model = require('../models/hoivien.model');
  const controller = require('../controllers/hoivien.controller');
  const original = model.update;
  let saved;
  model.update = (fields, _id, callback) => { saved = fields; callback(null, { message: 'ok' }); };
  try {
    const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });
    const ok = response();
    controller.update({ params: { HoiVienID: '3' }, body: { AnhDaiDien: '/uploads/members/a.png', TaiKhoanID: 99, TrangThai: 'BLOCKED' } }, ok);
    assert.equal(ok.code, 200);
    assert.deepEqual(saved, { AnhDaiDien: '/uploads/members/a.png' });
    const empty = response();
    controller.update({ params: { HoiVienID: '3' }, body: { TaiKhoanID: 99 } }, empty);
    assert.equal(empty.code, 400);
  } finally { model.update = original; }
});

test('STAFF cannot reach admin-only APIs through a case-variant URL', async () => {
  authAccount = { TaiKhoanID: 6, Email: 'staff@example.test', VaiTro: 'STAFF', TrangThai: 'ACTIVE' };
  const app = require('../app');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Authorization: `Bearer ${signToken(authAccount)}`, 'Content-Type': 'application/json' };
  try {
    for (const prefix of ['/goitap', '/GoiTap', '/GOITAP']) {
      const response = await fetch(`${base}${prefix}/1`, { method: 'PUT', headers, body: JSON.stringify({ TenGoi: 'Staff edit' }) });
      assert.equal(response.status, 403, prefix);
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});
