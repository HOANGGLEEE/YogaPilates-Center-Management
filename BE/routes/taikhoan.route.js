const express = require('express');
const router = express.Router();

const TaikhoanController = require('../controllers/taikhoan.controller');

router.post('/register', require('../controllers/register.controller'));
router.post('/:TaiKhoanID/change-password', TaikhoanController.changePassword);

module.exports = router;
