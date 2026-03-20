// routes/users.js
const router = require('express').Router();
const ctrl   = require('../controllers/userController');
const { authenticate, adminOnly } = require('../middleware/auth');

router.get('/',                  authenticate, adminOnly, ctrl.getUsers);
router.get('/categories',        authenticate, ctrl.getCategories);
router.get('/authors',           authenticate, ctrl.getAuthors);
router.post('/authors',          authenticate, adminOnly, ctrl.createAuthor);
router.get('/:id',               authenticate, ctrl.getUserById);
router.put('/:id/status',        authenticate, adminOnly, ctrl.toggleUserStatus);

module.exports = router;
