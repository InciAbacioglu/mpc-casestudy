# Limited Drop — Full-Stack Intern Challenge

A small system that lets users reserve and check out products from a **limited
release**, where only a fixed number of items exist and many users may try to
grab the same item at the same time. The core challenge is keeping inventory
**accurate under concurrency**: two people must never be able to reserve the
same last item.

**Live demo:** https://mpc-casestudy.vercel.app
**Repository:** https://github.com/InciAbacioglu/mpc-casestudy.

---

## Tech stack

| Layer    | Choice                        | Why                                                                                                                               |
| -------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | Node.js + TypeScript + NestJS | Required by the brief; NestJS gives a clean module/controller/service structure.                                                  |
| Frontend | React + TypeScript (Vite)     | Required by the brief; Vite for a fast dev setup.                                                                                 |
| Database | PostgreSQL (via TypeORM)      | This is a concurrency problem — I need ACID transactions and row-level locking to guarantee stock never goes negative. See below. |
| ORM      | TypeORM                       | First-class NestJS integration and a query builder for atomic conditional updates.                                                |

---

## Why PostgreSQL

The whole difficulty of this task is the race condition: multiple requests
competing for the same unit of stock. A relational database with real
transactions and row-level locking lets me solve this correctly and explain it
clearly. PostgreSQL is also easy to host for free (Neon), so the same database
works locally and in production.

I considered SQLite (weak under concurrent writes, not ideal for deployment)
and MongoDB (possible, but the transaction/locking story is less natural), and
chose Postgres because it makes the correctness guarantee the simplest to reason
about.

---

## Data model

Three tables:

- **products** — `id`, `name`, `price` (integer, in kuruş/cents), `totalStock`,
  `availableStock`. `availableStock` is the field everything guards.
- **reservations** — `id`, `productId`, `userId`, `status`
  (`ACTIVE` / `CHECKED_OUT` / `EXPIRED`), `expiresAt`, `createdAt`.
- **orders** — `id`, `reservationId`, `userId`, `amount`, `createdAt`. Created
  when a reservation is successfully checked out.

Design notes:

- Prices are stored as **integers (cents)** to avoid floating-point rounding.
- IDs are **UUIDs** so they aren't guessable/enumerable.
- `status` is an **enum** so a reservation can only be in a valid state.

---

## How reservations and inventory work

### 1. Reserving — safe against race conditions

When a user reserves a product, the stock is decremented with a **single atomic
conditional update** inside a transaction:

```sql
UPDATE products
SET availableStock = availableStock - 1
WHERE id = :id AND availableStock > 0;
```

The database locks the row for the duration of the statement, so of two
simultaneous requests for the last item, **only one** can decrement the count.
I then check the number of affected rows:

- `affected = 1` → stock was reserved; create an `ACTIVE` reservation with
  `expiresAt = now + 2 minutes`.
- `affected = 0` → either the product doesn't exist (404) or it's out of stock
  (409 Conflict).

This is why `availableStock` can never go negative, even under heavy contention.

I considered `SELECT ... FOR UPDATE` (lock the row, then read-modify-write). It
works too, but the single conditional `UPDATE` is simpler, does the check and
the write in one atomic step, and is easier to reason about.

### 2. Checkout — no double processing

Checkout only succeeds if the reservation is **still `ACTIVE` and not expired**,
enforced again with a conditional update:

```sql
UPDATE reservations
SET status = 'CHECKED_OUT'
WHERE id = :id AND status = 'ACTIVE' AND expiresAt > now();
```

If `affected = 0`, the reservation was already checked out or has expired, and
we return a 409 instead of creating a duplicate order. On success an `orders`
row is created. Stock stays decremented because the item is now sold.

### 3. Expiry — inventory comes back

Reservations don't last forever. Two mechanisms keep inventory honest:

- A **scheduled job** (`@Cron`, every 30 seconds) finds `ACTIVE` reservations
  whose `expiresAt` has passed, flips them to `EXPIRED`, and returns the unit to
  `availableStock`.
- The return of stock is itself guarded: the update only fires
  `WHERE status = 'ACTIVE'`, so stock is never returned twice even if checkout
  and expiry race.

---

## API

| Method | Path                         | Purpose                                           |
| ------ | ---------------------------- | ------------------------------------------------- |
| GET    | `/products`                  | List products with current availability.          |
| POST   | `/reservations`              | Reserve a product. Body: `{ productId, userId }`. |
| POST   | `/reservations/:id/checkout` | Complete checkout. Body: `{ userId }`.            |
| GET    | `/reservations?userId=...`   | A user's reservations.                            |

Incoming request bodies are validated with `class-validator` DTOs, and a global
`ValidationPipe` rejects unknown/malformed fields.

---

## UI

The frontend is a single-page React app with a streetwear "drop" aesthetic:
high contrast, a single signal-orange accent, sharp corners, and monospaced
numerics for prices, stock counters, and a live countdown timer on active
holds. Design choices are deliberate — monospace keeps the numbers readable and
aligned, and the single accent color directs attention to the primary action.
Data refreshes on an interval so stock and expiry are reflected without a manual
reload.

---

## Running locally

**Prerequisites:** Node.js 18+, a PostgreSQL connection string (e.g. a free
[Neon](https://neon.tech) database).

**Backend**

```bash
cd backend
npm install
# create backend/.env:
#   DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
#   PORT=3000
npm run start:dev
```

On first run the app auto-creates the tables (`synchronize: true`) and seeds
three sample products.

**Frontend**

```bash
cd frontend
npm install
npm run dev
# open http://localhost:5173
```

---

## Assumptions

- **No real authentication.** A "user" is just a name string. Real auth is out
  of scope for this challenge; the reservation/inventory logic doesn't depend on
  how identity is established.
- **No real payment.** Checkout records an order; it doesn't integrate a payment
  provider.
- **One unit per reservation.** A reservation holds a single item.
- **Reservation window is 2 minutes**, chosen so expiry is easy to demonstrate.

---

## Trade-offs

- **`synchronize: true`** auto-creates the schema, which is great for a
  challenge but unsafe in production — I'd switch to migrations there.
- **Atomic conditional `UPDATE` vs. `SELECT ... FOR UPDATE`:** chose the former
  for simplicity and because it's a single atomic step.
- **Cron + lazy checks for expiry:** the checkout query also verifies
  `expiresAt`, so correctness doesn't depend on the cron's timing.
- **Polling on the frontend** (simple, good enough here) instead of
  websockets/SSE for real-time stock updates.

---

## What I'd improve with more time

- Replace `synchronize` with proper **migrations**.
- Add **authentication** and tie reservations to real users.
- **Real-time updates** (WebSocket/SSE) instead of interval polling.
- Prevent a single user from **hoarding** multiple reservations of the same item.
- More **automated tests**, especially a concurrency test that fires many
  simultaneous reservations and asserts stock never goes negative.
- Observability: structured logging and metrics around reservation/checkout
  outcomes.
