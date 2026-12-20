const express = require('express');
const router = express.Router();

const ChitietphieunhapController = require('../controllers/chitietphieunhap.controller');

// Chỉ đọc: dòng phiếu nhập được tạo cùng phiếu (POST /phieunhap/with-items).
router.get('/', ChitietphieunhapController.getAll);

module.exports = router;
