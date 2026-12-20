const db = require('../common/db');
const { hashPassword } = require('../common/password');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const id = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const dossierLimits = {
  CCCD: 12, DiaChiThuongTru: 255, DiaChiCuTru: 255,
  LienHeKhanCapHoTen: 100, LienHeKhanCapQuanHe: 100, LienHeKhanCapSDT: 20,
  QuaTrinhHocTap: 5000, KinhNghiemLamViec: 5000,
  SoHopDong: 100, LoaiHopDong: 100, NhiemVu: 5000, MucLuong: 16,
  HopDongTuNgay: 10, HopDongDenNgay: 10, ThoiGianLamViec: 255,
  BangCapChungChi: 5000, HoSoSucKhoe: 5000, NgayKhamSucKhoe: 10,
  CamKetNoiQuy: 5000, NgayCamKet: 10, BienBanBanGiao: 5000, NgayBanGiao: 10,
  HoSoDaoTao: 5000, NgayDaoTao: 10,
};
const dossierDates = ['HopDongTuNgay', 'HopDongDenNgay', 'NgayKhamSucKhoe', 'NgayCamKet', 'NgayBanGiao', 'NgayDaoTao'];
function dossier(body = {}) {
  const fields = {};
  for (const [key, limit] of Object.entries(dossierLimits)) {
    if (!Object.hasOwn(body, key)) continue;
    const raw = body[key];
    if (raw !== null && typeof raw !== 'string' && !(key === 'MucLuong' && typeof raw === 'number')) throw fail('Thông tin hồ sơ không đúng định dạng.');
    const value = raw === null ? '' : String(raw).trim();
    if (value.length > limit) throw fail(`Nội dung một trường hồ sơ vượt quá ${limit} ký tự.`);
    if (value && key === 'CCCD' && !/^\d{12}$/.test(value)) throw fail('CCCD phải gồm đúng 12 chữ số.');
    if (value && key === 'LienHeKhanCapSDT' && !/^\+?[\d\s()-]{8,20}$/.test(value)) throw fail('Điện thoại người liên hệ khẩn cấp không hợp lệ.');
    if (value && key === 'MucLuong' && (!/^\d{1,13}(?:\.\d{1,2})?$/.test(value) || !Number.isFinite(Number(value)))) throw fail('Mức lương phải là số không âm, tối đa 2 chữ số thập phân.');
    if (value && dossierDates.includes(key) && (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) throw fail('Ngày trong hồ sơ không hợp lệ.');
    fields[key] = value || null;
  }
  return fields;
}
async function saveDossier(connection, employeeId, fields) {
  if (!Object.keys(fields).length) return;
  // Không dùng FOR UPDATE: update đã khóa dòng nhanvien nên các lần sửa cùng một nhân viên vốn chạy tuần tự;
  // còn SELECT ... FOR UPDATE trên dòng hồ sơ chưa tồn tại lấy gap lock, làm hai lần lưu đồng thời bị deadlock.
  const [existing] = await connection.query("SELECT DATE_FORMAT(HopDongTuNgay,'%Y-%m-%d') HopDongTuNgay,DATE_FORMAT(HopDongDenNgay,'%Y-%m-%d') HopDongDenNgay FROM hosonhanvien WHERE NhanVienID=?", [employeeId]);
  const combined = { ...existing[0], ...fields };
  if (combined.HopDongTuNgay && combined.HopDongDenNgay && new Date(combined.HopDongDenNgay) < new Date(combined.HopDongTuNgay)) throw fail('Ngày kết thúc hợp đồng phải từ ngày bắt đầu trở đi.');
  await connection.query('INSERT INTO hosonhanvien SET ? ON DUPLICATE KEY UPDATE ?', [{ NhanVienID: employeeId, ...fields }, fields]);
}
function profile(body = {}) {
  const text = key => typeof body[key] === 'string' ? body[key].trim() : '';
  if (!text('HoTen') || text('HoTen').length > 100) throw fail('Họ tên phải từ 1 đến 100 ký tự.');
  for (const key of ['Email', 'ChucVu']) if (text(key).length > 100) throw fail(`${key} tối đa 100 ký tự.`);
  if (text('Email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text('Email'))) throw fail('Email không hợp lệ.');
  if (text('SoDienThoai') && !/^\+?[\d\s()-]{8,20}$/.test(text('SoDienThoai'))) throw fail('Điện thoại không hợp lệ.');
  if (text('GioiTinh') && !['NAM', 'NU', 'KHAC'].includes(text('GioiTinh'))) throw fail('Giới tính không hợp lệ.');
  if (!['ACTIVE', 'INACTIVE', 'BLOCKED'].includes(text('TrangThai'))) throw fail('Trạng thái nhân viên không hợp lệ.');
  for (const key of ['NgaySinh', 'NgayVaoLam']) {
    const value = text(key);
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) throw fail('Ngày không hợp lệ.');
  }
  return Object.fromEntries(['HoTen', 'NgaySinh', 'GioiTinh', 'SoDienThoai', 'Email', 'ChucVu', 'NgayVaoLam', 'TrangThai'].map(key => [key, text(key) || null]));
}
const publicSql = `SELECT n.*, t.Email AS EmailDangNhap, t.VaiTro, t.TrangThai AS TrangThaiTaiKhoan
 FROM nhanvien n JOIN taikhoan t ON t.TaiKhoanID = n.TaiKhoanID`;
exports.list = async (_req, res) => {
  try { const [rows] = await db.promise().query(`${publicSql} ORDER BY n.NhanVienID DESC`); res.json(rows); }
  catch { res.status(500).json({ message: 'Không thể tải danh sách nhân viên.' }); }
};
exports.detail = async (req, res) => {
  if (!id(req.params.id)) return res.status(400).json({ message: 'Mã nhân viên không hợp lệ.' });
  try {
    // Ngày trả về dạng 'YYYY-MM-DD' (không qua Date/ISO UTC) để form không lệch ngày theo múi giờ trình duyệt.
    // Các cột định dạng lại đứng sau n.* nên ghi đè NgaySinh/NgayVaoLam gốc trong dòng kết quả.
    const columns = Object.keys(dossierLimits)
      .map(key => dossierDates.includes(key) ? `DATE_FORMAT(h.${key},'%Y-%m-%d') ${key}` : `h.${key}`)
      .concat(['NgaySinh', 'NgayVaoLam'].map(key => `DATE_FORMAT(n.${key},'%Y-%m-%d') ${key}`))
      .join(',');
    const detailSql = publicSql.replace('SELECT n.*', `SELECT n.*,${columns}`);
    const [rows] = await db.promise().query(`${detailSql} LEFT JOIN hosonhanvien h ON h.NhanVienID=n.NhanVienID WHERE n.NhanVienID=?`, [Number(req.params.id)]);
    if (!rows.length) return res.status(404).json({ message: 'Không tìm thấy nhân viên.' });
    const [documents] = await db.promise().query('SELECT TaiLieuID,NhomHoSo,TenTep,LoaiTep,KichThuoc,NgayTaiLen FROM tailieunhanvien WHERE NhanVienID=? ORDER BY TaiLieuID', [Number(req.params.id)]);
    res.set('Cache-Control', 'no-store').json({ ...rows[0], documents });
  } catch { res.status(500).json({ message: 'Không thể tải hồ sơ nhân viên.' }); }
};
async function transaction(res, work) {
  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    res.json(result);
  } catch (e) {
    if (connection) await connection.rollback().catch(() => {});
    res.status(e.status || (e.code === 'ER_DUP_ENTRY' ? 409 : 500)).json({ message: e.status ? e.message : e.code === 'ER_DUP_ENTRY' ? 'Email đăng nhập đã được sử dụng.' : 'Không thể lưu nhân viên.' });
  } finally { connection?.release(); }
}
exports.create = (req, res) => transaction(res, async connection => {
  const fields = profile(req.body);
  const details = dossier(req.body);
  const email = String(req.body.EmailDangNhap || '').trim();
  const password = req.body.MatKhau;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) throw fail('Email đăng nhập không hợp lệ.');
  if (typeof password !== 'string' || password.length < 8 || password.length > 255) throw fail('Mật khẩu phải từ 8 đến 255 ký tự.');
  if (!['STAFF', 'ADMIN'].includes(req.body.VaiTro)) throw fail('Vai trò nhân viên không hợp lệ.');
  const [account] = await connection.query("INSERT INTO taikhoan (Email, MatKhau, VaiTro, TrangThai) VALUES (?, ?, ?, 'ACTIVE')", [email, await hashPassword(password), req.body.VaiTro]);
  const [employee] = await connection.query('INSERT INTO nhanvien SET ?', [{ ...fields, TaiKhoanID: account.insertId }]);
  await saveDossier(connection, employee.insertId, details);
  return { NhanVienID: employee.insertId };
});
exports.update = (req, res) => transaction(res, async connection => {
  if (!id(req.params.id)) throw fail('Mã nhân viên không hợp lệ.');
  const fields = profile(req.body);
  const details = dossier(req.body);
  const [rows] = await connection.query('SELECT TaiKhoanID FROM nhanvien WHERE NhanVienID = ? FOR UPDATE', [Number(req.params.id)]);
  if (!rows.length) throw fail('Không tìm thấy nhân viên.', 404);
  if (Number(rows[0].TaiKhoanID) === Number(req.adminAccountId) && fields.TrangThai !== 'ACTIVE') throw fail('Không thể tự ngừng hoạt động hoặc khóa hồ sơ của mình.', 409);
  await connection.query('UPDATE nhanvien SET ? WHERE NhanVienID = ?', [fields, Number(req.params.id)]);
  await saveDossier(connection, Number(req.params.id), details);
  return { message: 'Đã cập nhật hồ sơ.' };
});
exports.access = (req, res) => transaction(res, async connection => {
  if (!id(req.params.id) || !['STAFF', 'ADMIN'].includes(req.body?.VaiTro) || !['ACTIVE', 'LOCKED'].includes(req.body?.TrangThaiTaiKhoan)) throw fail('Quyền hoặc trạng thái tài khoản không hợp lệ.');
  // Serialize administrator changes so simultaneous requests cannot remove all administrators.
  const [admins] = await connection.query("SELECT TaiKhoanID FROM taikhoan WHERE VaiTro = 'ADMIN' AND TrangThai = 'ACTIVE' ORDER BY TaiKhoanID FOR UPDATE");
  if (!admins.some(a => Number(a.TaiKhoanID) === Number(req.adminAccountId))) throw fail('Bạn không còn quyền quản trị.', 403);
  const [rows] = await connection.query('SELECT TaiKhoanID FROM nhanvien WHERE NhanVienID = ? FOR UPDATE', [Number(req.params.id)]);
  if (!rows.length) throw fail('Không tìm thấy nhân viên.', 404);
  const target = Number(rows[0].TaiKhoanID);
  if (target === Number(req.adminAccountId) && (req.body.VaiTro !== 'ADMIN' || req.body.TrangThaiTaiKhoan !== 'ACTIVE')) throw fail('Không thể tự khóa hoặc hạ quyền tài khoản đang đăng nhập.', 409);
  await connection.query('UPDATE taikhoan SET VaiTro = ?, TrangThai = ? WHERE TaiKhoanID = ?', [req.body.VaiTro, req.body.TrangThaiTaiKhoan, target]);
  return { message: 'Đã cập nhật quyền truy cập.' };
});
exports.profile = profile;
exports.dossier = dossier;
