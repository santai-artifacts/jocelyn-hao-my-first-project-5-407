import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { dirname, join, extname } from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';
import db from './db.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.ico': 'image/x-icon', '.png': 'image/png', '.svg': 'image/svg+xml' };

const app = new Hono();
app.use('*', cors());

// ─── API ──────────────────────────────────────────────────────────────────────

app.get('/api/reviews', (c) => {
  const genre = c.req.query('genre');
  const sort = c.req.query('sort') || 'recent';
  const search = c.req.query('search') || '';

  let query = 'SELECT * FROM reviews WHERE 1=1';
  const params = [];

  if (genre && genre !== 'all') {
    query += ' AND genre = ?';
    params.push(genre);
  }
  if (search) {
    query += ' AND (album_name LIKE ? OR artist LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  query += sort === 'top' ? ' ORDER BY rating DESC, likes DESC' : ' ORDER BY created_at DESC';

  const reviews = db.prepare(query).all(...params);
  return c.json(reviews);
});

app.get('/api/reviews/:id', (c) => {
  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(c.req.param('id'));
  if (!review) return c.json({ error: 'Not found' }, 404);
  return c.json(review);
});

app.post('/api/reviews', async (c) => {
  const body = await c.req.json();
  const { album_name, artist, genre, rating, review_text, reviewer_name } = body;

  if (!album_name || !artist || !genre || !rating || !review_text || !reviewer_name) {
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
    INSERT INTO reviews (album_name, artist, genre, rating, review_text, reviewer_name, cover_color)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    RETURNING *
  `).get(album_name, artist, genre, Number(rating), review_text, reviewer_name, cover_color);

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
