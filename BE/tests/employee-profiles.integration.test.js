const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const mysql = require('mysql2/promise');
const express = require('express');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

test('employee dossiers persist privately and document upload/download/delete use authenticated routes', async () => {
  const database = `gym_employee_profiles_test_${Date.now()}`;
  const config = {
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD || '',
  };
  const admin = await mysql.createConnection(config);
  let pool;
  let server;
  try {
    await admin.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4`);
    pool = mysql.createPool({ ...config, database });
    const baseDatabase = mysql.escapeId(process.env.DB_NAME);
    await pool.query(`CREATE TABLE taikhoan LIKE ${baseDatabase}.taikhoan`);
    await pool.query(`CREATE TABLE nhanvien LIKE ${baseDatabase}.nhanvien`);
    const migration = await fs.readFile(path.join(__dirname, '../sql/migration-employee-profiles.sql'), 'utf8');
    for (const sql of migration.split(';').map(value => value.trim()).filter(Boolean)) await pool.query(sql);
    await pool.query("INSERT INTO taikhoan (TaiKhoanID,Email,MatKhau,VaiTro,TrangThai) VALUES (1,'admin@example.test','test-only','ADMIN','ACTIVE'),(2,'staff@example.test','test-only','STAFF','ACTIVE')");
    await pool.query("INSERT INTO nhanvien (NhanVienID,TaiKhoanID,HoTen,TrangThai) VALUES (1,1,'Test administrator','ACTIVE'),(2,2,'Test employee','ACTIVE')");

    const modules = new Map();
    function load(relative) {
      const filename = path.resolve(__dirname, '..', relative);
      if (modules.has(filename)) return modules.get(filename);
      const localRequire = createRequire(filename);
      const exports = {};
      modules.set(filename, exports);
      const customRequire = name => {
        if (name === '../common/db') return { promise: () => pool, query: (...args) => pool.pool.query(...args) };
        if (name === './auth.route') return { login: () => {} };
        if (name === '../middleware/auth') return load('middleware/auth.js');
        if (name === '../controllers/admin-employees.controller') return load('controllers/admin-employees.controller.js');
        if (name === '../controllers/employee-documents.controller') return load('controllers/employee-documents.controller.js');
        return localRequire(name);
      };
      const module = { exports };
      return fs.readFile(filename, 'utf8').then(source => {
        vm.runInNewContext(source, { require: customRequire, module, exports, __dirname: path.dirname(filename), process, Buffer, console });
        modules.set(filename, module.exports);
        return module.exports;
      });
    }
    // Load dependencies first so synchronous require receives their exports.
    const auth = await load('middleware/auth.js');
    await load('controllers/admin-employees.controller.js');
    await load('controllers/employee-documents.controller.js');
    const router = await load('routes/admin-auth.route.js');
    const app = express();
    app.use(express.json());
    app.use('/auth/admin', router);
    server = await new Promise(resolve => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    const base = `http://127.0.0.1:${server.address().port}/auth/admin/employees`;
    const headers = { Authorization: `Bearer ${auth.signToken({ TaiKhoanID: 1 })}` };
    const staffHeaders = { Authorization: `Bearer ${auth.signToken({ TaiKhoanID: 2 })}` };
    const request = (route, options = {}) => fetch(base + route, { headers, ...options });
    const update = fields => request('/2', { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ HoTen: 'Test employee', TrangThai: 'ACTIVE', ...fields }) });

    assert.equal((await request('/2', { headers: {} })).status, 401);
    assert.equal((await request('/2', { headers: staffHeaders })).status, 403);
    const empty = await (await request('/2')).json();
    assert.equal(empty.CCCD, null);
    assert.deepEqual(empty.documents, []);
    const fields = {
      CCCD: '000000000001', DiaChiThuongTru: 'Test address', DiaChiCuTru: 'Test residence',
      LienHeKhanCapHoTen: 'Test contact', LienHeKhanCapQuanHe: 'Family', LienHeKhanCapSDT: '0900000000',
      QuaTrinhHocTap: 'Test education', KinhNghiemLamViec: 'Test experience',
      SoHopDong: 'TEST-001', LoaiHopDong: 'Test contract', NhiemVu: 'Test duties', MucLuong: '5000000.50',
      HopDongTuNgay: '2026-01-01', HopDongDenNgay: '2026-12-31', ThoiGianLamViec: 'Test shift',
      BangCapChungChi: 'Test qualification', HoSoSucKhoe: 'Test health record', NgayKhamSucKhoe: '2026-01-01',
      CamKetNoiQuy: 'Test commitment', NgayCamKet: '2026-01-01', BienBanBanGiao: 'Test handover', NgayBanGiao: '2026-01-01',
      HoSoDaoTao: 'Test first aid training', NgayDaoTao: '2026-01-01',
    };
    assert.equal((await update(fields)).status, 200);
    assert.equal((await update({})).status, 200);
    const saved = await (await request('/2')).json();
    for (const [key, value] of Object.entries(fields)) {
      if (!key.startsWith('Ngay') && !key.startsWith('HopDong')) assert.equal(saved[key], value, key);
    }
    assert.equal((await update({ HoTen: 'Should roll back', HopDongDenNgay: '2025-12-31' })).status, 400);
    assert.equal((await (await request('/2')).json()).HoTen, 'Test employee');
    const list = await (await request('')).json();
    assert(!Object.hasOwn(list[0], 'CCCD'));
    assert(!Object.hasOwn(list[0], 'MucLuong'));

    async function upload(file, filename, category = 'contract') {
      const body = new FormData();
      body.append('file', new Blob([file], { type: 'application/pdf' }), filename);
      return request(`/2/documents/${category}`, { method: 'POST', body });
    }
    assert.equal((await upload('not a pdf', 'fake.pdf')).status, 400);
    assert.equal((await upload('%PDF-1.4 test', 'fake.png')).status, 400);
    assert.equal((await upload('', 'empty.pdf')).status, 400);
    assert.equal((await upload(Buffer.alloc(10 * 1024 * 1024 + 1), 'large.pdf')).status, 400);
    assert.equal((await upload('%PDF-1.4 test', 'test.pdf', 'invalid')).status, 400);
    const bytes = '%PDF-1.4\nTest fixture\n%%EOF';
    const uploaded = await upload(bytes, 'hợp-đồng-test.pdf');
    assert.equal(uploaded.status, 201, await uploaded.clone().text());
    const document = await uploaded.json();
    assert.equal(document.TenTep, 'hợp-đồng-test.pdf');
    assert(!Object.hasOwn(document, 'TenLuuTru'));
    const downloadRoute = `/2/documents/${document.TaiLieuID}`;
    assert.equal((await request(downloadRoute, { headers: {} })).status, 401);
    assert.equal((await request(downloadRoute, { headers: staffHeaders })).status, 403);
    assert.equal((await request(`/1/documents/${document.TaiLieuID}`)).status, 404);
    const downloaded = await request(downloadRoute);
    assert.equal(downloaded.status, 200);
    assert.equal(downloaded.headers.get('cache-control'), 'no-store');
    assert.equal(await downloaded.text(), bytes);
    const withDocuments = await (await request('/2')).json();
    assert.equal(withDocuments.documents.length, 1);
    assert(!Object.hasOwn(withDocuments.documents[0], 'TenLuuTru'));
    assert.equal((await request(downloadRoute, { method: 'DELETE' })).status, 200);
    assert.equal((await request(downloadRoute)).status, 404);
    assert.deepEqual((await (await request('/2')).json()).documents, []);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (pool) {
      const [files] = await pool.query('SELECT TenLuuTru FROM tailieunhanvien').catch(() => [[]]);
      for (const file of files) {
        if (/^[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(file.TenLuuTru)) await fs.unlink(path.join(__dirname, '../storage/employee-documents', file.TenLuuTru)).catch(() => {});
      }
      await pool.end();
    }
    assert(/^gym_employee_profiles_test_\d+$/.test(database));
    await admin.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await admin.end();
  }
});
