import { Hono } from 'hono';
import { initDb, getAllPosts, getPostBySlug, getPostsByCategory, type Post } from './db';

const app = new Hono();
initDb();

// ── Helpers ────────────────────────────────────────────────────────────────

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function formatDate(d: string) {
  try {
    return new Date(d + 'T12:00:00').toLocaleDateString('en-US', {
      month: 'long', day: 'numeric', year: 'numeric',
    });
  } catch { return d; }
}

const PIN = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;

// ── Layout ─────────────────────────────────────────────────────────────────

function layout(title: string, content: string, active = '') {
  const nav = [
    { href: '/', label: 'Home', key: 'home' },
    { href: '/category/coffee', label: 'Coffee', key: 'coffee' },
    { href: '/category/restaurant', label: 'Restaurants', key: 'restaurant' },
    { href: '/about', label: 'About', key: 'about' },
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title === 'Home' ? 'Cups &amp; Tables' : esc(title) + ' — Cups &amp; Tables'}</title>
  <meta name="description" content="Honest, opinionated reviews of New York City's best coffee shops and restaurants.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    img { display: block; max-width: 100%; }

    :root {
      --bg:       #FAFAF8;
      --fg:       #1C1917;
      --accent:   #854D0E;
      --accent-d: #713D0A;
      --muted:    #78716C;
      --border:   #E7E5E4;
      --white:    #FFFFFF;
      --serif:    'Playfair Display', Georgia, serif;
      --sans:     'Inter', system-ui, sans-serif;
    }

    html { scroll-behavior: smooth; }

    body {
      font-family: var(--sans);
      background: var(--bg);
      color: var(--fg);
      line-height: 1.6;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    main { flex: 1; }

    /* ── HEADER ── */
    .site-header {
      background: var(--white);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 50;
    }
    .header-inner {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 24px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .site-logo {
      font-family: var(--serif);
      font-size: 20px;
      font-weight: 700;
      text-decoration: none;
      color: var(--fg);
      letter-spacing: -0.3px;
    }
    .site-logo em { font-style: normal; color: var(--accent); }
    .site-nav { display: flex; align-items: center; gap: 4px; }
    .nav-link {
      font-size: 14px;
      font-weight: 500;
      padding: 6px 14px;
      border-radius: 8px;
      text-decoration: none;
      color: var(--muted);
      transition: color .15s, background .15s;
    }
    .nav-link:hover { color: var(--fg); background: var(--bg); }
    .nav-link.on { color: var(--fg); font-weight: 600; }

    /* ── HERO ── */
    .hero {
      position: relative;
      height: min(520px, 55vw);
      min-height: 340px;
      overflow: hidden;
      background: #111;
    }
    .hero-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: .48;
    }
    .hero-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(8,6,4,.9) 0%, rgba(8,6,4,.05) 65%);
    }
    .hero-body {
      position: relative;
      z-index: 2;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 24px 48px;
    }
    .hero-eyebrow {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
    }
    .hero-badge {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      padding: 4px 12px;
      border-radius: 100px;
      background: var(--accent);
      color: #fff;
    }
    .hero-nbhd {
      font-size: 13px;
      color: rgba(255,255,255,.6);
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .hero-title {
      font-family: var(--serif);
      font-size: clamp(28px, 3.5vw, 48px);
      font-weight: 700;
      color: #fff;
      line-height: 1.15;
      max-width: 660px;
      margin-bottom: 14px;
    }
    .hero-excerpt {
      font-size: 16px;
      color: rgba(255,255,255,.72);
      max-width: 520px;
      line-height: 1.65;
      margin-bottom: 28px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 11px 22px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      border: none;
      cursor: pointer;
      font-family: var(--sans);
      transition: all .15s;
    }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-d); transform: translateY(-1px); }
    .btn-outline { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.4); }
    .btn-outline:hover { background: rgba(255,255,255,.1); }

    /* ── STATS ── */
    .stats-bar {
      background: var(--white);
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
    }
    .stats-inner {
      max-width: 1200px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
    }
    .stat {
      padding: 28px 16px;
      text-align: center;
      border-right: 1px solid var(--border);
    }
    .stat:last-child { border-right: none; }
    .stat-num {
      font-family: var(--serif);
      font-size: 38px;
      font-weight: 700;
      color: var(--accent);
      line-height: 1;
    }
    .stat-lbl { font-size: 13px; color: var(--muted); margin-top: 4px; }

    /* ── SECTION ── */
    .section { padding: 56px 0; }
    .container { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
    .section-hd {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 28px;
    }
    .section-title { font-family: var(--serif); font-size: 26px; font-weight: 700; }
    .view-all { font-size: 14px; font-weight: 500; color: var(--accent); text-decoration: none; }
    .view-all:hover { text-decoration: underline; }

    /* ── GRID ── */
    .posts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 24px;
    }

    /* ── CARD ── */
    .post-card {
      display: block;
      background: var(--white);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      text-decoration: none;
      color: var(--fg);
      transition: transform .2s, box-shadow .2s;
    }
    .post-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 12px 40px rgba(0,0,0,.1);
    }
    .card-image { aspect-ratio: 16/10; overflow: hidden; background: #e5e5e5; }
    .card-image img {
      width: 100%; height: 100%;
      object-fit: cover;
      transition: transform .4s;
    }
    .post-card:hover .card-image img { transform: scale(1.05); }
    .card-content { padding: 20px; }
    .card-tag {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: .8px;
      padding: 3px 10px;
      border-radius: 100px;
      margin-bottom: 10px;
    }
    .tag-coffee { background: #FEF3C7; color: #92400E; }
    .tag-restaurant { background: #DCFCE7; color: #166534; }
    .card-title {
      font-family: var(--serif);
      font-size: 17px;
      font-weight: 700;
      line-height: 1.3;
      margin-bottom: 8px;
    }
    .card-excerpt {
      font-size: 14px;
      color: var(--muted);
      line-height: 1.6;
      margin-bottom: 16px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .card-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 14px;
      border-top: 1px solid var(--border);
      font-size: 13px;
      color: var(--muted);
    }
    .meta-place { display: flex; align-items: center; gap: 4px; }
    .meta-rating { font-weight: 600; color: var(--accent); }

    /* ── POST PAGE ── */
    .post-hero { height: min(460px, 52vw); min-height: 280px; overflow: hidden; }
    .post-hero img { width: 100%; height: 100%; object-fit: cover; }
    .post-article { max-width: 720px; margin: 0 auto; padding: 48px 24px 80px; }
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
      color: var(--muted);
      text-decoration: none;
      margin-bottom: 28px;
      transition: color .15s;
    }
    .back-btn:hover { color: var(--accent); }
    .post-tags {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .post-nbhd { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--muted); }
    .post-rating {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 13px;
      font-weight: 700;
      color: var(--accent);
      background: #FEF3C7;
      padding: 3px 10px;
      border-radius: 100px;
    }
    .post-title {
      font-family: var(--serif);
      font-size: clamp(28px, 4vw, 44px);
      font-weight: 700;
      line-height: 1.15;
      margin-bottom: 20px;
    }
    .post-lede {
      font-size: 18px;
      font-style: italic;
      color: var(--muted);
      line-height: 1.7;
      margin-bottom: 32px;
      padding-bottom: 32px;
      border-bottom: 1px solid var(--border);
    }
    .post-body { font-size: 17px; line-height: 1.85; color: #2C2824; }
    .post-body p { margin-bottom: 22px; }
    .post-body h3 {
      font-family: var(--serif);
      font-size: 22px;
      font-weight: 700;
      margin: 40px 0 16px;
    }
    .post-body em { font-style: italic; }
    .post-body strong { font-weight: 600; }
    .post-pubdate { margin-top: 40px; font-size: 13px; color: var(--muted); }

    /* ── RELATED ── */
    .related { background: #F4F1ED; padding: 56px 0; }

    /* ── CAT HEADER ── */
    .cat-header {
      border-bottom: 1px solid var(--border);
      padding: 48px 0 0;
    }
    .cat-header-inner { max-width: 1200px; margin: 0 auto; padding: 0 24px 32px; }
    .cat-title {
      font-family: var(--serif);
      font-size: clamp(28px, 4vw, 42px);
      font-weight: 700;
      margin-bottom: 8px;
    }
    .cat-sub { font-size: 16px; color: var(--muted); }
    .filter-row { display: flex; gap: 10px; margin-top: 24px; flex-wrap: wrap; }
    .fpill {
      padding: 6px 18px;
      border-radius: 100px;
      font-size: 14px;
      font-weight: 500;
      text-decoration: none;
      border: 1px solid var(--border);
      color: var(--muted);
      background: var(--white);
      transition: all .15s;
    }
    .fpill:hover, .fpill.on { background: var(--fg); color: #fff; border-color: var(--fg); }

    /* ── ABOUT ── */
    .about-banner {
      background: #1C1917;
      padding: 72px 24px;
      text-align: center;
    }
    .about-banner h1 {
      font-family: var(--serif);
      font-size: clamp(32px, 5vw, 52px);
      font-weight: 700;
      color: #fff;
      margin-bottom: 16px;
    }
    .about-banner p { font-size: 18px; color: rgba(255,255,255,.68); max-width: 500px; margin: 0 auto; line-height: 1.65; }
    .about-body { max-width: 720px; margin: 0 auto; padding: 64px 24px 80px; }
    .about-body p { font-size: 17px; line-height: 1.85; color: #2C2824; margin-bottom: 24px; }
    .about-body h2 { font-family: var(--serif); font-size: 26px; font-weight: 700; margin: 40px 0 16px; }

    /* ── FOOTER ── */
    .site-footer { background: var(--fg); color: rgba(255,255,255,.5); padding: 40px 24px 32px; }
    .footer-inner { max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
    .footer-logo { font-family: var(--serif); font-size: 20px; font-weight: 700; color: #fff; }
    .footer-logo em { font-style: normal; color: #F59E0B; }
    .footer-tag { font-size: 13px; color: rgba(255,255,255,.4); }
    .footer-nav { display: flex; gap: 20px; flex-wrap: wrap; justify-content: center; }
    .footer-nav a { font-size: 13px; color: rgba(255,255,255,.45); text-decoration: none; transition: color .15s; }
    .footer-nav a:hover { color: #fff; }
    .footer-copy { font-size: 12px; color: rgba(255,255,255,.22); margin-top: 4px; }

    /* ── 404 ── */
    .notfound { text-align: center; padding: 100px 24px; }
    .notfound h1 { font-family: var(--serif); font-size: 96px; font-weight: 700; color: var(--border); line-height: 1; margin-bottom: 16px; }
    .notfound p { font-size: 18px; color: var(--muted); margin-bottom: 28px; }

    /* ── RESPONSIVE ── */
    @media (max-width: 900px) { .posts-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 600px) {
      .posts-grid { grid-template-columns: 1fr; }
      .stats-inner { grid-template-columns: 1fr; }
      .stat { border-right: none; border-bottom: 1px solid var(--border); }
      .stat:last-child { border-bottom: none; }
      .hero-excerpt { display: none; }
      .site-nav .nav-link:not(:last-child) { display: none; }
    }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/" class="site-logo">Cups <em>&amp;</em> Tables</a>
      <nav class="site-nav">
        ${nav.map(n => `<a href="${n.href}" class="nav-link${active === n.key ? ' on' : ''}">${n.label}</a>`).join('')}
      </nav>
    </div>
  </header>
  <main>${content}</main>
  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-logo">Cups <em>&amp;</em> Tables</div>
      <div class="footer-tag">Honest reviews of New York City's best coffee shops and restaurants.</div>
      <nav class="footer-nav">
        <a href="/">Home</a>
        <a href="/category/coffee">Coffee</a>
        <a href="/category/restaurant">Restaurants</a>
        <a href="/about">About</a>
      </nav>
      <div class="footer-copy">© 2026 Cups &amp; Tables &middot; New York City</div>
    </div>
  </footer>
</body>
</html>`;
}

// ── Components ─────────────────────────────────────────────────────────────

function postCard(p: Post) {
  return `
  <a class="post-card" href="/posts/${esc(p.slug)}">
    <div class="card-image">
      <img src="${esc(p.image_url)}" alt="${esc(p.title)}" loading="lazy">
    </div>
    <div class="card-content">
      <span class="card-tag tag-${p.category}">${p.category === 'coffee' ? 'Coffee' : 'Restaurant'}</span>
      <div class="card-title">${esc(p.title)}</div>
      <div class="card-excerpt">${esc(p.excerpt)}</div>
      <div class="card-meta">
        <span class="meta-place">${PIN} ${esc(p.neighborhood)}</span>
        <span class="meta-rating">&#9733; ${p.rating.toFixed(1)}</span>
      </div>
    </div>
  </a>`;
}

// ── Routes ─────────────────────────────────────────────────────────────────

app.get('/', (c) => {
  const all = getAllPosts();
  const [featured, ...rest] = all;
  const recent = rest.slice(0, 6);

  const coffeeCount  = all.filter(p => p.category === 'coffee').length;
  const restCount    = all.filter(p => p.category === 'restaurant').length;
  const nbhds        = new Set(all.map(p => p.neighborhood)).size;

  const hero = featured ? `
  <section class="hero">
    <img class="hero-bg" src="${esc(featured.image_url)}" alt="">
    <div class="hero-overlay"></div>
    <div class="hero-body">
      <div class="hero-eyebrow">
        <span class="hero-badge">${featured.category === 'coffee' ? 'Coffee' : 'Restaurant'}</span>
        <span class="hero-nbhd">${PIN} ${esc(featured.neighborhood)}</span>
      </div>
      <h1 class="hero-title">${esc(featured.title)}</h1>
      <p class="hero-excerpt">${esc(featured.excerpt)}</p>
      <a href="/posts/${esc(featured.slug)}" class="btn btn-primary">Read the Review &rarr;</a>
    </div>
  </section>` : '';

  const stats = `
  <div class="stats-bar">
    <div class="stats-inner">
      <div class="stat"><div class="stat-num">${coffeeCount}</div><div class="stat-lbl">Coffee Shops</div></div>
      <div class="stat"><div class="stat-num">${restCount}</div><div class="stat-lbl">Restaurants</div></div>
      <div class="stat"><div class="stat-num">${nbhds}</div><div class="stat-lbl">Neighborhoods</div></div>
    </div>
  </div>`;

  const grid = `
  <section class="section">
    <div class="container">
      <div class="section-hd">
        <h2 class="section-title">Latest Reviews</h2>
        <a href="/category/coffee" class="view-all">Browse all &rarr;</a>
      </div>
      <div class="posts-grid">${recent.map(postCard).join('')}</div>
    </div>
  </section>`;

  return c.html(layout('Home', hero + stats + grid, 'home'));
});

app.get('/category/:cat', (c) => {
  const cat = c.req.param('cat');
  if (cat !== 'coffee' && cat !== 'restaurant') {
    return c.html(layout('Not Found', `<div class="notfound"><h1>404</h1><p>Page not found.</p><a href="/" class="btn btn-primary">Go Home</a></div>`), 404);
  }

  const posts = getPostsByCategory(cat);
  const title = cat === 'coffee' ? 'Coffee Shops' : 'Restaurants';
  const sub = cat === 'coffee'
    ? 'Specialty roasters, neighborhood cafés, and Viennese coffeehouses — reviewed across all five boroughs.'
    : 'Iconic institutions, hidden gems, and everything worth a detour — the best tables in New York City.';

  const body = `
  <div class="cat-header">
    <div class="cat-header-inner">
      <h1 class="cat-title">${title}</h1>
      <p class="cat-sub">${sub}</p>
      <div class="filter-row">
        <a href="/" class="fpill">All Reviews</a>
        <a href="/category/coffee" class="fpill${cat === 'coffee' ? ' on' : ''}">Coffee Shops</a>
        <a href="/category/restaurant" class="fpill${cat === 'restaurant' ? ' on' : ''}">Restaurants</a>
      </div>
    </div>
  </div>
  <section class="section">
    <div class="container">
      ${posts.length
        ? `<div class="posts-grid">${posts.map(postCard).join('')}</div>`
        : `<p style="color:var(--muted);font-size:17px">No reviews yet in this category.</p>`}
    </div>
  </section>`;

  return c.html(layout(title, body, cat));
});

app.get('/posts/:slug', (c) => {
  const post = getPostBySlug(c.req.param('slug'));

  if (!post) {
    return c.html(layout('Not Found', `
    <div class="notfound">
      <h1>404</h1>
      <p>We couldn't find that review.</p>
      <a href="/" class="btn btn-primary">Browse All Reviews</a>
    </div>`), 404);
  }

  const related = getPostsByCategory(post.category)
    .filter(p => p.slug !== post.slug)
    .slice(0, 3);

  const body = `
  <div class="post-hero">
    <img src="${esc(post.image_url)}" alt="${esc(post.title)}">
  </div>
  <article class="post-article">
    <a href="/" class="back-btn">&larr; All Reviews</a>
    <div class="post-tags">
      <span class="card-tag tag-${post.category}">${post.category === 'coffee' ? 'Coffee' : 'Restaurant'}</span>
      <span class="post-nbhd">${PIN} ${esc(post.neighborhood)}</span>
      <span class="post-rating">&#9733; ${post.rating.toFixed(1)}</span>
    </div>
    <h1 class="post-title">${esc(post.title)}</h1>
    <p class="post-lede">${esc(post.excerpt)}</p>
    <div class="post-body">${post.body}</div>
    <p class="post-pubdate">Published ${formatDate(post.published_at)}</p>
  </article>
  ${related.length ? `
  <div class="related">
    <div class="container">
      <div class="section-hd">
        <h2 class="section-title">More ${post.category === 'coffee' ? 'Coffee' : 'Restaurants'}</h2>
        <a href="/category/${post.category}" class="view-all">See all &rarr;</a>
      </div>
      <div class="posts-grid">${related.map(postCard).join('')}</div>
    </div>
  </div>` : ''}`;

  return c.html(layout(post.title, body));
});

app.get('/about', (c) => {
  const body = `
  <div class="about-banner">
    <h1>About Cups &amp; Tables</h1>
    <p>An honest, opinionated guide to the coffee shops and restaurants that make New York worth living in.</p>
  </div>
  <div class="about-body">
    <p>New York City has more places to eat and drink than any reasonable person could visit in a lifetime. Cups &amp; Tables exists to cut through the noise — to find the places that are genuinely worth your time, money, and precious subway tokens.</p>

    <p>Every review is written after multiple visits. We don't accept comped meals or sponsored content. We don't rely on the opinions of people who've visited once. We sit down, we order, we eat and drink, and we tell you what we found.</p>

    <h2>What We Cover</h2>
    <p>We focus on coffee shops and restaurants across the five boroughs, with particular attention to places that have built real relationships with their neighborhoods. That means the famous institutions alongside the neighborhood gems that don't make it into the travel guides.</p>

    <p>Our beat: anywhere you'd want to spend an hour. A working espresso bar in Greenpoint. A decades-old dumpling counter in Flushing. A new-wave wine bar in the West Village. A no-frills lunch counter in Washington Heights. New York is large; we try to cover it honestly.</p>

    <h2>How We Rate</h2>
    <p>Ratings are out of 5.0 and reflect food or coffee quality, service, value, ambiance, and whether a place has figured out what it wants to be. A 4.5 means we'd go back without hesitation. A 5.0 means we already have, several times.</p>

    <p>We update reviews when places change significantly — ownership transitions, menu overhauls, the departure of a beloved chef. The city changes constantly; we try to keep up.</p>
  </div>`;

  return c.html(layout('About', body, 'about'));
});

app.notFound((c) =>
  c.html(layout('Not Found', `
  <div class="notfound">
    <h1>404</h1>
    <p>That page doesn't exist.</p>
    <a href="/" class="btn btn-primary">Go Home</a>
  </div>`), 404)
);

export default { port: process.env.PORT || 3000, fetch: app.fetch };
