const router = require('express').Router();
const db = require('../db');
const { requireRole } = require('../middleware/auth');

// Catalog (public)
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.title, c.description, u.name AS instructor,
              (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
       FROM courses c JOIN users u ON u.id = c.instructor_id ORDER BY c.created_at DESC`
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// Instructor's own courses
router.get('/mine', requireRole('instructor'), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.title, c.description,
              (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
              (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
       FROM courses c WHERE c.instructor_id = ? ORDER BY c.created_at DESC`,
      [req.session.user.id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// One course with its lessons, plus the viewer's enrollment/progress if a student
router.get('/:id', async (req, res, next) => {
  try {
    const [cs] = await db.query(
      `SELECT c.id, c.title, c.description, c.instructor_id, u.name AS instructor
       FROM courses c JOIN users u ON u.id = c.instructor_id WHERE c.id = ?`, [req.params.id]);
    if (!cs.length) return res.status(404).json({ error: 'Course not found.' });
    const course = cs[0];
    const [lessons] = await db.query(
      'SELECT id, title, content, video_url, position FROM lessons WHERE course_id = ? ORDER BY position, id',
      [course.id]);
    const user = req.session.user;
    course.enrolled = false;
    course.completed = [];
    course.isOwner = !!user && user.role === 'instructor' && user.id === course.instructor_id;
    if (user && user.role === 'student') {
      const [en] = await db.query('SELECT id FROM enrollments WHERE student_id=? AND course_id=?', [user.id, course.id]);
      course.enrolled = en.length > 0;
      const [done] = await db.query(
        `SELECT lp.lesson_id FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
         WHERE lp.student_id = ? AND l.course_id = ?`, [user.id, course.id]);
      course.completed = done.map(d => d.lesson_id);
    }
    // Lesson bodies are only for enrolled students and the owning instructor
    course.lessons = (course.enrolled || course.isOwner)
      ? lessons
      : lessons.map(l => ({ id: l.id, title: l.title, position: l.position }));
    res.json(course);
  } catch (e) { next(e); }
});

router.post('/', requireRole('instructor'), async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required.' });
    const [r] = await db.query(
      'INSERT INTO courses (instructor_id, title, description) VALUES (?,?,?)',
      [req.session.user.id, title.trim(), description || '']);
    res.json({ id: r.insertId });
  } catch (e) { next(e); }
});

// Returns true if the logged-in instructor owns the course; otherwise replies 403.
async function ownCourse(req, res) {
  const [rows] = await db.query('SELECT id FROM courses WHERE id=? AND instructor_id=?',
    [req.params.id, req.session.user.id]);
  if (!rows.length) { res.status(403).json({ error: 'You can only change your own courses.' }); return false; }
  return true;
}

router.put('/:id', requireRole('instructor'), async (req, res, next) => {
  try {
    if (!(await ownCourse(req, res))) return;
    const { title, description } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required.' });
    await db.query('UPDATE courses SET title=?, description=? WHERE id=?',
      [title.trim(), description || '', req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.delete('/:id', requireRole('instructor'), async (req, res, next) => {
  try {
    if (!(await ownCourse(req, res))) return;
    await db.query('DELETE FROM courses WHERE id=?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Lessons
router.post('/:id/lessons', requireRole('instructor'), async (req, res, next) => {
  try {
    if (!(await ownCourse(req, res))) return;
    const { title, content, video_url } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Lesson title is required.' });
    const [[m]] = await db.query('SELECT COALESCE(MAX(position),0)+1 AS p FROM lessons WHERE course_id=?', [req.params.id]);
    const [r] = await db.query(
      'INSERT INTO lessons (course_id, title, content, video_url, position) VALUES (?,?,?,?,?)',
      [req.params.id, title.trim(), content || '', video_url || null, m.p]);
    res.json({ id: r.insertId });
  } catch (e) { next(e); }
});

router.put('/:id/lessons/:lessonId', requireRole('instructor'), async (req, res, next) => {
  try {
    if (!(await ownCourse(req, res))) return;
    const { title, content, video_url } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Lesson title is required.' });
    await db.query('UPDATE lessons SET title=?, content=?, video_url=? WHERE id=? AND course_id=?',
      [title.trim(), content || '', video_url || null, req.params.lessonId, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.delete('/:id/lessons/:lessonId', requireRole('instructor'), async (req, res, next) => {
  try {
    if (!(await ownCourse(req, res))) return;
    await db.query('DELETE FROM lessons WHERE id=? AND course_id=?', [req.params.lessonId, req.params.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Instructor: who is enrolled and how far along
router.get('/:id/progress', requireRole('instructor'), async (req, res, next) => {
  try {
    if (!(await ownCourse(req, res))) return;
    const [[t]] = await db.query('SELECT COUNT(*) AS n FROM lessons WHERE course_id=?', [req.params.id]);
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, e.enrolled_at,
              (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
               WHERE lp.student_id = u.id AND l.course_id = e.course_id) AS completed
       FROM enrollments e JOIN users u ON u.id = e.student_id WHERE e.course_id = ?`, [req.params.id]);
    res.json({ total_lessons: t.n, students: rows });
  } catch (e) { next(e); }
});

module.exports = router;
