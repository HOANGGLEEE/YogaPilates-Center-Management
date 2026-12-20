const express = require('express');
const router = express.Router();

const NhanvienController = require('../controllers/nhanvien.controller');

// Chỉ dùng cho danh sách chọn nhân viên nhận hàng ở Kho; tạo/sửa nhân sự đi qua /auth/admin/employees.
router.get('/', NhanvienController.getAll);

module.exports = router;
