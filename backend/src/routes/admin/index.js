const router = require('express').Router();

router.use(require('./dashboard'));
router.use(require('./master'));
router.use(require('./people'));
router.use(require('./classes'));
router.use(require('./invoices'));
router.use(require('./activities'));
router.use('/activity-submissions', require('../kkmAdmin'));

module.exports = router;
