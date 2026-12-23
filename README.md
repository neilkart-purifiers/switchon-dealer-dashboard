# Switchon dealer orders (Next.js)

One web app with two sides:

- **Dealer side** (`/order`, no login): dealers open the link, pick their name from the **Select your name** list, enter quantities, see DP, scheme rates and savings live, and place the order. The order gets a number (SW-00001…) and is saved on the server; the dealer then taps **Send on WhatsApp** to send the full order text (with a link to the payment screenshot, if attached) to your WhatsApp number.
- **Payments (dealer side, optional)**: a **Payment details (UPI / bank)** button opens your UPI scanner, UPI ID, a **Pay via UPI app** button (opens the dealer's UPI app with your UPI ID; the amount is not pre-filled because apps often block pre-filled links to business accounts) and your bank account details with copy buttons. A dealer who is not on the list picks **My name is not on the list** and types name, mobile and city; they are added in Admin → Dealers as **New** and stay hidden from the list until you tick Active. Dealers can attach a payment screenshot when placing an order or right after placing it (up to 500 KB each; the phone compresses them). Neither is required to place an order.
- **Admin side** (`/admin`): orders list with status (New / Confirmed / Dispatched / Cancelled), order detail with WhatsApp replies to the dealer, CSV download that opens in Excel, the products, DP and scheme editor, the dealer list (this is the name list on the order page), and settings (WhatsApp number, business name).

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
2. **Dealers**: add or edit the names that appear in the order page list. Untick **Active** to hide a dealer.
3. Check **Settings**: WhatsApp number for orders (918149999981), bank details shown to dealers, and the UPI scanner. Your Google Pay scanner (`public/upi-qr.jpg`) is the default; **Replace scanner** uploads a new one, **Hide scanner** shows bank details only.
4. Payment screenshots appear on each order's page in the admin, and the orders list marks orders that have one.

## Put it online (Vercel + Neon, both have free plans)

1. Put this folder in a GitHub repository (private).
2. Create a Postgres database at neon.tech (or Supabase / Vercel Postgres) and copy its connection string.
3. At vercel.com → Add New Project → import the repository.
4. Add environment variables: `ADMIN_PASSWORD`, `SESSION_SECRET` (`openssl rand -hex 32`), `DATABASE_URL` (the connection string).
5. Deploy. The tables (`app_config`, `app_orders`, `app_files`) are created on the first request. Uploaded pictures are stored in the database (phone screenshots are shrunk to about 200 KB before upload).
6. Send dealers the link `https://<your-app>.vercel.app/order`. On Android they can use Chrome's “Add to Home screen” to get an icon.

Any Node host works the same way (`npm run build && npm start`).

## Security notes

- Admin password and the session secret live only in server environment variables. The admin session is a signed, HTTP-only cookie (30 days). Dealers have no login: anyone with the order link can place an order as any listed dealer, so Switchon confirms each order before dispatch. Placing orders is limited to 10 per phone per 10 minutes.
- Wrong admin logins are slowed down (8 tries per 15 minutes). On serverless hosts this counter is per server instance, so it is a speed bump, not a lock.

## Where things are

| Path | What |
| --- | --- |
| `lib/pricing.ts` | Scheme rule, totals, WhatsApp text, product checks (used by both phone and server) |
| `lib/store.ts` | Storage: Postgres when `DATABASE_URL` is set, else `data/store.json` |
| `lib/auth.ts` | Admin login cookie, password hashing |
| `app/(dealer)/` | Dealer pages |
| `app/admin/` | Admin pages |
| `app/api/` | Server endpoints |
| `components/` | Order form, editors, payment details, screenshot upload |
| `app/api/files/[id]` | Uploaded pictures: the UPI scanner is public; payment screenshots open only for the admin |
