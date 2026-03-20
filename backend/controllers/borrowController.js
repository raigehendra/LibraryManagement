// controllers/borrowController.js
const db = require('../config/db');

// POST /api/borrow — Borrow a book
const borrowBook = async (req, res) => {
  const { book_id, days = 14 } = req.body;
  const user_id = req.user.user_id;

  if (!book_id) {
    return res.status(400).json({ success: false, message: 'book_id is required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Check available copies (lock the row)
    const [[book]] = await conn.query(
      'SELECT available_copies, title FROM books WHERE book_id = ? FOR UPDATE',
      [parseInt(book_id)]
    );

    if (!book) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    if (book.available_copies <= 0) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'No copies available for borrowing' });
    }

    // Check if user already has this book borrowed
    const [[existing]] = await conn.query(
      `SELECT borrow_id FROM borrow_records
       WHERE user_id = ? AND book_id = ? AND status IN ('borrowed', 'overdue')`,
      [user_id, parseInt(book_id)]
    );

    if (existing) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'You have already borrowed this book' });
    }

    // Calculate due date
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + parseInt(days));
    const dueDateStr = dueDate.toISOString().slice(0, 10);

    // Insert borrow record
    await conn.query(
      `INSERT INTO borrow_records (user_id, book_id, due_date, status, fine_amount)
       VALUES (?, ?, ?, 'borrowed', 0.00)`,
      [user_id, parseInt(book_id), dueDateStr]
    );

    // Decrease available copies
    await conn.query(
      'UPDATE books SET available_copies = available_copies - 1 WHERE book_id = ?',
      [parseInt(book_id)]
    );

    // Log to audit_log — correct columns: user_id, action, table_name, record_id, description
    await conn.query(
      `INSERT INTO audit_log (user_id, action, table_name, record_id, description)
       VALUES (?, 'BORROW', 'borrow_records', ?, ?)`,
      [user_id, parseInt(book_id), `User ${user_id} borrowed "${book.title}" due ${dueDateStr}`]
    );

    await conn.commit();
    res.status(201).json({
      success: true,
      message: 'Book borrowed successfully',
      due_date: dueDateStr
    });

  } catch (err) {
    await conn.rollback();
    console.error('borrowBook error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// POST /api/borrow/return/:id — Return a book
const returnBook = async (req, res) => {
  const borrow_id = parseInt(req.params.id);
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // Get borrow record with book title
    const [[borrow]] = await conn.query(
      `SELECT br.*, b.title FROM borrow_records br
       INNER JOIN books b ON br.book_id = b.book_id
       WHERE br.borrow_id = ?`,
      [borrow_id]
    );

    if (!borrow) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Borrow record not found' });
    }

    if (borrow.status === 'returned') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'This book has already been returned' });
    }

    // Calculate fine — Rs. 10 per overdue day
    const today = new Date();
    const dueDate = new Date(borrow.due_date);
    const daysLate = Math.max(0, Math.floor((today - dueDate) / (1000 * 60 * 60 * 24)));
    const fine = daysLate * 10;

    // Update borrow record
    await conn.query(
      `UPDATE borrow_records
       SET status = 'returned', returned_at = NOW(), fine_amount = ?
       WHERE borrow_id = ?`,
      [fine, borrow_id]
    );

    // Increase available copies
    await conn.query(
      'UPDATE books SET available_copies = available_copies + 1 WHERE book_id = ?',
      [borrow.book_id]
    );

    // Log to audit_log — correct columns: user_id, action, table_name, record_id, description
    await conn.query(
      `INSERT INTO audit_log (user_id, action, table_name, record_id, description)
       VALUES (?, 'RETURN', 'borrow_records', ?, ?)`,
      [borrow.user_id, borrow.book_id, `Book "${borrow.title}" returned. Fine: Rs. ${fine}`]
    );

    await conn.commit();
    res.json({
      success: true,
      message: 'Book returned successfully',
      fine_amount: fine,
      days_late: daysLate
    });

  } catch (err) {
    await conn.rollback();
    console.error('returnBook error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/borrow/my — Current user's borrow history
const myBorrows = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        br.borrow_id,
        b.book_id,
        b.title,
        b.cover_url,
        CONCAT(a.first_name, ' ', a.last_name) AS author_name,
        br.borrowed_at,
        br.due_date,
        br.returned_at,
        br.fine_amount,
        br.status,
        GREATEST(0, DATEDIFF(CURDATE(), br.due_date)) AS days_overdue
      FROM borrow_records br
      INNER JOIN books   b ON br.book_id  = b.book_id
      INNER JOIN authors a ON b.author_id = a.author_id
      WHERE br.user_id = ?
      ORDER BY br.borrowed_at DESC
    `, [req.user.user_id]);

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('myBorrows error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/borrow/all — Admin: all active borrows
const allBorrows = async (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    // Auto update overdue status
    await db.query(
      `UPDATE borrow_records
       SET status = 'overdue'
       WHERE status = 'borrowed' AND due_date < CURDATE()`
    );

    const [rows] = await db.query(`
      SELECT
        br.borrow_id,
        u.full_name   AS borrower,
        u.email,
        u.phone,
        b.title       AS book_title,
        br.borrowed_at,
        br.due_date,
        br.status,
        GREATEST(0, DATEDIFF(CURDATE(), br.due_date)) AS days_overdue,
        br.fine_amount
      FROM borrow_records br
      INNER JOIN users u ON br.user_id = u.user_id
      INNER JOIN books b ON br.book_id = b.book_id
      WHERE br.status IN ('borrowed', 'overdue')
      ORDER BY days_overdue DESC, br.due_date ASC
      LIMIT ? OFFSET ?
    `, [parseInt(limit), parseInt(offset)]);

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('allBorrows error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/borrow/stats — Library statistics
const borrowStats = async (req, res) => {
  try {
    // Auto update overdue status
    await db.query(
      `UPDATE borrow_records SET status = 'overdue'
       WHERE status = 'borrowed' AND due_date < CURDATE()`
    );

    const [[stats]] = await db.query(`
      SELECT
        (SELECT COUNT(*)                          FROM books)                                    AS total_books,
        (SELECT COALESCE(SUM(total_copies), 0)    FROM books)                                    AS total_copies,
        (SELECT COALESCE(SUM(available_copies),0) FROM books)                                    AS available_copies,
        (SELECT COUNT(*)                          FROM users WHERE role = 'member')              AS total_members,
        (SELECT COUNT(*)                          FROM borrow_records WHERE status = 'borrowed') AS active_borrows,
        (SELECT COUNT(*)                          FROM borrow_records WHERE status = 'overdue')  AS overdue_borrows,
        (SELECT COALESCE(SUM(fine_amount), 0)     FROM borrow_records)                           AS total_fines
    `);

    const [topBooks] = await db.query(`
      SELECT
        b.title,
        COUNT(br.borrow_id) AS borrow_count
      FROM borrow_records br
      INNER JOIN books b ON br.book_id = b.book_id
      GROUP BY br.book_id, b.title
      ORDER BY borrow_count DESC
      LIMIT 5
    `);

    const [monthlyTrend] = await db.query(`
      SELECT
        DATE_FORMAT(borrowed_at, '%Y-%m') AS month,
        COUNT(*) AS borrows
      FROM borrow_records
      WHERE borrowed_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
      GROUP BY month
      ORDER BY month ASC
    `);

    res.json({ success: true, stats, topBooks, monthlyTrend });
  } catch (err) {
    console.error('borrowStats error:', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { borrowBook, returnBook, myBorrows, allBorrows, borrowStats };