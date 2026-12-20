const express = require('express');
const router = express.Router();

const KhoController = require('../controllers/kho.controller');

// Studio chỉ còn một "Kho chính"; thêm/sửa/xóa kho không còn dùng.
router.get('/', KhoController.getAll);
router.get('/stock', KhoController.getStock);

module.exports = router;
