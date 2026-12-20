const Taikhoan = require('../models/taikhoan.model');
const { hashPassword, verifyPassword } = require('../common/password');

// Tạo/sửa/khóa tài khoản nhân sự đi qua /auth/admin/employees (có kiểm tra quyền và giao dịch);
// router /taikhoan chỉ còn đăng ký hội viên và đổi mật khẩu.
const TaikhoanController = {

  changePassword: async (req, res) => {
    const id = Number(req.params.TaiKhoanID);
    const current = req.body?.MatKhauHienTai;
    const next = req.body?.MatKhauMoi;
    if (!Number.isInteger(id) || id < 1 || typeof current !== 'string' || !current || typeof next !== 'string') {
      return res.status(400).json({ message: 'Dữ liệu đổi mật khẩu không hợp lệ' });
    }
    if (next.length < 8 || !/[A-Z]/.test(next) || !/[a-z]/.test(next) || !/[0-9]/.test(next) || !/[^A-Za-z0-9]/.test(next)) {
      return res.status(400).json({ message: 'Mật khẩu mới cần ít nhất 8 ký tự, chữ hoa, chữ thường, số và ký tự đặc biệt' });
    }
    if (current === next) return res.status(400).json({ message: 'Mật khẩu mới phải khác mật khẩu hiện tại' });
    Taikhoan.getPasswordById(id, async (error, rows) => {
      if (error) return res.status(500).json({ message: 'Không thể kiểm tra tài khoản' });
      const account = rows?.[0];
      if (!account) return res.status(404).json({ message: 'Không tìm thấy tài khoản' });
      if (account.TrangThai !== 'ACTIVE') return res.status(403).json({ message: 'Tài khoản không hoạt động' });
      if (!(await verifyPassword(current, account.MatKhau))) return res.status(400).json({ message: 'Mật khẩu hiện tại không đúng' });
      Taikhoan.changePassword(id, await hashPassword(next), (updateError, changed) => {
        if (updateError) return res.status(500).json({ message: 'Không thể đổi mật khẩu' });
        if (!changed) return res.status(409).json({ message: 'Tài khoản đã thay đổi, vui lòng thử lại' });
        res.json({ message: 'Mật khẩu đã được thay đổi.' });
      });
    });
  }

};

module.exports = TaikhoanController;
