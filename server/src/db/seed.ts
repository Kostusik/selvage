import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import { lengthCents, shippingCents } from '../lib/shop.js';
import { pool, row, rows, run } from './pool.js';

const reset = process.argv.includes('--reset');

// slug, name, weave, fibre, content, gsm, width, price of a metre, uses, about, care, colours
// A colour: slug, name, family, warp, weft, metres on its rolls
type Colour = [string, string, string, string, string, number[]];
type Fabric = [string, string, string, string, string, number, number, number, string, string, string, Colour[]];
const FABRICS: Fabric[] = [
  ['harbour-linen', 'Harbour Linen', 'plain', 'linen', '100% European linen, washed', 185, 150, 24_00, 'clothes,curtains,table', 'Washed twice before it gets to you, so it is soft now and will not shrink later. It creases, and it should.', 'Wash at 40 degrees. Iron it damp or not at all.', [
    ['cobalt', 'Cobalt', 'blue', '#1f3bff', '#2b49ff', [38, 21.4, 6.2]],
    ['chalk', 'Chalk', 'white', '#f1f0ea', '#e6e4dc', [44, 12]],
    ['ink', 'Ink', 'dark', '#1b2036', '#2a3050', [18.5, 0.8]],
    ['sage', 'Sage', 'green', '#8fa08a', '#a3b19c', [26]],
  ]],
  ['mill-twill', 'Mill Twill', 'twill', 'cotton', '100% cotton', 240, 148, 19_00, 'clothes,bags', 'Diagonal lines, tight and strong. Trousers, aprons and work jackets start here.', 'Wash at 60 degrees. It softens every time.', [
    ['navy', 'Navy', 'blue', '#1a2a66', '#24387e', [52, 9.6]],
    ['brick', 'Brick', 'red', '#a63d2f', '#b84d3c', [31]],
    ['olive', 'Olive', 'green', '#5d6238', '#6d7244', [27, 0.7]],
  ]],
  ['monday-chambray', 'Monday Chambray', 'chambray', 'cotton', '100% cotton', 120, 145, 16_00, 'clothes', 'Blue threads one way, white the other. The shirt that goes with everything you own.', 'Wash at 40 degrees. Dries by the evening.', [
    ['sky', 'Sky', 'blue', '#6f94e6', '#eef3ff', [40, 14.2]],
    ['rose', 'Rose', 'red', '#e58a9c', '#fff1f3', [22]],
  ]],
  ['nordby-herringbone', 'Nordby Herringbone', 'herringbone', 'wool', '90% wool, 10% cashmere', 380, 150, 46_00, 'clothes,cushions', 'Small bones, warm hands. Heavy enough for a coat that needs no lining in October.', 'Dry clean, or air it by an open window.', [
    ['fjord', 'Fjord', 'blue', '#33467f', '#aab7dd', [16.5]],
    ['ash', 'Ash', 'dark', '#3b3d42', '#c9c8c4', [24, 0.9]],
  ]],
  ['picnic-gingham', 'Picnic Gingham', 'gingham', 'cotton', '100% cotton poplin', 110, 140, 14_00, 'clothes,table', 'One-centimetre checks, woven and not printed, so both sides are the right side.', 'Wash at 60 degrees, with the strawberries still on it.', [
    ['cobalt', 'Cobalt', 'blue', '#2f4bff', '#ffffff', [48, 19]],
    ['cherry', 'Cherry', 'red', '#d8213b', '#ffffff', [35, 0.6]],
    ['lemon', 'Lemon', 'yellow', '#f2c21a', '#ffffff', [12.4]],
  ]],
  ['deck-stripe', 'Deck Stripe', 'stripe', 'cotton', '100% cotton canvas', 340, 160, 28_00, 'cushions,bags,curtains', 'Canvas for deckchairs, awnings and bags that carry too much. Stripes of four centimetres.', 'Brush it. If it is really bad, 30 degrees and dry flat.', [
    ['marine', 'Marine', 'blue', '#233fd9', '#f4f3ee', [29, 11]],
    ['paprika', 'Paprika', 'red', '#e0492b', '#f6f1e6', [17]],
  ]],
  ['wide-cord', 'Wide Cord', 'cord', 'cotton', '98% cotton, 2% elastane', 320, 142, 26_00, 'clothes,cushions', 'Six ribs in every two and a half centimetres. You hear these trousers before you see them.', 'Wash at 30 degrees, inside out.', [
    ['petrol', 'Petrol', 'blue', '#1d4f6b', '#235d7d', [33]],
    ['tobacco', 'Tobacco', 'yellow', '#a8692a', '#b97a38', [20, 8.8]],
    ['moss', 'Moss', 'green', '#4d5b2c', '#5b6a35', [15.2, 0.8]],
  ]],
  ['kvist-tartan', 'Kvist Tartan', 'tartan', 'wool', '100% lambswool', 290, 150, 42_00, 'clothes,cushions', 'Our own tartan, named after nobody. Good for kilts, better for blankets.', 'Wash by hand, cold, and dry flat.', [
    ['north', 'North', 'blue', '#1c2f86', '#0f1a3d', [14, 7.5]],
    ['south', 'South', 'red', '#b01f2e', '#1d2b46', [19]],
  ]],
  ['drop-gauze', 'Drop Gauze', 'dots', 'cotton', '100% cotton, double layer', 130, 135, 17_00, 'clothes,curtains', 'Two thin layers held together by dots. It weighs nothing and babies like to chew it.', 'Wash at 60 degrees. Never iron, the wrinkles are the point.', [
    ['cloud', 'Cloud', 'white', '#f7f8fc', '#3654ff', [36]],
    ['cobalt', 'Cobalt', 'blue', '#2a45f0', '#ffffff', [23, 0.9]],
    ['apricot', 'Apricot', 'yellow', '#f3b27e', '#ffffff', [18]],
  ]],
  ['stage-velvet', 'Stage Velvet', 'velvet', 'cotton', '100% cotton pile', 330, 140, 38_00, 'curtains,cushions', 'Cotton velvet with a short pile. It eats light, which is why theatres hang it.', 'Vacuum it. For stains, call somebody who knows.', [
    ['cobalt', 'Cobalt', 'blue', '#1b2fd6', '#2338ea', [27.5, 13]],
    ['wine', 'Wine', 'red', '#6d1230', '#7d1a3b', [21]],
    ['pine', 'Pine', 'green', '#12463a', '#195546', [16]],
  ]],
  ['paper-silk', 'Paper Silk', 'satin', 'silk', '100% mulberry silk', 70, 114, 58_00, 'clothes', 'It rustles like paper and shines on one side only. Cut it once, cut it slowly.', 'Wash by hand with shampoo. Really.', [
    ['pearl', 'Pearl', 'white', '#efe9df', '#f8f4ec', [12.6]],
    ['midnight', 'Midnight', 'dark', '#141b45', '#1c2560', [9.4]],
    ['iris', 'Iris', 'blue', '#5a63f2', '#6d76ff', [10.8, 0.7]],
  ]],
  ['bath-waffle', 'Bath Waffle', 'waffle', 'cotton', '100% cotton', 260, 155, 21_00, 'table,clothes', 'Deep squares that hold water and dry fast. Towels, robes and the good dishcloth.', 'Wash at 60 degrees first: it shrinks by 6%, so buy a little more.', [
    ['white', 'White', 'white', '#fbfbfa', '#f1f1ef', [42]],
    ['pool', 'Pool', 'blue', '#8fb4ee', '#a3c3f4', [25, 6]],
  ]],
];

async function seed() {
  if (reset) {
    for (const t of ['cuts', 'orders', 'rolls', 'colours', 'fabrics', 'refresh_tokens', 'users']) await run(pool, `DELETE FROM ${t}`);
  } else if (await row(pool, 'SELECT id FROM fabrics LIMIT 1')) {
    console.log('Data already exists, nothing to seed. Use --reset to start over.');
    return;
  }
  const [adminHash, clientHash] = await Promise.all([bcrypt.hash('Tape-measure-150', 12), bcrypt.hash('Seven-pins-ready-7', 12)]);
  await run(pool, 'INSERT INTO users (name, email, phone, password_hash, role) VALUES ?', [
    [
      ['Cutting Table', 'admin@selvage.example', '+4531110000', adminHash, 'admin'],
      ['Demo Maker', 'client@selvage.example', '+380501112233', clientHash, 'client'],
    ],
  ]);
  let label = 401;
  for (const [slug, name, weave, fibre, content, gsm, width, cents, uses, about, care, colours] of FABRICS) {
    const { insertId } = await run(pool, 'INSERT INTO fabrics (slug, name, weave, fibre, content, gsm, width_cm, metre_cents, uses, about, care) VALUES (?)', [[slug, name, weave, fibre, content, gsm, width, cents, uses, about, care]]);
    for (const [cs, cn, family, warp, weft, metres] of colours) {
      const { insertId: colourId } = await run(pool, 'INSERT INTO colours (fabric_id, slug, name, family, warp, weft) VALUES (?)', [[insertId, cs, cn, family, warp, weft]]);
      await run(pool, 'INSERT INTO rolls (colour_id, label, full_cm, left_cm) VALUES ?', [metres.map((m) => [colourId, `${slug.slice(0, 2).toUpperCase()}-${label++}`, 5500, Math.round(m * 100)])]);
    }
  }

  const colours = await rows<{ id: number; key: string; metreCents: number }>(pool, "SELECT c.id, CONCAT(f.slug, '/', c.slug) AS `key`, f.metre_cents AS metreCents FROM colours c JOIN fabrics f ON f.id = c.fabric_id");
  const client = (await row<{ id: number }>(pool, "SELECT id FROM users WHERE role = 'client' LIMIT 1"))!.id;
  // name, address, hours ago, status, pieces: colour, centimetres (0 is a sample), and how many of them are cut
  type O = [string, string, number, 'new' | 'cut' | 'sent', [string, number][], number];
  const orders: O[] = [
    ['Demo Maker', 'Khreshchatyk 22, Kyiv 01001', 24 * 40, 'sent', [['picnic-gingham/cobalt', 220], ['harbour-linen/chalk', 150]], 2],
    ['Lotte Winther', 'Nørrebrogade 4, 2200 Copenhagen', 74, 'sent', [['stage-velvet/wine', 640]], 1],
    ['Ines Carvalho', 'Rua da Rosa 88, 1200 Lisbon', 51, 'cut', [['deck-stripe/marine', 380], ['deck-stripe/paprika', 120]], 2],
    ['Theatre on the Quay', 'Quayside 1, 5003 Bergen', 30, 'new', [['stage-velvet/cobalt', 1200], ['harbour-linen/ink', 400]], 1],
    ['Marek Dvorak', 'Husova 12, 110 00 Prague', 22, 'new', [['mill-twill/navy', 250], ['wide-cord/tobacco', 180], ['monday-chambray/sky', 0]], 0],
    ['Demo Maker', 'Khreshchatyk 22, Kyiv 01001', 5, 'new', [['harbour-linen/cobalt', 300], ['drop-gauze/cloud', 160], ['paper-silk/iris', 0]], 0],
    ['Aiko Mori', 'Lange Straat 9, 2312 Leiden', 3, 'new', [['harbour-linen/cobalt', 460]], 0],
    ['Sam Oduya', 'Mill Lane 31, Leeds LS2 7', 1, 'new', [['kvist-tartan/north', 170], ['nordby-herringbone/fjord', 0], ['nordby-herringbone/ash', 0]], 0],
  ];
  for (const [name, address, hours, status, pieces, done] of orders) {
    const at = new Date(Date.now() - hours * 3_600_000);
    const lines = pieces.map(([key, cm]) => {
      const c = colours.find((x) => x.key === key)!;
      return { id: c.id, cm, cents: cm ? lengthCents(c.metreCents, cm) : 0 };
    });
    const goods = lines.reduce((s, l) => s + l.cents, 0);
    const own = name === 'Demo Maker';
    const { insertId } = await run(pool, 'INSERT INTO orders (public_id, user_id, name, email, phone, address, status, goods_cents, shipping_cents, created_at, sent_at) VALUES (?)', [[randomUUID(), own ? client : null, name, own ? 'client@selvage.example' : `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`, '+4531112233', address, status, goods, shippingCents(goods), at, status === 'sent' ? new Date(at.getTime() + 20 * 3_600_000) : null]]);
    for (const [i, l] of lines.entries()) {
      const roll = l.cm ? (await row<{ id: number }>(pool, 'SELECT id FROM rolls WHERE colour_id = ? ORDER BY left_cm DESC LIMIT 1', [l.id]))!.id : null;
      await run(pool, 'INSERT INTO cuts (order_id, colour_id, roll_id, cm, kind, cents, cut_at) VALUES (?)', [[insertId, l.id, roll, l.cm || 10, l.cm ? 'length' : 'sample', l.cents, i < done ? new Date(at.getTime() + 3_600_000) : null]]);
      if (roll) await run(pool, 'UPDATE rolls SET left_cm = left_cm - ? WHERE id = ?', [l.cm, roll]);
    }
  }
  console.log(`Seeded ${FABRICS.length} fabrics, ${colours.length} colours, ${label - 401} rolls, ${orders.length} orders and 2 demo accounts.`);
}

seed().then(
  () => pool.end(),
  (err) => {
    console.error('Seeding failed:', err);
    process.exit(1);
  },
);
