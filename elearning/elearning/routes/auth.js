const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password || !['student', 'instructor'].includes(role)) {
      return res.status(400).json({ error: 'Name, email, password and a valid role are required.' });
    }
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    const cleanEmail = email.trim().toLowerCase();
    const [dupe] = await db.query('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (dupe.length) return res.status(409).json({ error: 'That email is already registered.' });
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)',
      [name.trim(), cleanEmail, hash, role]
    );
    req.session.user = { id: r.insertId, name: name.trim(), role };
    res.json(req.session.user);
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [(email || '').trim().toLowerCase()]);
    const u = rows[0];
    if (!u || !(await bcrypt.compare(password || '', u.password_hash))) {
      return res.status(401).json({ error: 'Wrong email or password.' });
    }
    req.session.user = { id: u.id, name: u.name, role: u.role };
    res.json(req.session.user);
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));

router.get('/me', (req, res) => res.json(req.session.user || null));

module.exports = router;
