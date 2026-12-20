const db = require('../common/db');

// A booking alone is not proof of attendance.
const eligibleMember = `SELECT h.HoiVienID FROM hoivien h
  WHERE h.TaiKhoanID=? AND h.TrangThai='ACTIVE' AND (
    EXISTS (SELECT 1 FROM thuept t JOIN lichpt l ON l.LichPTID=t.LichPTID
      WHERE t.HoiVienID=h.HoiVienID AND t.PTID=? AND t.TrangThai='COMPLETED'
        AND TIMESTAMP(l.NgayLam,l.GioKetThuc)<=NOW())
    OR EXISTS (SELECT 1 FROM dangkylop d JOIN diemdanhlop a ON a.DangKyLopID=d.DangKyLopID
      JOIN buoihoc b ON b.BuoiHocID=d.BuoiHocID
      WHERE d.HoiVienID=h.HoiVienID AND b.PTID=? AND d.TrangThai='BOOKED'
        AND b.TrangThai IN ('PUBLISHED','COMPLETED') AND b.KetThuc<=NOW())
  )`;

function trainerId(req, res) {
  const id = Number(req.params.PTID);
  if (!Number.isSafeInteger(id) || id <= 0) {
    res.status(400).json({ message: 'Mã PT không hợp lệ.' });
    return null;
  }
  return id;
}

exports.list = async (req, res, next) => {
  const id = trainerId(req, res);
  if (!id) return;
  try {
    const q = db.promise();
    const [[summary], [reviews], [members], [mine]] = await Promise.all([
      q.query('SELECT COUNT(*) total, AVG(SoSao) average FROM danhgiapt WHERE PTID=?', [id]),
      q.query(`SELECT r.DanhGiaPTID,r.SoSao,r.BinhLuan,r.CapNhatLuc,h.HoTen
        FROM danhgiapt r JOIN hoivien h ON h.HoiVienID=r.HoiVienID
        WHERE r.PTID=? ORDER BY r.CapNhatLuc DESC,r.DanhGiaPTID DESC LIMIT 50`, [id]),
      q.query(eligibleMember, [req.auth.TaiKhoanID, id, id]),
      q.query(`SELECT r.SoSao,r.BinhLuan FROM danhgiapt r JOIN hoivien h ON h.HoiVienID=r.HoiVienID
        WHERE r.PTID=? AND h.TaiKhoanID=?`, [id, req.auth.TaiKhoanID]),
    ]);
    res.json({ total: summary[0].total, average: Number(summary[0].average) || 0,
      canReview: req.auth.VaiTro === 'CUSTOMER' && members.length > 0, mine: mine[0] || null, reviews });
  } catch (error) { next(error); }
};

exports.save = async (req, res, next) => {
  const id = trainerId(req, res);
  if (!id) return;
  const { SoSao, BinhLuan = '' } = req.body || {};
  if (!Number.isInteger(SoSao) || SoSao < 1 || SoSao > 5 || typeof BinhLuan !== 'string' || BinhLuan.trim().length > 1000) {
    return res.status(400).json({ message: 'Chọn từ 1 đến 5 sao, bình luận tối đa 1000 ký tự.' });
  }
  try {
    // Eligibility and write happen in the same statement; identity comes only from the token.
    const [result] = await db.promise().query(`INSERT INTO danhgiapt (PTID,SoSao,BinhLuan,HoiVienID)
      SELECT ?,?,?,eligible.HoiVienID FROM (${eligibleMember}) eligible
      ON DUPLICATE KEY UPDATE SoSao=VALUES(SoSao),BinhLuan=VALUES(BinhLuan),CapNhatLuc=NOW()`,
    [id, SoSao, BinhLuan.trim(), req.auth.TaiKhoanID, id, id]);
    if (!result.affectedRows) return res.status(403).json({ message: 'Chỉ hội viên đã học với PT này mới được đánh giá.' });
    res.json({ message: 'Đã lưu đánh giá PT.' });
  } catch (error) { next(error); }
};
