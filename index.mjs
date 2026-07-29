import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { dirname, join, extname } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';
import { scryptSync, randomBytes, timingSafeEqual } from 'crypto';
import db from './db.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.ico': 'image/x-icon', '.png': 'image/png', '.svg': 'image/svg+xml' };

const AVATAR_COLORS = ['#7C3AED','#0891B2','#059669','#DB2777','#EA580C','#2563EB','#D97706','#9333EA','#DC2626','#65A30D'];

function hashPassword(pwd) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(pwd, salt, 64).toString('hex');
}

function verifyPassword(pwd, stored) {
  const [salt, hash] = stored.split(':');
  try { return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(pwd, salt, 64)); } catch { return false; }
}

function genToken() { return randomBytes(32).toString('hex'); }

function getAuthUser(c) {
  const auth = c.req.header('Authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const session = db.prepare("SELECT user_id FROM sessions WHERE token = ? AND expires_at > datetime('now')").get(auth.slice(7));
  if (!session) return null;
  return db.prepare('SELECT id, username, display_name, bio, avatar_color, email, created_at FROM users WHERE id = ?').get(session.user_id);
}

const app = new Hono();
app.use('*', cors());

// ─── API ──────────────────────────────────────────────────────────────────────

app.get('/api/reviews', (c) => {
  const genre = c.req.query('genre');
  const sort = c.req.query('sort') || 'recent';
  const search = c.req.query('search') || '';

  let query = 'SELECT r.*, u.username FROM reviews r LEFT JOIN users u ON r.user_id = u.id WHERE 1=1';
  const params = [];

  if (genre && genre !== 'all') {
    query += ' AND r.genre = ?';
    params.push(genre);
  }
  if (search) {
    query += ' AND (r.album_name LIKE ? OR r.artist LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  query += sort === 'top' ? ' ORDER BY r.rating DESC, r.likes DESC' : ' ORDER BY r.created_at DESC';

  const reviews = db.prepare(query).all(...params);
  return c.json(reviews);
});

app.get('/api/reviews/:id', (c) => {
  const review = db.prepare('SELECT r.*, u.username FROM reviews r LEFT JOIN users u ON r.user_id = u.id WHERE r.id = ?').get(c.req.param('id'));
  if (!review) return c.json({ error: 'Not found' }, 404);
  return c.json(review);
});

app.post('/api/reviews', async (c) => {
  const body = await c.req.json();
  const { album_name, artist, genre, rating, review_text, reviewer_name } = body;
  const user = getAuthUser(c);

  const effectiveName = user ? user.display_name : reviewer_name;
  if (!album_name || !artist || !genre || !rating || !review_text || !effectiveName) {
    return c.json({ error: 'All fields required' }, 400);
  }
  if (rating < 1 || rating > 10) return c.json({ error: 'Rating must be 1–10' }, 400);
  if (review_text.length < 50) return c.json({ error: 'Review must be at least 50 characters' }, 400);

  const colors = [
    '#7C3AED','#0891B2','#059669','#DB2777','#EA580C',
    '#DC2626','#2563EB','#D97706','#65A30D','#9333EA',
  ];
  const hash = [...album_name].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const cover_color = colors[hash % colors.length];

  const review = db.prepare(`
    INSERT INTO reviews (album_name, artist, genre, rating, review_text, reviewer_name, cover_color, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    RETURNING *
  `).get(album_name, artist, genre, Number(rating), review_text, effectiveName, cover_color, user ? user.id : null);

  return c.json(review, 201);
});

app.post('/api/reviews/:id/like', async (c) => {
  const id = c.req.param('id');
  const { sessionId } = await c.req.json();
  if (!sessionId) return c.json({ error: 'Session ID required' }, 400);

  const existing = db.prepare('SELECT 1 FROM liked_reviews WHERE review_id = ? AND session_id = ?').get(id, sessionId);
  if (existing) {
    db.prepare('DELETE FROM liked_reviews WHERE review_id = ? AND session_id = ?').run(id, sessionId);
    db.prepare('UPDATE reviews SET likes = MAX(0, likes - 1) WHERE id = ?').run(id);
    const { likes } = db.prepare('SELECT likes FROM reviews WHERE id = ?').get(id);
    return c.json({ liked: false, likes });
  } else {
    db.prepare('INSERT INTO liked_reviews (review_id, session_id) VALUES (?, ?)').run(id, sessionId);
    db.prepare('UPDATE reviews SET likes = likes + 1 WHERE id = ?').run(id);
    const { likes } = db.prepare('SELECT likes FROM reviews WHERE id = ?').get(id);
    return c.json({ liked: true, likes });
  }
});

app.get('/api/reviews/:id/songs', (c) => {
  const songs = db.prepare('SELECT * FROM song_ratings WHERE review_id = ? ORDER BY created_at ASC').all(c.req.param('id'));
  return c.json(songs);
});

app.post('/api/reviews/:id/songs', async (c) => {
  const id = c.req.param('id');
  const { song_name, rating } = await c.req.json();
  if (!song_name || !song_name.trim()) return c.json({ error: 'Song name required' }, 400);
  if (!rating || rating < 1 || rating > 10) return c.json({ error: 'Rating must be 1–10' }, 400);
  const review = db.prepare('SELECT id FROM reviews WHERE id = ?').get(id);
  if (!review) return c.json({ error: 'Review not found' }, 404);
  const song = db.prepare('INSERT INTO song_ratings (review_id, song_name, rating) VALUES (?, ?, ?) RETURNING *')
    .get(id, song_name.trim(), Number(rating));
  return c.json(song, 201);
});

app.delete('/api/songs/:id', (c) => {
  const result = db.prepare('DELETE FROM song_ratings WHERE id = ?').run(c.req.param('id'));
  if (result.changes === 0) return c.json({ error: 'Not found' }, 404);
  return c.json({ ok: true });
});

app.get('/api/genres', (c) => {
  const genres = db.prepare('SELECT DISTINCT genre FROM reviews ORDER BY genre').all();
  return c.json(genres.map(g => g.genre));
});

// ─── Auth & Users ─────────────────────────────────────────────────────────────

app.post('/api/auth/register', async (c) => {
  const { username, email, password, display_name } = await c.req.json();
  if (!username || !email || !password || !display_name) return c.json({ error: 'All fields required' }, 400);
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) return c.json({ error: 'Username must be 3–20 characters: letters, numbers, underscores' }, 400);
  if (password.length < 8) return c.json({ error: 'Password must be at least 8 characters' }, 400);
  if (!display_name.trim()) return c.json({ error: 'Display name required' }, 400);

  const lEmail = email.toLowerCase().trim();
  const lUsername = username.toLowerCase();
  if (db.prepare('SELECT 1 FROM users WHERE LOWER(email) = ?').get(lEmail)) return c.json({ error: 'Email already in use' }, 409);
  if (db.prepare('SELECT 1 FROM users WHERE LOWER(username) = ?').get(lUsername)) return c.json({ error: 'Username already taken' }, 409);

  const colorHash = [...username].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const avatar_color = AVATAR_COLORS[colorHash % AVATAR_COLORS.length];

  const user = db.prepare(`
    INSERT INTO users (username, email, password_hash, display_name, avatar_color)
    VALUES (?, ?, ?, ?, ?)
    RETURNING id, username, display_name, bio, avatar_color, created_at
  `).get(username, lEmail, hashPassword(password), display_name.trim(), avatar_color);

  const token = genToken();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))").run(token, user.id);
  return c.json({ token, user }, 201);
});

app.post('/api/auth/login', async (c) => {
  const { email, password } = await c.req.json();
  if (!email || !password) return c.json({ error: 'Email and password required' }, 400);
  const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email.toLowerCase().trim());
  if (!row || !verifyPassword(password, row.password_hash)) return c.json({ error: 'Invalid email or password' }, 401);
  const token = genToken();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))").run(token, row.id);
  const { password_hash: _, ...user } = row;
  return c.json({ token, user });
});

app.get('/api/auth/me', (c) => {
  const user = getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  return c.json({ user });
});

app.post('/api/auth/logout', (c) => {
  const auth = c.req.header('Authorization');
  if (auth?.startsWith('Bearer ')) db.prepare('DELETE FROM sessions WHERE token = ?').run(auth.slice(7));
  return c.json({ ok: true });
});

app.get('/api/users/:username', (c) => {
  const user = db.prepare('SELECT id, username, display_name, bio, avatar_color, created_at FROM users WHERE LOWER(username) = ?').get(c.req.param('username').toLowerCase());
  if (!user) return c.json({ error: 'User not found' }, 404);
  const reviews = db.prepare('SELECT r.*, u.username FROM reviews r LEFT JOIN users u ON r.user_id = u.id WHERE r.user_id = ? ORDER BY r.created_at DESC').all(user.id);
  return c.json({ user, reviews });
});

app.put('/api/users/me', async (c) => {
  const user = getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const { display_name, bio } = await c.req.json();
  if (!display_name?.trim()) return c.json({ error: 'Display name required' }, 400);
  const updated = db.prepare('UPDATE users SET display_name = ?, bio = ? WHERE id = ? RETURNING id, username, display_name, bio, avatar_color, created_at')
    .get(display_name.trim(), (bio || '').trim().slice(0, 300), user.id);
  return c.json({ user: updated });
});

// ─── Static files ─────────────────────────────────────────────────────────────

app.get('*', (c) => {
  const pathname = new URL(c.req.url).pathname;
  const target = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  const filePath = join(__dir, 'public', target);
  try {
    const content = readFileSync(filePath);
    const mime = MIME[extname(filePath)] || 'application/octet-stream';
    return new Response(content, { headers: { 'Content-Type': mime } });
  } catch {
    const html = readFileSync(join(__dir, 'public', 'index.html'));
    return new Response(html, { headers: { 'Content-Type': 'text/html' } });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

const port = Number(process.env.PORT) || 3000;
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, () => {
  console.log(`Grooves running on http://0.0.0.0:${port}`);
});
