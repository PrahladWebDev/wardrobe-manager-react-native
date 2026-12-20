const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { listPlans, savePlan, deletePlan } = require('../controllers/planController');

router.use(protect);
router.get('/', listPlans);
router.put('/:date', savePlan);
router.delete('/:date', deletePlan);

module.exports = router;
