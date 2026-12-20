const express = require('express');
const router = express.Router();

const PtController = require('../controllers/pt.controller');
const imageUpload = require('../middleware/image-upload');
const reviews = require('../controllers/pt-review.controller');
const { requireRole } = require('../middleware/auth');

router.post('/upload-image', imageUpload('pt'));

router.get('/', PtController.getAll);
router.get('/active', PtController.getActive);
router.get('/active/:PTID', PtController.getActiveById);
router.get('/:PTID/reviews', reviews.list);
router.put('/:PTID/reviews', requireRole('CUSTOMER'), reviews.save);
router.get('/:PTID', PtController.getById);
router.post('/', PtController.create);
router.put('/:PTID', PtController.update);
router.delete('/:PTID', PtController.delete);

module.exports = router;
