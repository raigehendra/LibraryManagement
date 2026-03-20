// routes/borrow.js
const router = require('express').Router();
const ctrl   = require('../controllers/borrowController');
const { authenticate, adminOnly } = require('../middleware/auth');

router.post('/',               authenticate, ctrl.borrowBook);
router.post('/return/:id',     authenticate, ctrl.returnBook);
router.get('/my',              authenticate, ctrl.myBorrows);
router.get('/all',             authenticate, adminOnly, ctrl.allBorrows);
router.get('/stats',           authenticate, adminOnly, ctrl.borrowStats);

module.exports = router;
