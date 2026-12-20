const assert = require('node:assert/strict');

function routes(name) {
  return require(`../routes/${name}.route`).stack
    .filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${layer.route.path}`));
}

const forbidden = {
  dangkygoitap: ['POST /', 'PUT /:DangKyID', 'DELETE /:DangKyID'],
  thanhtoan: ['POST /', 'PUT /:ThanhToanID', 'DELETE /:ThanhToanID'],
  thuept: ['POST /', 'PUT /:ThuePTID', 'DELETE /:ThuePTID'],
  donhang: ['POST /', 'PUT /:DonHangID', 'DELETE /:DonHangID'],
  // Gate-device endpoints were removed: staff check members in through /admin/preview + /admin/confirm.
  checkin: ['POST /', 'PUT /:CheckInID', 'DELETE /:CheckInID', 'POST /scan', 'POST /:CheckInID/checkout', 'GET /:CheckInID'],
  // Raw QR tokens must never be listed; /admin masks them.
  maqr: ['POST /', 'PUT /:MaQRID', 'DELETE /:MaQRID', 'GET /', 'GET /:MaQRID'],
  phieunhap: ['POST /', 'PUT /:PhieuNhapID', 'DELETE /:PhieuNhapID'],
  // Staff accounts go through /auth/admin/employees, which enforces the admin guards.
  taikhoan: ['GET /', 'GET /:TaiKhoanID', 'POST /', 'PUT /:TaiKhoanID', 'DELETE /:TaiKhoanID'],
  nhanvien: ['POST /', 'PUT /:NhanVienID', 'DELETE /:NhanVienID'],
  hoivien: ['POST /', 'DELETE /:HoiVienID'],
  kho: ['POST /', 'PUT /:KhoID', 'DELETE /:KhoID'],
  giohang: ['GET /', 'POST /', 'PUT /:GioHangID', 'DELETE /:GioHangID'],
};
assert.ok(!routes('donhang').includes('POST /account/:accountId/orders/:orderId/demo-confirm'));

for (const [name, blocked] of Object.entries(forbidden)) {
  const exposed = routes(name);
  for (const route of blocked) assert.ok(!exposed.includes(route), `${name} still exposes ${route}`);
}

assert.deepEqual(
  ['POST /book', 'POST /:ThuePTID/confirm', 'POST /:ThuePTID/cancel', 'POST /:ThuePTID/complete']
    .every((route) => routes('thuept').includes(route)),
  true,
);
for (const route of ['POST /register', 'POST /:DangKyID/renew']) {
  assert.ok(routes('dangkygoitap').includes(route));
}
for (const route of ['POST /package', 'POST /:ThanhToanID/confirm', 'POST /:ThanhToanID/cancel']) {
  assert.ok(routes('thanhtoan').includes(route));
}
assert.ok(routes('donhang').includes('PATCH /:DonHangID/delivery'));
assert.ok(routes('donhang').includes('POST /:DonHangID/status'));
for (const route of ['POST /token', 'POST /admin/preview', 'POST /admin/confirm', 'POST /admin/:CheckInID/checkout']) {
  assert.ok(routes('checkin').includes(route));
}
for (const route of ['POST /register', 'POST /:TaiKhoanID/change-password']) {
  assert.ok(routes('taikhoan').includes(route));
}
assert.ok(routes('maqr').includes('PATCH /:MaQRID/revoke'));
assert.ok(routes('phieunhap').includes('POST /with-items'));
assert.ok(routes('phieunhap').includes('POST /:PhieuNhapID/status'));
assert.ok(routes('lichpt').includes('POST /'));
assert.ok(routes('lichpt').includes('PUT /:LichPTID'));
assert.ok(routes('lichpt').includes('DELETE /:LichPTID'));

console.log('transaction route exposure: PASS');
process.exit(0);
