const express = require('express');
const router = express.Router();

const ChitietdonhangController = require('../controllers/chitietdonhang.controller');

// Chỉ đọc: dòng đơn hàng được tạo trong luồng checkout (shop-checkout.controller).
router.get('/', ChitietdonhangController.getAll);

module.exports = router;
