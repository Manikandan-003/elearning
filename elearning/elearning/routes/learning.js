// Student actions: enrolling, marking lessons complete, viewing own progress.
const router = require('express').Router();
const db = require('../db');
const { requireRole } = require('../middleware/auth');

router.post('/enroll/:courseId', requireRole('student'), async (req, res, next) => {
  try {
    const [c] = await db.query('SELECT id FROM courses WHERE id=?', [req.params.courseId]);
    if (!c.length) return res.status(404).json({ error: 'Course not found.' });
    await db.query('INSERT IGNORE INTO enrollments (student_id, course_id) VALUES (?,?)',
      [req.session.user.id, req.params.courseId]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/my-courses', requireRole('student'), async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.title, c.description, u.name AS instructor,
              (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS total,
              (SELECT COUNT(*) FROM lesson_progress lp JOIN lessons l ON l.id = lp.lesson_id
               WHERE lp.student_id = e.student_id AND l.course_id = c.id) AS completed
       FROM enrollments e JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = c.instructor_id WHERE e.student_id = ? ORDER BY e.enrolled_at DESC`,
      [req.session.user.id]);
    res.json(rows);
  } catch (e) { next(e); }
});

async function enrolledInLesson(studentId, lessonId) {
  const [rows] = await db.query(
    `SELECT l.id FROM lessons l JOIN enrollments e ON e.course_id = l.course_id
     WHERE l.id = ? AND e.student_id = ?`, [lessonId, studentId]);
  return rows.length > 0;
}

router.post('/lessons/:lessonId/complete', requireRole('student'), async (req, res, next) => {
  try {
    if (!(await enrolledInLesson(req.session.user.id, req.params.lessonId))) {
      return res.status(403).json({ error: 'Enroll in the course first.' });
    }
    await db.query('INSERT IGNORE INTO lesson_progress (student_id, lesson_id) VALUES (?,?)',
      [req.session.user.id, req.params.lessonId]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.delete('/lessons/:lessonId/complete', requireRole('student'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM lesson_progress WHERE student_id=? AND lesson_id=?',
      [req.session.user.id, req.params.lessonId]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
