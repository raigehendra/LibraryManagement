// routes/books.js
const router = require('express').Router();
const ctrl   = require('../controllers/bookController');
const { authenticate, adminOnly } = require('../middleware/auth');

router.get('/',                authenticate, ctrl.getBooks);
router.get('/stats/categories',authenticate, ctrl.booksByCategory);
router.get('/:id',             authenticate, ctrl.getBookById);
router.post('/',               authenticate, adminOnly, ctrl.createBook);
router.put('/:id',             authenticate, adminOnly, ctrl.updateBook);
router.delete('/:id',          authenticate, adminOnly, ctrl.deleteBook);

module.exports = router;
