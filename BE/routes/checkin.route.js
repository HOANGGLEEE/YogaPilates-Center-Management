const express = require('express');
const router = express.Router();

const CheckinController = require('../controllers/checkin.controller');
const { requireRole } = require('../middleware/auth');

router.get('/', CheckinController.getAll);
router.get('/crowding', CheckinController.getCrowding);
router.get('/admin/today', CheckinController.getAdminToday);
router.get('/admin/history', CheckinController.getAdminHistory);
router.get('/admin/members', CheckinController.searchAdminMembers);
router.post('/admin/preview', requireRole('ADMIN', 'STAFF'), CheckinController.preview);
router.post('/admin/confirm', requireRole('ADMIN', 'STAFF'), CheckinController.confirm);
router.post('/admin/:CheckInID/checkout', requireRole('ADMIN', 'STAFF'), CheckinController.adminCheckout);
router.post('/token', CheckinController.createToken);
router.get('/history/account/:TaiKhoanID', CheckinController.getHistoryByAccount);

module.exports = router;
