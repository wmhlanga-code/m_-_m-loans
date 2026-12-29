# M&M Loans

A private web app for running a small money-lending book: borrowers, loans with flat interest, partial payments, renegotiated due dates and a live dashboard. Amounts are in South African Rand and "today" is always today in Africa/Johannesburg.

Built with Next.js (App Router) + TypeScript + Tailwind CSS, on Supabase Postgres, hosted on Vercel.

> **No login.** As requested, the app has no login screen: **anyone who has the web address can see and change everything.** Keep the address private, and read [Keeping it private](#keeping-it-private) before you share any link.

---

## How the money works

| Rule | How it's handled |
| --- | --- |
| Money storage | Integer **cents** everywhere (`bigint` in Postgres). Never floats. |
| Interest | Flat, one-time % of the principal, rounded half-up to the cent. It never compounds or grows when late. |
| Rate | Stored on each loan (basis points: 4000 = 40%). The default in Settings only pre-fills **new** loans. |
| Total due | principal + interest. R1 000 at 40% = **R1 400.00** |
| Balance | total due − payments. Payments above the balance are rejected in the form, on the server **and** by a database trigger. |
| Status | Calculated, never stored. **Paid**: balance 0. **Overdue**: balance > 0 and due date before today (Johannesburg). **Unpaid**: balance > 0 and due today or later. "Partially paid" shows on unpaid or overdue loans with at least one payment. |
| Due date changes | Every change is written to `due_date_changes` by a database trigger (with your reason), and that history can't be edited. |
| Display | One formatter (`formatRand` in `src/lib/money.ts`) for every amount: `R1 400.00`. |
| CSV | Amounts as plain rands (`1400.00`), with `(ZAR)` in the column headers. |

---

## 1. Set up Supabase

1. Go to <https://supabase.com>, sign in and click **New project**. Pick a region close to South Africa (e.g. *West EU (Ireland)* or *Africa (Cape Town)* if it's offered), set a strong database password and create the project.
2. When it's ready, open **SQL Editor → New query**.
3. Open [`supabase/migrations/20261229000000_init.sql`](supabase/migrations/20261229000000_init.sql) from this repo, copy **the whole file**, paste it into the editor and click **Run**. You should see "Success. No rows returned".
4. Check it worked: **Table Editor** should list `borrowers`, `loans`, `payments`, `due_date_changes` and `settings`, each marked **RLS enabled**.
5. Get your keys from **Project Settings → API Keys**:
   - **Project URL**: shown under **Project Settings → Data API** (looks like `https://abcd1234.supabase.co`).
   - **Secret key**: under *Secret keys* (starts with `sb_secret_`). If your project only shows legacy keys, use the **`service_role`** key instead.

   The secret key gives full access to your data. Only put it in `.env.local` and in Vercel's environment variables. Never commit it, never paste it into client code, and never give it a `NEXT_PUBLIC_` prefix.

### Lock down sign-ups (recommended)

The app doesn't use Supabase Auth, so turn off public sign-ups to stop anyone creating accounts on your project: **Authentication → Sign In / Providers → turn off "Allow new users to sign up"** and save.

### Why no user account is needed

The app has no login, so there's no user to create. All database access happens on the server using the secret key. Row Level Security is **on** for every table with **no** policies, and the public roles have no permissions. So the public (anon/publishable) key can't read or change anything, even if it leaks.

---

## 2. Run it on your computer

You need Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local     # then edit .env.local
npm run dev                    # http://localhost:3000
```

`.env.local`:

```bash
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
```

`.env.local` is git-ignored. Only `.env.example` (no real values) is committed.

### Checks

```bash
npm test          # unit tests: interest, balance, status, money parsing, validation
npm run lint
npm run build     # production build (works without env vars)
```

---

## 3. Deploy to Vercel

1. Push this repo to GitHub (private repo recommended).
2. Go to <https://vercel.com/new>, import the repo and keep the detected **Next.js** settings.
3. Before clicking **Deploy**, open **Environment Variables** and add both, for **Production** and **Preview**:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | your Project URL |
   | `SUPABASE_SECRET_KEY` | your secret (or `service_role`) key. Mark it **Sensitive**. |

4. Click **Deploy**. When it finishes, open the URL and you should see the dashboard.
5. Changed an env var later? Go to **Deployments**, open the latest one and choose **Redeploy** so it takes effect.

With the Vercel CLI instead:

```bash
npm i -g vercel
vercel link
vercel env add SUPABASE_URL production
vercel env add SUPABASE_SECRET_KEY production
vercel --prod
```

---

## Keeping it private

Without a login, the web address is the only lock. To reduce the risk:

- **Turn on Vercel Deployment Protection**: **Project → Settings → Deployment Protection → Vercel Authentication**. Visitors then have to be signed in to *your* Vercel account. On the free Hobby plan this covers preview URLs. Protecting your main production address may need a paid plan or add-on, so check what your plan offers.
- **Don't share or post the URL**, and avoid custom domains that are easy to guess.
- Pages are sent with `noindex` headers so search engines don't list them.
- If the address leaks, rotate the secret key in Supabase (**API Keys**), update it in Vercel and redeploy. Consider adding a login back at that point.

---

## Pages

| Page | What it does |
| --- | --- |
| `/` Dashboard | Totals (lent, owed, collected, overdue, interest expected), paid/unpaid/overdue counts, overdue list (most days late first), loans due in the next 7 days |
| `/loans` | Tabs (All, Unpaid, Overdue, Paid), borrower search, sort by due date / amount / balance |
| `/loans/new` and `/loans/[id]/edit` | Pick or add a borrower inline; live interest and total due as you type |
| `/loans/[id]` | Breakdown, record payment, mark as fully paid, change due date (with reason), edit, delete, payment history, due date history |
| `/borrowers` and `/borrowers/[id]` | Borrower list with amount owed; each borrower's loans and totals; edit details |
| `/settings` | Default interest rate, CSV export of loans and payments |

## Project layout

```
supabase/migrations/   database schema, RLS and integrity triggers
src/lib/money.ts       formatRand + rand input parsing (cents only)
src/lib/loans.ts       interest, balance, status (pure functions, unit tested)
src/lib/dates.ts       Africa/Johannesburg "today" and date helpers
src/lib/validation.ts  zod rules shared by forms and server actions
src/lib/data.ts        server-only reads
src/lib/supabase/db.ts server-only Supabase client (secret key)
src/app/(app)/actions.ts  all writes (server actions, validated on the server)
```
