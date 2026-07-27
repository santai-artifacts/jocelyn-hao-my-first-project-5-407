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
`);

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

  // Seed song ratings for each review
  const songSeed = db.prepare('INSERT INTO song_ratings (review_id, song_name, rating) VALUES (?, ?, ?)');
  // To Pimp a Butterfly
  for (const [s, r] of [['Wesley\'s Theory', 10], ['King Kunta', 10], ['Alright', 10], ['These Walls', 8], ['u', 9], ['Momma', 8], ['The Blacker the Berry', 10]]) songSeed.run(1, s, r);
  // Blonde
  for (const [s, r] of [['Nikes', 9], ['Ivy', 10], ['Pink + White', 10], ['Self Control', 10], ['White Ferrari', 9], ['Godspeed', 9]]) songSeed.run(2, s, r);
  // Currents
  for (const [s, r] of [['Let It Happen', 10], ['The Moment', 8], ['Yes I\'m Changing', 9], ['Eventually', 9], ['The Less I Know The Better', 10], ['New Person, Same Old Mistakes', 9]]) songSeed.run(3, s, r);
  // Punisher
  for (const [s, r] of [['Garden Song', 9], ['Savior Complex', 10], ['Moon Song', 10], ['Graceland Too', 9], ['Halloween', 8], ['Funeral', 9]]) songSeed.run(4, s, r);
  // Igor
  for (const [s, r] of [['EARFQUAKE', 10], ['I THINK', 9], ['RUNNING OUT OF TIME', 8], ['NEW MAGIC WAND', 9], ['A BOY IS A GUN*', 10], ['GONE, GONE / THANK YOU', 10]]) songSeed.run(5, s, r);
}

export default db;
