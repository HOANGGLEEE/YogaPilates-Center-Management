const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const multer = require('multer');
const db = require('../common/db');

const directory = path.resolve(__dirname, '../storage/employee-documents');
const categories = ['personal', 'contact', 'emergency', 'resume', 'contract', 'qualification', 'health', 'rules', 'handover', 'training'];
const positiveId = value => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 2 } }).single('file');

exports.receive = (req, res, next) => {
  if (!positiveId(req.params.id) || !categories.includes(req.params.category)) return res.status(400).json({ message: 'Nhân viên hoặc nhóm hồ sơ không hợp lệ.' });
  receive(req, res, error => {
    if (error) return res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Tệp tối đa 10 MB.' : 'Chỉ đính kèm một tệp cho mỗi lần tải lên.' });
    next();
  });
};
function fileType(buffer) {
  if (buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) return { extension: '.pdf', mime: 'application/pdf' };
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { extension: '.png', mime: 'image/png' };
  if (buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return { extension: '.jpg', mime: 'image/jpeg' };
  throw fail('Chỉ hỗ trợ bản scan PDF, JPG hoặc PNG.');
}
exports.upload = async (req, res) => {
  let connection;
  let storedPath;
  let committing = false;
  try {
    if (!req.file?.buffer?.length) throw fail('Vui lòng chọn tệp hồ sơ.');
    const type = fileType(req.file.buffer);
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8').split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g, '').trim();
    if (!name || name.length > 255) throw fail('Tên tệp phải từ 1 đến 255 ký tự.');
    const extension = path.extname(name).toLowerCase();
    if (!(extension === type.extension || (type.extension === '.jpg' && extension === '.jpeg'))) throw fail('Phần mở rộng không khớp nội dung tệp.');
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    const [employees] = await connection.query('SELECT NhanVienID FROM nhanvien WHERE NhanVienID=? FOR UPDATE', [Number(req.params.id)]);
    if (!employees.length) throw fail('Không tìm thấy nhân viên.', 404);
    const storedName = randomUUID() + type.extension;
    await fs.mkdir(directory, { recursive: true });
    storedPath = path.join(directory, storedName);
    await fs.writeFile(storedPath, req.file.buffer, { flag: 'wx', mode: 0o600 });
    const [result] = await connection.query('INSERT INTO tailieunhanvien (NhanVienID,NhomHoSo,TenTep,TenLuuTru,LoaiTep,KichThuoc) VALUES (?,?,?,?,?,?)',
      [Number(req.params.id), req.params.category, name, storedName, type.mime, req.file.size]);
    committing = true;
    await connection.commit();
    res.status(201).json({ TaiLieuID: result.insertId, NhomHoSo: req.params.category, TenTep: name, LoaiTep: type.mime, KichThuoc: req.file.size });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {});
    // Keep the file if a connection failure made the commit outcome uncertain.
    if (storedPath && !committing) await fs.unlink(storedPath).catch(() => {});
    res.status(error.status || 500).json({ message: error.status ? error.message : 'Không thể lưu tệp hồ sơ.' });
  } finally { connection?.release(); }
};

async function document(req) {
  if (!positiveId(req.params.id) || !positiveId(req.params.documentId)) throw fail('Mã tệp hồ sơ không hợp lệ.');
  const [rows] = await db.promise().query('SELECT * FROM tailieunhanvien WHERE TaiLieuID=? AND NhanVienID=?', [Number(req.params.documentId), Number(req.params.id)]);
  if (!rows.length) throw fail('Không tìm thấy tệp hồ sơ.', 404);
  if (!/^[0-9a-f-]{36}\.(pdf|png|jpg)$/.test(rows[0].TenLuuTru)) throw fail('Đường dẫn tệp hồ sơ không hợp lệ.', 500);
  return rows[0];
}
exports.download = async (req, res) => {
  try {
    const row = await document(req);
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.download(path.join(directory, row.TenLuuTru), row.TenTep, error => {
      if (error && !res.headersSent) res.status(error.code === 'ENOENT' ? 404 : 500).json({ message: 'Không thể đọc tệp hồ sơ.' });
    });
  } catch (error) { res.status(error.status || 500).json({ message: error.status ? error.message : 'Không thể tải tệp hồ sơ.' }); }
};
exports.remove = async (req, res) => {
  try {
    const row = await document(req);
    await db.promise().query('DELETE FROM tailieunhanvien WHERE TaiLieuID=? AND NhanVienID=?', [row.TaiLieuID, Number(req.params.id)]);
    await fs.unlink(path.join(directory, row.TenLuuTru)).catch(error => {
      if (error.code !== 'ENOENT') console.error('Could not clean up employee document:', error.code);
    });
    res.json({ message: 'Đã xóa tệp hồ sơ.' });
  } catch (error) { res.status(error.status || 500).json({ message: error.status ? error.message : 'Không thể xóa tệp hồ sơ.' }); }
};
