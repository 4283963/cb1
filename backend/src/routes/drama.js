const express = require('express');
const router = express.Router();
const dramaController = require('../controllers/dramaController');

router.post('/options', dramaController.getDramaOptions);
router.post('/select', dramaController.recordBranchSelection);
router.get('/tree/:drama_id', dramaController.getDramaTree);
router.get('/history', dramaController.getUserWatchHistory);

module.exports = router;
