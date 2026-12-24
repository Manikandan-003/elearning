// Shared helpers used by every page.

// Escape text before putting it into HTML (prevents XSS).
function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Talk to the server. Throws an Error with the server's message on failure.
async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

function showMsg(id, text, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `msg show ${type}`;
}

function dashboardFor(user) {
  return user.role === 'instructor' ? '/instructor-dashboard.html' : '/student-dashboard.html';
}

function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

// Inline SVG icons (Feather-style outlines). Colour follows the surrounding text.
const ICONS = {
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  play: '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>'
};

function icon(name, size = 16) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

// Draws the navbar and footer, and returns the logged-in user (or null).
// requiredRole: send visitors away if they are not logged in as that role.
async function initPage(requiredRole) {
  let user = null;
  try { user = await api('/api/auth/me'); } catch (e) { /* treat as logged out */ }

  if (requiredRole && (!user || user.role !== requiredRole)) {
    window.location.href = user ? dashboardFor(user) : '/login.html';
    return null;
  }

  const here = window.location.pathname;
  const active = (href) => (here === href || (href === '/index.html' && here === '/')) ? 'active' : '';
  const nav = document.getElementById('navbar');
  if (nav) {
    const links = user
      ? `<a class="link ${active('/index.html')}" href="/index.html">Courses</a>
         <a class="link ${active(dashboardFor(user))}" href="${dashboardFor(user)}">My Dashboard</a>
         <span class="user-chip">
           <span class="avatar">${esc(initials(user.name))}</span>
           <span class="who-name">${esc(user.name)}</span>
           <span class="role-tag">${esc(user.role)}</span>
         </span>
         <a class="link" href="#" id="logoutLink">Log out</a>`
      : `<a class="link ${active('/index.html')}" href="/index.html">Courses</a>
         <a class="link ${active('/login.html')}" href="/login.html">Log in</a>
         <a class="cta" href="/register.html">Sign up free</a>`;
    nav.innerHTML = `<a class="brand" href="/index.html"><span class="brand-logo">${icon('cap', 20)}</span>LearnHub</a><nav>${links}</nav>`;
    const out = document.getElementById('logoutLink');
    if (out) out.addEventListener('click', async (e) => {
      e.preventDefault();
      await api('/api/auth/logout', 'POST');
      window.location.href = '/index.html';
    });
  }

  if (!document.getElementById('footer')) {
    const f = document.createElement('footer');
    f.id = 'footer';
    f.className = 'footer';
    f.innerHTML = `<b>LearnHub</b> &middot; Online E-Learning System &middot; &copy; ${new Date().getFullYear()}`;
    document.body.appendChild(f);
  }
  return user;
}

function courseId() {
  return new URLSearchParams(window.location.search).get('id');
}

function progressBar(done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return `<div class="progress ${pct === 100 ? 'done' : ''}"><span style="width:${pct}%"></span></div>
          <div class="progress-label"><span>${done} of ${total} lessons</span><b>${pct}%</b></div>`;
}

// Colour variant (0-4) and glyph picked from the course id and title.
function bannerClass(id) { return `b${Number(id) % 5}`; }
function glyph(title) { return esc(String(title || '?').trim().charAt(0).toUpperCase()); }

function courseBanner(c, pillText) {
  return `<div class="banner ${bannerClass(c.id)}">
            <span class="glyph">${glyph(c.title)}</span>
            ${pillText ? `<span class="pill">${esc(pillText)}</span>` : ''}
          </div>`;
}
