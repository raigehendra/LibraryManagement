// controllers/userController.js
const db = require('../config/db');

// GET /api/users — Admin: list all users with borrow counts (LEFT JOIN + aggregate)
const getUsers = async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const offset = (page - 1) * limit;
  let where = "WHERE u.role = 'member'";
  const params = [];

  if (search) {
    where += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.username LIKE ?)';
    const kw = `%${search}%`;
    params.push(kw, kw, kw);
  }

  try {
    const [rows] = await db.query(`
      SELECT
        u.user_id, u.username, u.email, u.full_name, u.phone,
        u.is_active, u.created_at,
        COUNT(br.borrow_id)                                                   AS total_borrows,
        SUM(CASE WHEN br.status IN ('borrowed','overdue') THEN 1 ELSE 0 END)  AS active_borrows,
        SUM(br.fine_amount)                                                   AS total_fines
      FROM users u
      LEFT JOIN borrow_records br ON u.user_id = br.user_id
      ${where}
      GROUP BY u.user_id
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), parseInt(offset)]);

    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/users/:id
const getUserById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT user_id, username, email, full_name, phone, role, is_active, created_at
       FROM users WHERE user_id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/users/:id/status — Toggle user active status
const toggleUserStatus = async (req, res) => {
  try {
    const [result] = await db.query(
      'UPDATE users SET is_active = NOT is_active WHERE user_id = ? AND role != "admin"',
      [req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'User status toggled' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/categories
const getCategories = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM categories ORDER BY name');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/authors
const getAuthors = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT a.*, COUNT(b.book_id) AS book_count
       FROM authors a
       LEFT JOIN books b ON a.author_id = b.author_id
       GROUP BY a.author_id
       ORDER BY a.last_name`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/authors (admin)
const createAuthor = async (req, res) => {
  const { first_name, last_name, bio, nationality } = req.body;
  if (!first_name || !last_name) {
    return res.status(400).json({ success: false, message: 'first_name and last_name required' });
  }
  try {
    const [result] = await db.query(
      'INSERT INTO authors (first_name, last_name, bio, nationality) VALUES (?,?,?,?)',
      [first_name, last_name, bio||null, nationality||null]
    );
    res.status(201).json({ success: true, author_id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getUsers, getUserById, toggleUserStatus, getCategories, getAuthors, createAuthor };
