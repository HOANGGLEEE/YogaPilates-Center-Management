const express = require('express');
const router = express.Router();

const shopCart = require('../controllers/shop-cart.controller');

// Giỏ hàng chỉ thao tác qua tài khoản của chính hội viên (kiểm tra quyền ở app.js authorizeApi).
router.get('/account/:accountId/items', shopCart);
router.post('/account/:accountId/items', shopCart);
router.put('/account/:accountId/items', shopCart);

module.exports = router;
