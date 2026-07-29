import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));
mkdirSync(join(__dir, 'data'), { recursive: true });

const db = new DatabaseSync(process.env.DATABASE_URL || join(__dir, 'data', 'app.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    album_name TEXT NOT NULL,
    artist TEXT NOT NULL,
    genre TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10),
    review_text TEXT NOT NULL,
    reviewer_name TEXT NOT NULL,
    cover_color TEXT NOT NULL,
    likes INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS liked_reviews (
    review_id INTEGER NOT NULL,
    session_id TEXT NOT NULL,
    PRIMARY KEY (review_id, session_id)
  );

  CREATE TABLE IF NOT EXISTS song_ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
    song_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    bio TEXT DEFAULT '',
    avatar_color TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at DATETIME NOT NULL
  );
`);

try {
  db.exec('ALTER TABLE reviews ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL');
} catch {}

// Seed sample reviews if empty
const { c } = db.prepare('SELECT COUNT(*) as c FROM reviews').get();
if (c === 0) {
  const seed = db.prepare(`
    INSERT INTO reviews (album_name, artist, genre, rating, review_text, reviewer_name, cover_color, likes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  seed.run('To Pimp a Butterfly', 'Kendrick Lamar', 'Hip-Hop', 10,
    "A generation-defining masterpiece. Kendrick weaves jazz, funk, and spoken word into a brutal examination of Black identity in America. Every track hits harder than the last, and the closing poem is one of music's greatest moments.",
    'Marcus T.', '#7C3AED', 42);
  seed.run('Blonde', 'Frank Ocean', 'R&B', 10,
    "Four years of waiting paid off. Blonde is a deeply personal, stream-of-consciousness journey through love and loss. The lo-fi aesthetic feels intentional and perfect. 'Self Control' alone is worth the price of admission.",
    'Jordan K.', '#0891B2', 38);
  seed.run('Currents', 'Tame Impala', 'Psychedelic Pop', 9,
    "Kevin Parker reinvented his sound completely and it paid off enormously. The shift from guitar-driven psych-rock to synth-driven dream pop could have alienated fans, but 'Let It Happen' and 'The Less I Know The Better' are stone cold classics.",
    'Priya M.', '#059669', 29);
  seed.run('Punisher', 'Phoebe Bridgers', 'Indie Folk', 9,
    "Devastatingly beautiful. Bridgers has a gift for specificity — her lyrics cut right to the heart of grief and longing without ever feeling melodramatic. 'Savior Complex' and 'Moon Song' are songs I'll carry forever.",
    'Claire R.', '#DB2777', 24);
  seed.run('Igor', 'Tyler, the Creator', 'Neo-Soul', 9,
    "Tyler's most cohesive and emotionally raw work. Told as a heartbreak narrative with a cast of characters, Igor blends genres seamlessly and showcases real artistic maturity. 'EARFQUAKE' is an all-timer chorus.",
    'Dev A.', '#EA580C', 21);

}

// Seed song ratings independently so they're added even when reviews already exist
const { sc } = db.prepare('SELECT COUNT(*) as sc FROM song_ratings').get();
if (sc === 0) {
  // Look up review IDs by album name so this works regardless of insertion order
  const getId = db.prepare('SELECT id FROM reviews WHERE album_name = ?');
  const songSeed = db.prepare('INSERT INTO song_ratings (review_id, song_name, rating) VALUES (?, ?, ?)');

  const albums = [
    { name: 'To Pimp a Butterfly', tracks: [
      ["Wesley's Theory", 10], ['King Kunta', 10], ['Institutionalized', 8],
      ['These Walls', 8], ['u', 9], ['Alright', 10], ['For Sale?', 8],
      ['Momma', 8], ["Hood Politics", 8], ['How Much a Dollar Cost', 10],
      ['Complexion', 9], ['The Blacker the Berry', 10], ['You Ain\'t Gotta Lie', 7],
      ['i', 9], ['Mortal Man', 10],
    ]},
    { name: 'Blonde', tracks: [
      ['Nikes', 9], ['Ivy', 10], ['Pink + White', 10], ['Be Yourself', 7],
      ['Solo', 9], ['Skyline To', 8], ['Self Control', 10], ['Good Guy', 8],
      ['Nights', 10], ['Solo (Reprise)', 8], ['Pretty Sweet', 8],
      ['Facebook Story', 7], ['Close to You', 9], ['White Ferrari', 10],
      ['Seigfried', 9], ['Godspeed', 10], ['Futura Free', 9],
    ]},
    { name: 'Currents', tracks: [
      ['Let It Happen', 10], ['Nangs', 8], ['The Moment', 8],
      ["Yes I'm Changing", 9], ['Eventually', 9], ['Gossip', 7],
      ['The Less I Know The Better', 10], ['Past Life', 8],
      ['Disciples', 8], ["New Person, Same Old Mistakes", 9],
    ]},
    { name: 'Punisher', tracks: [
      ['DVD Menu', 7], ['Garden Song', 9], ['Savior Complex', 10],
      ['Halloween', 8], ['Chinese Satellite', 9], ['Moon Song', 10],
      ['Savior Complex (Live)', 8], ['Kyoto', 10], ['Punisher', 9],
      ['Graceland Too', 9], ['I Know the End', 10],
    ]},
    { name: 'Igor', tracks: [
      ['IGOR\'S THEME', 8], ['EARFQUAKE', 10], ['I THINK', 9],
      ['EXACTLY WHAT YOU RUN FROM', 8], ['RUNNING OUT OF TIME', 8],
      ['NEW MAGIC WAND', 9], ['A BOY IS A GUN*', 10],
      ['PUPPET', 9], ['WHAT\'S GOOD', 8], ['GONE, GONE / THANK YOU', 10],
      ['I DON\'T LOVE YOU ANYMORE', 9], ['ARE WE STILL FRIENDS?', 9],
    ]},
  ];

  for (const { name, tracks } of albums) {
    const row = getId.get(name);
    if (!row) continue;
    for (const [song, rating] of tracks) songSeed.run(row.id, song, rating);
  }
}

export default db;
