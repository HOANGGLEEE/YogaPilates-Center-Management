const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../controllers/warehouse-receipt.controller.js'), 'utf8');
function setup(failItems = false, { statusRows = 1, failStock = false } = {}) {
  const events = [];
  const connection = {
    beginTransaction: async () => events.push('begin'),
    commit: async () => events.push('commit'),
    rollback: async () => events.push('rollback'),
    release: () => events.push('release'),
    query: async (sql, params) => {
      if (sql.startsWith('UPDATE phieunhap')) { events.push('status'); return [{ affectedRows: statusRows }]; }
      if (sql.includes('INSERT INTO tonkho')) {
        events.push('stock');
        assert.deepEqual(Array.from(params), [9]); // params come from the vm realm
        assert.match(sql, /ON DUPLICATE KEY UPDATE SoLuongTon = SoLuongTon \+ t\.SoLuong/);
        if (failStock) throw new Error('simulated database failure');
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('FROM kho')) return [[{ KhoID: 1 }]];
      if (sql.includes('FROM nhanvien')) return [[{ NhanVienID: 2 }]];
      if (sql.includes('FROM sanpham')) return [[{ SanPhamID: 3 }]];
      if (sql.includes('INSERT INTO phieunhap')) { events.push('header'); return [{ insertId: 9 }]; }
      if (sql.includes('INSERT INTO chitietphieunhap')) {
        events.push('items');
        if (failItems) throw new Error('simulated database failure');
        return [{ affectedRows: 1 }];
      }
      throw new Error('Unexpected SQL');
    },
  };
  const context = { exports: {}, require: () => ({ promise: () => ({ getConnection: async () => connection }) }) };
  vm.runInNewContext(source, context);
  return { api: context.exports, events };
}
const input = () => ({ KhoID: 1, NhanVienID: 2, items: [{ SanPhamID: 3, SoLuong: 2, DonGia: 10.25 }] });
const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });
test('calculates totals and rejects duplicate, empty, negative and fractional quantity inputs', () => {
  const { api } = setup();
  assert.equal(api.validateReceipt(input()).TongTien, '20.50');
  assert.throws(() => api.validateReceipt({ ...input(), items: [] }));
  assert.throws(() => api.validateReceipt({ ...input(), items: [input().items[0], input().items[0]] }));
  for (const item of [{ SoLuong: -1 }, { SoLuong: 1.5 }, { DonGia: -1 }, { DonGia: 1.234 }]) {
    assert.throws(() => api.validateReceipt({ ...input(), items: [{ ...input().items[0], ...item }] }));
  }
});
test('commits header and items together', async () => {
  const { api, events } = setup(); const res = response();
  await api.create({ body: input() }, res);
  assert.equal(res.code, 201);
  assert.deepEqual(events, ['begin', 'header', 'items', 'commit', 'release']);
});
test('rolls back entire receipt when item insertion fails', async () => {
  const { api, events } = setup(true); const res = response();
  await api.create({ body: input() }, res);
  assert.equal(res.code, 500);
  assert.deepEqual(events, ['begin', 'header', 'items', 'rollback', 'release']);
});
test('completing a receipt adds its quantities to stock in the same transaction', async () => {
  const { api, events } = setup(); const res = response();
  await api.transition({ params: { PhieuNhapID: '9' }, body: { TrangThai: 'COMPLETED' } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(events, ['begin', 'status', 'stock', 'commit', 'release']);
});
test('cancelling a receipt never changes stock', async () => {
  const { api, events } = setup(); const res = response();
  await api.transition({ params: { PhieuNhapID: '9' }, body: { TrangThai: 'CANCELLED' } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(events, ['begin', 'status', 'commit', 'release']);
});
test('a receipt that already changed status is rejected without touching stock', async () => {
  const { api, events } = setup(false, { statusRows: 0 }); const res = response();
  await api.transition({ params: { PhieuNhapID: '9' }, body: { TrangThai: 'COMPLETED' } }, res);
  assert.equal(res.code, 409);
  assert.deepEqual(events, ['begin', 'status', 'rollback', 'release']);
});
test('a stock failure rolls back the status change', async () => {
  const { api, events } = setup(false, { failStock: true }); const res = response();
  await api.transition({ params: { PhieuNhapID: '9' }, body: { TrangThai: 'COMPLETED' } }, res);
  assert.equal(res.code, 500);
  assert.deepEqual(events, ['begin', 'status', 'stock', 'rollback', 'release']);
});
