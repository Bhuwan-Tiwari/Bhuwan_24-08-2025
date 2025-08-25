const express = require('express');
const router = express.Router();
const { triggerReport, getReport } = require('../controllers/reportController');

router.post('/trigger_report', triggerReport);
router.get('/get_report', getReport);

module.exports = router;