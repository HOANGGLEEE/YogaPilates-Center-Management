const db = require("../common/db");

const Taikhoan = {};

Taikhoan.getPasswordById = (TaiKhoanID, callback) => {
  db.query('SELECT TaiKhoanID, MatKhau, TrangThai FROM taikhoan WHERE TaiKhoanID = ?', [TaiKhoanID], callback);
};

Taikhoan.changePassword = (id, newPassword, callback) => {
  db.query("UPDATE taikhoan SET MatKhau = ? WHERE TaiKhoanID = ? AND TrangThai = 'ACTIVE'", [newPassword, id], (error, result) => {
    if (error) return callback(error);
    callback(null, result.affectedRows === 1);
  });
};

module.exports = Taikhoan;
