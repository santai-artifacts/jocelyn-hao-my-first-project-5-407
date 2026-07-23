import Database from 'bun:sqlite';
import { mkdirSync } from 'fs';

try { mkdirSync('./data', { recursive: true }); } catch {}

export const db = new Database(process.env.DATABASE_URL || './data/blog.db');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS posts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      title       TEXT NOT NULL,
      slug        TEXT UNIQUE NOT NULL,
      excerpt     TEXT,
      body        TEXT,
      category    TEXT NOT NULL,
      neighborhood TEXT,
      rating      REAL,
      image_url   TEXT,
      published_at TEXT DEFAULT (date('now'))
    )
  `);

  const { n } = db.query('SELECT COUNT(*) as n FROM posts').get() as { n: number };
  if (n === 0) seedPosts();
}

function seedPosts() {
  const ins = db.prepare(`
    INSERT INTO posts (title, slug, excerpt, body, category, neighborhood, rating, image_url, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const posts = [
    {
      title: "Russ & Daughters Cafe: A Century of Appetizing",
      slug: "russ-daughters-cafe-les",
      excerpt: "A century of appetizing culture, preserved and celebrated in a stunning cafe on Orchard Street that makes you feel lucky to live in New York.",
      body: `<p>There are restaurants that serve food, and then there are institutions that serve memory. Russ &amp; Daughters Cafe, tucked into the Lower East Side's Orchard Street, belongs firmly in the second category. Opened in 2014 as a sit-down companion to the legendary appetizing shop that's been on Houston Street since 1914, the cafe carries the weight of a hundred years of immigrant New York in every plate.</p>

<p>The space is beautiful in a particular, considered way — black and white tile floors, marble countertops, dark wood millwork. It looks the way a New York lunch counter might have looked in 1950 if someone had poured a great deal of money and taste into it.</p>

<h3>What to Order</h3>
<p>The Super Heebster bagel is obligatory for first-timers: whitefish salad, wasabi flying fish roe, pickled cucumber, and horseradish dill cream cheese on a perfectly chewy everything bagel. It sounds chaotic and tastes transcendent.</p>

<p>The house-cured salmon platters are for the purists — sliced thin, jewel-bright, draped over a platter with all the traditional accompaniments. Order the classic Norwegian and the Scottish side by side to understand how terroir applies to fish.</p>

<p>For drinks, the egg creams are mandatory. Made the proper way — chocolate syrup, milk, seltzer, never soda — they're a genuine taste of old New York that somehow remains wholly relevant.</p>

<h3>The Verdict</h3>
<p>Russ &amp; Daughters Cafe is worth every bit of the wait you'll endure on weekend mornings. Go on a weekday if you can, arrive early, and eat slowly. This is the kind of place that makes you feel lucky to live in New York.</p>`,
      category: "restaurant",
      neighborhood: "Lower East Side",
      rating: 5.0,
      image_url: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=80",
      published_at: "2026-01-22"
    },
    {
      title: "Blue Bottle Coffee: A Minimalist Haven in Williamsburg",
      slug: "blue-bottle-williamsburg",
      excerpt: "The West Coast specialty coffee giant brings its precise, deliberate approach to Brooklyn, and it shows in every single cup.",
      body: `<p>Walking into Blue Bottle's Williamsburg outpost feels like stepping into a carefully curated pause from the chaos of Bedford Avenue. The space is intentionally spare — bleached wood, bare concrete, minimal signage — because here, the coffee is meant to be the focus.</p>

<p>I arrived on a Tuesday morning, the kind of gray New York day that demands something warm and considered. The baristas move with a quiet efficiency, weighing beans to the tenth of a gram, timing extractions with the seriousness of watchmakers. It could come across as pretentious, but somehow it doesn't. They're genuinely enthusiastic about the craft.</p>

<h3>What I Ordered</h3>
<p>The single-origin pour-over changed my understanding of what coffee can taste like — bright, almost fruity, with a clean finish that lingered. The New Orleans Iced Coffee, their signature cold brew blended with chicory and milk, is an absolute essential during warmer months.</p>

<p>The pastries rotate with the seasons, sourced from local bakeries. During my visit, a cardamom morning bun from <em>High Street on Hudson</em> made a compelling argument for abandoning my diet entirely.</p>

<h3>The Verdict</h3>
<p>Blue Bottle Williamsburg is exactly what it promises: meticulous, unhurried, excellent. Come with time to spare and without the expectation of a laptop-friendly coworking space — this is for drinking coffee, not logging into Slack.</p>

<p><strong>Best seat:</strong> The counter facing the brew bar. Watch the choreography of the morning rush and learn something about patience.</p>`,
      category: "coffee",
      neighborhood: "Williamsburg",
      rating: 4.5,
      image_url: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&q=80",
      published_at: "2026-01-15"
    },
    {
      title: "Devoción: Where Brooklyn Meets Colombian Coffee Farms",
      slug: "devocion-williamsburg",
      excerpt: "The most beautiful coffee shop in New York City also happens to serve beans that were growing on a Colombian hillside ten days ago.",
      body: `<p>Devoción is absurdly beautiful, and they know it. The Williamsburg flagship is housed in a converted garage space with a living green wall climbing to a skylight two stories above — lush, tropical, alive. It photographs extraordinarily well, which is partly why there's always someone trying to get the perfect shot. But the beauty is earned; the plants aren't decorative artifice, they're a statement about how seriously Devoción takes freshness.</p>

<p>The Colombian-owned roaster operates its own farms and exports beans on a 10-day cycle — meaning the coffee in your cup was pulled from a tree in Colombia roughly two weeks ago. For context, most specialty roasters work with 90-day-old beans. This is a genuine competitive advantage and you can taste it.</p>

<h3>The Coffee</h3>
<p>Order the seasonal single-origin espresso as a cappuccino and witness what fresh beans can do — flavors snap with a clarity that seems almost impossible from something so small and dark. The pour-overs showcase individual farms and processing methods; the menu descriptions read like tasting notes from a fine wine list.</p>

<p>The drip coffee, served in a large ceramic mug, is the move if you're settling in for a while. Consistent, clean, endlessly drinkable.</p>

<h3>When to Go</h3>
<p>Arrive early on weekends unless you enjoy standing. The ground floor fills quickly with the laptop crowd; arrive before 9am and claim one of the long communal tables near the garden wall. The second-floor mezzanine offers quieter nooks for actual conversation.</p>`,
      category: "coffee",
      neighborhood: "Williamsburg",
      rating: 4.8,
      image_url: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1200&q=80",
      published_at: "2026-02-03"
    },
    {
      title: "Momofuku Noodle Bar: Still Essential After Two Decades",
      slug: "momofuku-noodle-bar-east-village",
      excerpt: "David Chang's original New York restaurant remains one of the city's most consistently satisfying bowls of ramen — unpretentious, focused, and completely alive.",
      body: `<p>It would be easy, given how vast the Momofuku empire has grown, to dismiss the original Noodle Bar as a tourist trap or a nostalgic relic. Easy, but wrong. The East Village flagship on First Avenue remains genuinely excellent — a tight, focused menu executed with real precision in an energetic, slightly cramped space that perfectly captures downtown New York dining at its best.</p>

<p>The restaurant has the bones of what it always was: a long counter facing the open kitchen, bare wooden tables, an intentionally casual atmosphere that belies the technical seriousness happening in the back. The servers are efficient and knowledgeable without being precious about it.</p>

<h3>The Bowls</h3>
<p>The Momofuku Ramen — pork belly, pork shoulder, poached egg, bamboo shoots, pickled shiitake — is the one. Richly porky without being overwhelming, the broth alone justifies the trip. The roasted chicken ramen, often overlooked, is a subtler achievement: clear, clean, deeply savory.</p>

<p>The pork buns remain a New York rite of passage even if you've had them a hundred times. Steam-pillowy bread, crisp pork belly, hoisin, scallion, cucumber. Simple, perfect.</p>

<h3>The Verdict</h3>
<p>Show up at 5:30pm when they open, or expect a wait. Come hungry and with friends — the sharing plates make more sense with multiple people. Order more than you think you need. You'll be glad you did.</p>`,
      category: "restaurant",
      neighborhood: "East Village",
      rating: 4.6,
      image_url: "https://images.unsplash.com/photo-1569050467447-ce54b3bbc37d?w=1200&q=80",
      published_at: "2026-02-14"
    },
    {
      title: "Café Sabarsky: Vienna Comes to the Upper East Side",
      slug: "cafe-sabarsky-upper-east-side",
      excerpt: "Inside the Neue Galerie, a Viennese coffeehouse of uncommon elegance serves strudel that will ruin all other strudels for you.",
      body: `<p>There is a particular kind of afternoon that Café Sabarsky was designed for: gray sky, a good book or a quiet companion, somewhere to sit for two hours without anyone making you feel guilty about it. The Viennese coffeehouse culture from which it draws has always understood that a café is not just a place to drink coffee — it's a place to be, to think, to exist without agenda.</p>

<p>Located on the ground floor of the Neue Galerie on Fifth Avenue, Sabarsky is decorated with Wiener Werkstätte furnishings — bentwood chairs, marble-topped tables, dark wood paneling — that feel authentically period without being musty. The afternoon light through the tall windows turns everything amber and golden.</p>

<h3>What to Order</h3>
<p>The Einspänner — a double espresso topped with unsweetened whipped cream, served in a glass — is the proper order, the drink that defines the Viennese café tradition. Sip it without mixing the cream in; let the cold cream melt slowly into the hot espresso as you drink.</p>

<p>The Apfelstrudel is made from a recipe repatriated directly from Vienna and it is, without question or qualification, the best strudel in New York City. Flaky, buttery, subtly sweet, served warm with vanilla sauce. I have ordered it every single time I've visited, and I will continue to do so.</p>

<p>The savory menu — open-faced sandwiches, goulash, herring plates — is wonderful too, if you're visiting for lunch rather than afternoon coffee.</p>`,
      category: "coffee",
      neighborhood: "Upper East Side",
      rating: 4.7,
      image_url: "https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=1200&q=80",
      published_at: "2026-02-28"
    },
    {
      title: "Xi'an Famous Foods: The Noodles That Built a Legend",
      slug: "xian-famous-foods-midtown",
      excerpt: "Hand-ripped biang biang noodles tossed in chili oil have converted more New Yorkers to the cuisine of Shaanxi province than any cookbook ever could.",
      body: `<p>Jason Wang's expansion of his father's Flushing stall into a small New York empire has become one of the great food stories of the last decade — authentic regional Chinese cooking, stubbornly uncompromised, winning over a city that loves to think it's already seen everything. The Midtown location on 45th Street is among the most convenient, and on any given lunch hour it functions as an informal embassy of Shaanxi province.</p>

<p>The menu is tight and focused: a selection of hand-made noodles and lamb dishes built around the flavors of Xi'an — cumin, chili, vinegar, garlic, the assertive funk of aged lamb. Nothing here is subtle, and nothing here is trying to be.</p>

<h3>The Noodles</h3>
<p>The Spicy and Tingly Cumin Lamb Noodles are the entry point and the summit simultaneously. Biang biang noodles — wide, hand-ripped, with an almost leathery chew — tossed with fork-tender cumin lamb, green onion, and a chili oil that starts warm and builds to something genuinely exciting. The N1 Liang Pi cold skin noodles in chili vinegar sauce is the summer order: chewy, tart, cooling and simultaneously fiery.</p>

<p>The lamb burgers (rou jia mo) are worth adding to any order — shredded spiced lamb stuffed into a dense, sesame-dotted flatbread that delivers the same fundamental satisfaction as any great sandwich, by a completely different route.</p>`,
      category: "restaurant",
      neighborhood: "Midtown",
      rating: 4.4,
      image_url: "https://images.unsplash.com/photo-1552611052-33e04de081de?w=1200&q=80",
      published_at: "2026-03-07"
    },
    {
      title: "Balthazar: The SoHo Brasserie That Never Gets Old",
      slug: "balthazar-soho",
      excerpt: "Keith McNally's timeless French brasserie has been defining SoHo dining since 1997, and the croque monsieur still hits exactly the same.",
      body: `<p>Balthazar is one of those rare restaurants that has achieved something almost impossible in New York: it has become a classic without becoming a cliché. Open since 1997, Keith McNally's French brasserie on Spring Street remains a genuinely great place to eat, drink, and feel like you are somewhere that matters. The room still hums with energy on a Thursday night; the bread basket still arrives warm; the raw bar still glistens.</p>

<p>The space is beautiful in the way of old European brasseries — mirrored walls, red leather banquettes, vintage globe lighting, the reassuring din of a hundred simultaneous conversations. It was designed to feel like it had always been there, and it has now earned that authenticity through decades of consistent excellence.</p>

<h3>What to Eat</h3>
<p>The steak frites is the move for dinner — a proper, correctly-cooked entrecôte with thin, salty frites and a béarnaise that is exactly as good as it should be. The moules marinières are briny and abundant, worth the mess.</p>

<p>Brunch is a different, more complicated proposition: the room is crowded and loud, service can be stretched, and the wait without a reservation is a commitment. But the croque monsieur is magnificent, and the brioche French toast is the kind of dish that makes an entire Sunday worthwhile. Come for dinner to enjoy the room at its best.</p>

<p>The wine list is Francophile and fairly priced by New York standards. The bar at 6pm on a weeknight is one of the better places to be in Manhattan.</p>`,
      category: "restaurant",
      neighborhood: "SoHo",
      rating: 4.5,
      image_url: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&q=80",
      published_at: "2026-03-20"
    },
    {
      title: "Partners Coffee: Community, Craft, and the Perfect Flat White",
      slug: "partners-coffee-williamsburg",
      excerpt: "From farmers market stall to Brooklyn institution, Partners Coffee has scaled without losing the neighborhood warmth that made it worth caring about.",
      body: `<p>Partners Coffee began as a farmers market stand in 2012 and has since grown into something that feels genuinely essential to the Brooklyn coffee ecosystem — a roaster-retailer that has managed to scale without sacrificing the quality or warmth that defined its origins. The Williamsburg flagship on Wythe Avenue is the place to understand what the brand is about.</p>

<p>The space is warm and inviting in a way that many specialty coffee shops are not — actual comfortable seating, a neighborhood clientele that knows the staff by name, natural light from large windows that face onto the street. It feels lived-in rather than designed, which is the highest compliment I can give a coffee shop.</p>

<h3>The Coffee</h3>
<p>The flat white is the benchmark here. Poured with precision and served in a ceramic cup that feels right in the hand, it's a model of espresso-to-milk ratio: the espresso pushes through, the milk enriches rather than overwhelms. The rotating single-origin pour-overs show genuine range, from washed Ethiopian offerings that bloom with jasmine and bergamot to natural Brazilians that bring chocolate and walnut.</p>

<p>The pastry program — sourced from local partners — is among the best in Brooklyn. The morning buns and kouign-amann disappear fast on weekends; arrive before 9am if you want one.</p>

<h3>When to Go</h3>
<p>Weekday mornings belong to the regulars. Weekend afternoons attract the brunch crowd, and while it gets busy, the staff handles volume without the frenetic energy that mars lesser coffee shops. Partners Coffee understands that a good café should make people feel unhurried.</p>`,
      category: "coffee",
      neighborhood: "Williamsburg",
      rating: 4.6,
      image_url: "https://images.unsplash.com/photo-1453614512568-c4024d13c247?w=1200&q=80",
      published_at: "2026-04-02"
    }
  ];

  for (const p of posts) {
    ins.run(p.title, p.slug, p.excerpt, p.body, p.category, p.neighborhood, p.rating, p.image_url, p.published_at);
  }
}

export type Post = {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  category: string;
  neighborhood: string;
  rating: number;
  image_url: string;
  published_at: string;
};

export const getAllPosts = (): Post[] =>
  db.query('SELECT * FROM posts ORDER BY published_at DESC').all() as Post[];

export const getPostBySlug = (slug: string): Post | null =>
  db.query('SELECT * FROM posts WHERE slug = ?').get(slug) as Post | null;

export const getPostsByCategory = (cat: string): Post[] =>
  db.query('SELECT * FROM posts WHERE category = ? ORDER BY published_at DESC').all(cat) as Post[];
