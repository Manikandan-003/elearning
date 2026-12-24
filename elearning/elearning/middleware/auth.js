// Server-side access control. Hiding a button in the page is not enough.
function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ error: 'Please log in.' });
    if (req.session.user.role !== role) {
      return res.status(403).json({ error: `Only ${role}s can do this.` });
    }
    next();
  };
}

module.exports = { requireRole };
