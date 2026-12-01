const router = require('express').Router();

router.use(require('./home'));
router.use(require('./registration'));
router.use(require('./billing'));
router.use(require('./studies'));
router.use(require('./classes'));
router.use(require('./activities'));
router.use('/activity-submissions', require('../kkm'));

module.exports = router;
