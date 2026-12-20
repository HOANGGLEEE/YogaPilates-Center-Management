// Uses existing records only; all temporary changes are rolled back.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../common/db');
const { signToken } = require('../middleware/auth');

test('PT reviews enforce actual completed study and token identity over HTTP', async () => {
  const connection = await db.promise().getConnection();
  const originalPromise = db.promise;
  let server;
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(`SELECT t.ThuePTID,t.PTID,t.HoiVienID,t.LichPTID,h.TaiKhoanID,k.VaiTro
      FROM thuept t JOIN lichpt l ON l.LichPTID=t.LichPTID JOIN hoivien h ON h.HoiVienID=t.HoiVienID
      JOIN taikhoan k ON k.TaiKhoanID=h.TaiKhoanID WHERE h.TrangThai='ACTIVE' AND k.TrangThai='ACTIVE'
      AND k.VaiTro='CUSTOMER' AND TIMESTAMP(l.NgayLam,l.GioKetThuc)<NOW()
      AND NOT EXISTS (SELECT 1 FROM diemdanhlop a JOIN dangkylop d ON d.DangKyLopID=a.DangKyLopID
        WHERE d.HoiVienID=h.HoiVienID) LIMIT 1`);
    assert(rows.length, 'Need an existing member with a past PT booking');
    const member = rows[0];
    await connection.query("UPDATE thuept SET TrangThai='PENDING' WHERE HoiVienID=?", [member.HoiVienID]);
    await connection.query('DELETE FROM danhgiapt WHERE HoiVienID=?', [member.HoiVienID]);
    db.promise = () => connection;
    const app = require('../app');
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const url = `http://127.0.0.1:${server.address().port}/pt/${member.PTID}/reviews`;
    const token = signToken(member);
    const request = async (body, auth = true, target = url) => {
      const response = await fetch(target, { method: body ? 'PUT' : 'GET',
        headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: `Bearer ${token}` }) },
        ...(body && { body: JSON.stringify(body) }) });
      return { status: response.status, body: await response.json() };
    };
    assert.equal((await request()).body.canReview, false);
    assert.equal((await request({ SoSao: 5 })).status, 403);
    assert.equal((await request({ SoSao: 5 }, false)).status, 401);
    for (const status of ['CONFIRMED', 'CANCELLED']) {
      await connection.query('UPDATE thuept SET TrangThai=? WHERE ThuePTID=?', [status, member.ThuePTID]);
      assert.equal((await request({ SoSao: 5 })).status, 403);
    }
    await connection.query("UPDATE thuept SET TrangThai='COMPLETED' WHERE ThuePTID=?", [member.ThuePTID]);
    assert.equal((await request()).body.canReview, true);
    for (const SoSao of [0, 6, 1.5, '5']) assert.equal((await request({ SoSao })).status, 400);
    assert.equal((await request({ SoSao: 5, BinhLuan: 'x'.repeat(1001) })).status, 400);
    assert.equal((await request({ SoSao: 5, TaiKhoanID: member.TaiKhoanID + 1 })).status, 403);
    assert.equal((await request({ SoSao: 5, BinhLuan: 'Kiểm tra tiếng Việt' })).status, 200);
    assert.equal((await request({ SoSao: 4, BinhLuan: 'Đã cập nhật' })).status, 200);
    assert.equal((await request({ SoSao: 4, BinhLuan: 'Đã cập nhật' })).status, 200);
    const result = await request();
    assert.deepEqual(result.body.mine, { SoSao: 4, BinhLuan: 'Đã cập nhật' });
    const [[count]] = await connection.query('SELECT COUNT(*) n FROM danhgiapt WHERE PTID=? AND HoiVienID=?', [member.PTID, member.HoiVienID]);
    assert.equal(count.n, 1);
    const [[other]] = await connection.query('SELECT PTID FROM pt WHERE PTID<>? LIMIT 1', [member.PTID]);
    assert.equal((await request({ SoSao: 5 }, true, url.replace(`/${member.PTID}/`, `/${other.PTID}/`))).status, 403);
    await connection.query('UPDATE lichpt SET NgayLam=DATE_ADD(CURDATE(), INTERVAL 1 DAY) WHERE LichPTID=?', [member.LichPTID]);
    assert.equal((await request({ SoSao: 5 })).status, 403);

    // Session-local fixtures exercise group attendance without adding live class data.
    await connection.query('CREATE TEMPORARY TABLE dangkylop AS SELECT DangKyLopID,BuoiHocID,HoiVienID,TrangThai FROM gym_management.dangkylop WHERE 1=0');
    await connection.query('CREATE TEMPORARY TABLE diemdanhlop AS SELECT DangKyLopID FROM gym_management.diemdanhlop WHERE 1=0');
    await connection.query('CREATE TEMPORARY TABLE buoihoc AS SELECT BuoiHocID,PTID,TrangThai,KetThuc FROM gym_management.buoihoc WHERE 1=0');
    await connection.query("INSERT INTO buoihoc (BuoiHocID,PTID,TrangThai,KetThuc) VALUES (1,?,'COMPLETED',DATE_SUB(NOW(),INTERVAL 1 HOUR))", [member.PTID]);
    await connection.query("INSERT INTO dangkylop (DangKyLopID,BuoiHocID,HoiVienID,TrangThai) VALUES (1,1,?,'BOOKED')", [member.HoiVienID]);
    assert.equal((await request({ SoSao: 5 })).status, 403, 'Class booking without attendance');
    await connection.query('INSERT INTO diemdanhlop (DangKyLopID) VALUES (1)');
    assert.equal((await request({ SoSao: 5 })).status, 200, 'Attended and ended class');
    await connection.query("UPDATE dangkylop SET TrangThai='CANCELLED'");
    assert.equal((await request({ SoSao: 5 })).status, 403, 'Cancelled class booking');
    await connection.query("UPDATE dangkylop SET TrangThai='BOOKED'");
    await connection.query("UPDATE buoihoc SET TrangThai='CANCELLED'");
    assert.equal((await request({ SoSao: 5 })).status, 403, 'Cancelled session');
    await connection.query("UPDATE buoihoc SET TrangThai='PUBLISHED',KetThuc=DATE_ADD(NOW(),INTERVAL 1 HOUR)");
    assert.equal((await request({ SoSao: 5 })).status, 403, 'Class has not ended');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    db.promise = originalPromise;
    for (const table of ['dangkylop', 'diemdanhlop', 'buoihoc']) await connection.query(`DROP TEMPORARY TABLE IF EXISTS ${table}`);
    await connection.rollback(); connection.release(); await db.promise().end();
  }
});
