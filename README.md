# Switchon dealer orders (Next.js)

One web app with two sides:

- **Dealer side** (`/login`, `/order`, `/orders`): dealers log in with their mobile number and a PIN, enter quantities, see DP, scheme rates and savings live, and place the order. The order gets a number (SW-00001…) and is saved on the server; the dealer then taps **Send on WhatsApp** to send the full order text to your WhatsApp number. **My orders** shows their past orders with status, and **Order the same again** fills in an old order's quantities at today's prices.
- **Payments (dealer side, optional)**: a **Payment details (UPI / bank)** button opens your UPI scanner, UPI ID, a “Pay ₹… in a UPI app” button (for dealers ordering on the same phone, who cannot scan their own screen) and your bank account details with copy buttons. Dealers can attach a payment screenshot when placing an order or later from **My orders**. Neither is required to place an order.
- **Admin side** (`/admin`): orders list with status (New / Confirmed / Dispatched / Cancelled), order detail with WhatsApp replies to the dealer, CSV download that opens in Excel, the products, DP and scheme editor, the dealer list with PINs, and settings (WhatsApp number, business name).

Price changes are live: when you save products, dealers see the new prices on their next page load. There is no "publish prices" step any more. If prices change while a dealer has the page open, the server refuses the order, reloads their page with the new prices and asks them to check and place it again.

## Rules kept from the earlier versions

- Products, codes, descriptions (including stray spaces), DP and the order of the list come from the saved price list of 7 Dec 2026 (`lib/seed.json`); it is loaded only once, the first time the app starts with an empty database.
- Schemes are fixed rupees off per piece, not %. The highest slab reached applies to every piece. You type slab **rates** in the editor; they are stored as rupees off DP.
- Quantities: whole numbers only; blanks and 0 are ignored; decimals, negatives and text are refused on the phone and again on the server.
- **All prices are worked out on the server** when an order is placed. A dealer cannot change a price by editing the page.

## Run it on your computer

Needs Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local     # then edit ADMIN_PASSWORD and SESSION_SECRET
npm run dev                    # open http://localhost:3000/admin
```

Without `DATABASE_URL`, data is kept in `data/store.json`. That is fine on one computer but **not** on Vercel.

## First steps as owner

1. Log in at `/admin/login` with `ADMIN_PASSWORD`.
2. **Dealers** → **Set PIN** for each dealer → **Send on WhatsApp** sends them the login link, their mobile number and PIN. A dealer can log in with any of the numbers listed for them (comma-separated).
3. Check **Settings**: WhatsApp number for orders (918149999981), bank details shown to dealers, and the UPI scanner. Your Google Pay scanner (`public/upi-qr.jpg`) is the default; **Replace scanner** uploads a new one, **Hide scanner** shows bank details only.
4. Payment screenshots appear on each order's page in the admin, and the orders list marks orders that have one.

## Put it online (Vercel + Neon, both have free plans)

1. Put this folder in a GitHub repository (private).
2. Create a Postgres database at neon.tech (or Supabase / Vercel Postgres) and copy its connection string.
3. At vercel.com → Add New Project → import the repository.
4. Add environment variables: `ADMIN_PASSWORD`, `SESSION_SECRET` (`openssl rand -hex 32`), `DATABASE_URL` (the connection string).
5. Deploy. The tables (`app_config`, `app_orders`, `app_files`) are created on the first request. Uploaded pictures are stored in the database (phone screenshots are shrunk to about 200 KB before upload).
6. Send dealers the link `https://<your-app>.vercel.app/login`. On Android they can use Chrome's “Add to Home screen” to get an icon.

Any Node host works the same way (`npm run build && npm start`).

## Security notes

- Admin password and the session secret live only in server environment variables. Sessions are signed, HTTP-only cookies (admin 30 days, dealer 90 days).
- Dealer PINs are stored hashed (scrypt) and shown only once when set. Setting a new PIN logs that dealer out everywhere. Unticking **Active** stops a dealer at once.
- Wrong logins are slowed down (8 tries per 15 minutes per number). On serverless hosts this counter is per server instance, so it is a speed bump, not a lock.
- 4-digit PINs are easy to share between people. Use 6 digits if that matters to you (type your own PIN, or change the random length in `app/api/admin/dealers/[id]/pin/route.ts`).

## Where things are

| Path | What |
| --- | --- |
| `lib/pricing.ts` | Scheme rule, totals, WhatsApp text, product checks (used by both phone and server) |
| `lib/store.ts` | Storage: Postgres when `DATABASE_URL` is set, else `data/store.json` |
| `lib/auth.ts` | Login cookies, PIN hashing |
| `app/(dealer)/` | Dealer pages |
| `app/admin/` | Admin pages |
| `app/api/` | Server endpoints |
| `components/` | Order form, editors, payment details, screenshot upload |
| `app/api/files/[id]` | Uploaded pictures: dealers can see only their own screenshots |
