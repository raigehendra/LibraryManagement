// controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

// Nepal phone validation — valid prefixes for NTC, Ncell, Smart Cell
const NEPAL_PREFIXES = ['980','981','982','984','985','986','974','975','961','962','972','963','988'];

function validateNepalPhone(phone) {
  const clean = phone.replace(/\s+/g, '');
  if (!/^\d{10}$/.test(clean)) return 'Phone must be exactly 10 digits';
  if (!NEPAL_PREFIXES.includes(clean.substring(0, 3))) {
    return `Invalid Nepal number. Must start with: ${NEPAL_PREFIXES.slice(0,6).join(', ')} etc.`;
  }
  return null; // valid
}

// POST /api/auth/register
const register = async (req, res) => {
  const { username, email, password, full_name, phone } = req.body;

  if (!username || !email || !password || !full_name || !phone) {
    return res.status(400).json({ success: false, message: 'All fields including phone are required' });
  }

  // Validate Nepal phone number
  const phoneError = validateNepalPhone(phone);
  if (phoneError) {
    return res.status(400).json({ success: false, message: phoneError });
  }

  // Validate username format (lowercase, letters, numbers, underscore only)
  if (!/^[a-z0-9_]{3,50}$/.test(username)) {
    return res.status(400).json({ success: false, message: 'Username must be 3-50 characters: lowercase letters, numbers, underscore only' });
  }

  try {
    // Check for duplicate email
    const [emailCheck] = await db.query('SELECT user_id FROM users WHERE email = ?', [email]);
    if (emailCheck.length) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    // Check for duplicate username (case-insensitive)
    const [userCheck] = await db.query(
      'SELECT user_id FROM users WHERE LOWER(username) = LOWER(?)', [username]
    );
    if (userCheck.length) {
      return res.status(409).json({ success: false, message: 'Username already taken — please choose another' });
    }

    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (username, email, password_hash, full_name, phone) VALUES (?, ?, ?, ?, ?)',
      [username, email, hash, full_name, phone || null]
    );

    const token = jwt.sign(
      { user_id: result.insertId, username, role: 'member' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: { user_id: result.insertId, username, email, full_name, role: 'member' }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password required' });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM users WHERE email = ? AND is_active = TRUE',
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { user_id: user.user_id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      token,
      user: {
        user_id:   user.user_id,
        username:  user.username,
        email:     user.email,
        full_name: user.full_name,
        role:      user.role
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT user_id, username, email, full_name, phone, role, created_at FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { register, login, getMe };
