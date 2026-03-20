// controllers/bookController.js
const db = require('../config/db');

// GET /api/books — with search, filter, pagination
const getBooks = async (req, res) => {
  const { search, category_id, author_id, available, page = 1, limit = 12 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const params = [];
  let where = 'WHERE 1=1';

  if (search) {
    where += ' AND (b.title LIKE ? OR a.first_name LIKE ? OR a.last_name LIKE ? OR b.isbn LIKE ?)';
    const kw = `%${search}%`;
    params.push(kw, kw, kw, kw);
  }
  if (category_id) { where += ' AND b.category_id = ?'; params.push(parseInt(category_id)); }
  if (author_id)   { where += ' AND b.author_id = ?';   params.push(parseInt(author_id)); }
  if (available === 'true') { where += ' AND b.available_copies > 0'; }

  try {
    const [rows] = await db.query(`
      SELECT
        b.book_id,
        b.title,
        b.isbn,
        CONCAT(a.first_name, ' ', a.last_name) AS author_name,
        a.author_id,
        c.name        AS category,
        c.category_id,
        b.publisher,
        b.publish_year,
        b.total_copies,
        b.available_copies,
        b.description,
        b.cover_url,
        (b.total_copies - b.available_copies) AS borrowed_count
      FROM books b
      INNER JOIN authors    a ON b.author_id   = a.author_id
      INNER JOIN categories c ON b.category_id = c.category_id
      ${where}
      ORDER BY b.title
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), parseInt(offset)]);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total
       FROM books b
       INNER JOIN authors    a ON b.author_id   = a.author_id
       INNER JOIN categories c ON b.category_id = c.category_id
       ${where}`,
      params
    );

    res.json({ success: true, data: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('getBooks error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/books/:id
const getBookById = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        b.book_id,
        b.title,
        b.isbn,
        CONCAT(a.first_name, ' ', a.last_name) AS author_name,
        a.author_id,
        c.name        AS category,
        c.category_id,
        b.publisher,
        b.publish_year,
        b.total_copies,
        b.available_copies,
        b.description,
        b.cover_url
      FROM books b
      INNER JOIN authors    a ON b.author_id   = a.author_id
      INNER JOIN categories c ON b.category_id = c.category_id
      WHERE b.book_id = ?
    `, [req.params.id]);

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    const [[stats]] = await db.query(
      `SELECT
        COUNT(*) AS total_borrows,
        SUM(CASE WHEN status = 'borrowed' THEN 1 ELSE 0 END) AS active_borrows
       FROM borrow_records WHERE book_id = ?`,
      [req.params.id]
    );

    res.json({ success: true, data: { ...rows[0], ...stats } });
  } catch (err) {
    console.error('getBookById error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/books (admin only)
const createBook = async (req, res) => {
  const { title, isbn, author_id, category_id, publisher, publish_year, total_copies, description, cover_url } = req.body;

  if (!title || !author_id || !category_id) {
    return res.status(400).json({ success: false, message: 'title, author_id, and category_id are required' });
  }

  // ISBN is required in schema (NOT NULL UNIQUE) — generate placeholder if not provided
  const finalIsbn = isbn || `ISBN-${Date.now()}`;

  try {
    const copies = parseInt(total_copies) || 1;
    const [result] = await db.query(
      `INSERT INTO books
        (title, isbn, author_id, category_id, publisher, publish_year, total_copies, available_copies, description, cover_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        finalIsbn,
        parseInt(author_id),
        parseInt(category_id),
        publisher || null,
        publish_year || null,
        copies,
        copies,
        description || null,
        cover_url || null
      ]
    );
    res.status(201).json({ success: true, message: 'Book created', book_id: result.insertId });
  } catch (err) {
    console.error('createBook error:', err.message);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'A book with this ISBN already exists' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/books/:id (admin only)
const updateBook = async (req, res) => {
  const {
    title, isbn, author_id, category_id, publisher,
    publish_year, total_copies, available_copies, description, cover_url
  } = req.body;

  try {
    const [result] = await db.query(
      `UPDATE books SET
        title = ?,
        isbn = ?,
        author_id = ?,
        category_id = ?,
        publisher = ?,
        publish_year = ?,
        total_copies = ?,
        available_copies = ?,
        description = ?,
        cover_url = ?
       WHERE book_id = ?`,
      [
        title,
        isbn,
        parseInt(author_id),
        parseInt(category_id),
        publisher || null,
        publish_year || null,
        parseInt(total_copies) || 1,
        parseInt(available_copies) || 1,
        description || null,
        cover_url || null,
        req.params.id
      ]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }
    res.json({ success: true, message: 'Book updated successfully' });
  } catch (err) {
    console.error('updateBook error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/books/:id (admin only)
const deleteBook = async (req, res) => {
  try {
    // Check for active borrows first
    const [[{ activeCount }]] = await db.query(
      `SELECT COUNT(*) AS activeCount FROM borrow_records
       WHERE book_id = ? AND status IN ('borrowed', 'overdue')`,
      [req.params.id]
    );

    if (activeCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete — this book has ${activeCount} active borrow(s)`
      });
    }

    const [result] = await db.query('DELETE FROM books WHERE book_id = ?', [req.params.id]);
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }
    res.json({ success: true, message: 'Book deleted successfully' });
  } catch (err) {
    console.error('deleteBook error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/books/stats/categories
const booksByCategory = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        c.category_id,
        c.name                   AS category,
        COUNT(b.book_id)         AS book_count,
        COALESCE(SUM(b.total_copies), 0)     AS total_copies,
        COALESCE(SUM(b.available_copies), 0) AS available_copies
      FROM categories c
      LEFT JOIN books b ON c.category_id = b.category_id
      GROUP BY c.category_id, c.name
      ORDER BY book_count DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('booksByCategory error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getBooks, getBookById, createBook, updateBook, deleteBook, booksByCategory };