# Selvage

Fabric by the metre, from an invented shop in Copenhagen. Scroll and one cloth falls to show the next: linen, gingham, velvet, tartan. Every fold is simulated live and every weave is drawn by code.

![Cobalt linen hanging across the whole page](docs/screenshots/home.jpg)

| A cloth falls | Cut to length | The cutting table |
| --- | --- | --- |
| ![Linen falling off its rail in front of gingham](docs/screenshots/fall.jpg) | ![Striped canvas beside a tape measure](docs/screenshots/fabric.jpg) | ![Orders waiting to be cut](docs/screenshots/table.jpg) |

## Demo access

| Role | Email | Password |
| --- | --- | --- |
| Client | `client@selvage.example` | `Seven-pins-ready-7` |
| Admin | `admin@selvage.example` | `Tape-measure-150` |

Both accounts are also on the login page. No payment is taken and nothing is sent.

## What it does

**Visitors** filter twelve fabrics by fibre, use and colour. On the fabric page the cloth hangs beside a tape measure and grows with the slider. "How much do I need?" lays curtains, shirts or tote bags on the cloth and says how many metres to buy. Five samples are free, and ends of rolls cost 30% less.

**Clients** find their orders in their account and can cancel until the first cut.

**The admin** sees what has to be cut, by order or by roll, marks pieces as cut and sends parcels. The shelf shows what is free on every roll. A new roll, a flaw or a new price takes one small form.

## Stack

- **Client:** Angular 21 (standalone components, signals), Tailwind CSS 4, three.js
- **Server:** Node.js, Express 5, TypeScript, Zod
- **Database:** MySQL 8.4 with SQL migrations and a seed

## Details worth a look

**The cloth is a simulation.** [`sim.ts`](client/src/app/cloth/sim.ts) moves a net of points held together by threads. It hangs from a rail, falls when it is let go and moves with the pointer.

**The weaves are code.** [`weave.ts`](client/src/app/cloth/weave.ts) draws twill, herringbone, waffle, cord and tartan in a shader, thread by thread. There is no photo on the site. The pictures in `public/cloth` are renders of the same cloth.

**One piece comes from one roll.** Two rolls of three metres are not six metres. [`shop.ts`](server/src/lib/shop.ts) takes the shortest roll that is long enough, and rolls are locked while an order picks from them, so nobody buys the same metre twice.

**The cutting plan is tested.** [`plan.ts`](client/src/app/core/plan.ts) keeps every part in the direction of the thread, adds seams, hems and 3% to spare, and says so when a part is wider than the fabric.

With reduced motion turned on, the first cloth hangs still and nothing falls.

## Database

```mermaid
erDiagram
  users |o--o{ orders : places
  fabrics ||--|{ colours : "is woven in"
  colours ||--o{ rolls : "lies on"
  orders ||--|{ cuts : "is cut into"
  colours ||--o{ cuts : "is cut as"
  rolls |o--o{ cuts : "gives"
  users ||--o{ refresh_tokens : has
```

Money is kept in cents and lengths in centimetres. A sample has no roll.

## Run it locally

You need Node.js 22 or newer and MySQL 8.4.

```bash
npm install
npm run install:all
cp server/.env.example server/.env

docker compose up -d     # MySQL on port 3326 (or: npm run db, with MYSQL_HOME set to an unpacked MySQL)
npm run db:migrate
npm run db:seed          # npm run db:reset starts over with fresh data
npm run dev              # http://localhost:5400
```

Emails are printed in the API console. Set `MAIL_MODE=ethereal` or `smtp` in `server/.env` to send them.

## Tests

```bash
npm test                 # rolls, prices, the cloth, cutting plans, basket, guards, forms
npm run test:integration # the last metre, quotes, cancelling, the cutting table, access (needs MySQL)
```

## Deploy

1. **MySQL on Aiven.** Create a free MySQL service and note the host, port, user, password and CA certificate.
2. **API on Render.** New Blueprint from this repository; it reads [`render.yaml`](render.yaml). Fill in the `DB_*` values and `CLIENT_URL` (your Vercel address). Add `DB_SSL_CA` with the Aiven certificate, line breaks written as `\n`. Migrations and seed run on start.
3. **Client on Vercel.** Import the repository with `client` as the root directory. Put your Render address into [`client/vercel.json`](client/vercel.json) first, so `/api` is served from the same origin and cookies stay first-party.

Set `SITE_URL` in Vercel if you use your own domain. The build writes the sitemap and the preview addresses with it.
