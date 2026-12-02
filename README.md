# TerraVana — Real Estate, Rental, Land Lease & Plantation Investment Platform

A complete, working website with a public marketplace and an admin panel, built to the
project requirements document (Phase 1 MVP, plus several Phase 2 items).

"TerraVana" is a placeholder brand. Change the name, phone, WhatsApp number, email and
address from **Admin → Settings** — no code changes needed.

---

## Run it (3 steps)

You need **Node.js 18 or newer** (check with `node -v`; download from https://nodejs.org).

1. Open this folder in VS Code, then open a terminal (**Terminal → New Terminal**).
2. Install the packages (one time only, takes a minute):

   ```
   npm install
   ```

3. Create your admin account (one time only). It asks for your email, name and a password
   (at least 10 characters; the password is not shown while you type):

   ```
   npm run create-admin
   ```

4. Start the website:

   ```
   npm start
   ```

Now open:

| What | Address |
| --- | --- |
| Website | http://localhost:5000 |
| Admin panel | http://localhost:5000/admin — sign in with the account you created in step 3 |

To stop the server press `Ctrl + C` in the terminal.

### Staff accounts

No admin or sales account is created automatically, and no password is printed or stored in the
code. Manage staff accounts with the server **stopped**:

| Command | What it does |
| --- | --- |
| `npm run create-admin` | Create an admin (asks for email, name, password) |
| `npm run create-admin -- --email sales@yourco.in --name "Sales Desk" --role sales` | Create a sales account (limited rights) |
| `npm run create-admin -- --email you@yourco.in` | Reset that account's password (signs out its other sessions) |
| `npm run create-admin -- --email old@yourco.in --remove` | Remove a staff account (the last admin cannot be removed) |

For unattended setups the password can come from the `ADMIN_PASSWORD` environment variable
instead of the prompt. Do not leave it in `.env`.

**Upgrading an older copy?** Earlier versions created `admin@terravana.in` / `sales@terravana.in`
with passwords published in this README. Those accounts still sign in, but they are sent straight to
a "Choose a new password" screen and cannot use the admin panel until a new password is set. The
published passwords can never be chosen again. If you have lost access, stop the server and run
`npm run create-admin -- --email admin@terravana.in`.

### Use PostgreSQL (the database named in the requirements)

Out of the box the site saves data in a file so it runs with nothing else installed. To use
**PostgreSQL** instead:

1. Install PostgreSQL from https://www.postgresql.org/download/ (remember the password you set
   for the `postgres` user). If you use Docker, `docker compose up -d` does this step for you.
2. Create an empty **UTF-8** database called `terravana`. In psql or pgAdmin's query tool:

   ```sql
   CREATE DATABASE terravana ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0;
   ```

   (On Windows the installer's default encoding is often WIN1252. The server checks this and refuses
   to start on a non-UTF-8 database, because listings contain characters such as ₹ and —.)
3. Copy `.env.example` to a new file named `.env` and set:

   ```
   DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/terravana
   ```

4. Run `npm start`. The terminal prints `Data storage: PostgreSQL`. Tables are created
   automatically, and anything already in the file store is copied across on the first run (the
   copy is read back and counted before the site starts).

If PostgreSQL cannot be reached, the database is not UTF-8, or the first copy fails, the server
stops with an explanation instead of starting. If a save fails while the site is running (for
example the database goes down), the visitor sees "We could not save that just now", nothing is
half-saved, no confirmation email is sent, and the site keeps showing pages. Saving works again as
soon as the database is back.

Each kind of record has its own table (`properties`, `plantations`, `projects`, `leads`,
`visits`, `submissions`, `users`, `notifications`, `app_config`). A row holds the record as
JSONB plus indexed columns for the fields you filter on (for example `leads.status`,
`properties.city`), so you can query it with normal SQL. All queries use parameters.

### If you want to edit the design

The ready-to-serve website is already built inside `client/dist`. If you change anything in
`client/src`, either:

- run `npm run dev` and open http://localhost:5173 — the page refreshes as you save, **or**
- run `npm run build` and then `npm start` again.

### Backups

| Command | What it does |
| --- | --- |
| `npm run backup` | Full backup to `server/backups/<date-time>/`: all records (from the file or PostgreSQL) plus every uploaded photo and owner document, with checksums. Safe while the site runs. |
| `npm run backup -- --out D:\backups\today` | Same, to a folder you choose (ideally another disk or cloud-synced folder) |
| `npm run restore -- <backup folder>` | Restores into this installation's storage (file or PostgreSQL) and `server/uploads`. Checks every checksum first. Stop the server first. Refuses to overwrite existing data unless you add `--force`, and then takes a safety backup before replacing anything. |

The server also writes an automatic **data-only** snapshot once a day to
`server/backups/auto-YYYY-MM-DD/` and keeps the latest 14. Uploaded files are only in full backups,
so schedule `npm run backup` (for example with Windows Task Scheduler) and copy the folder off the
machine. Backups contain personal data and private owner documents: keep them access-controlled.

### Other commands

| Command | What it does |
| --- | --- |
| `npm run reset-data` | Takes a full backup, then deletes all saved data (file or PostgreSQL) so the demo listings come back on the next start. Stop the server first. Run `npm run create-admin` afterwards. |

---

## What is inside

```
terravana/
├─ client/                 The website visitors see (React + Vite + Tailwind CSS + Framer Motion)
│  ├─ src/pages/           One file per page (Home, Listings, PropertyDetail, Plantation, …)
│  ├─ src/components/      Reusable pieces (cards, forms, gallery, navbar, footer, …)
│  ├─ src/admin/Admin.jsx  The whole admin panel
│  ├─ src/lib/             Helpers (talking to the server, formatting ₹, analytics)
│  ├─ public/img/          Photos (WebP) used by the demo listings
│  └─ dist/                The built website that `npm start` serves
├─ server/                 The back end (Node.js + Express)
│  ├─ index.js             All API routes, security, SEO, brochure PDF
│  ├─ store.js             Live data: every change is saved before the visitor is answered
│  ├─ backend.js           File / PostgreSQL storage, UTF-8 check, upgrades, backup format
│  ├─ captcha.js           Server-side picture CAPTCHA (single use, expiring)
│  ├─ create-admin.js      npm run create-admin
│  ├─ backup.js, restore.js, reset.js
│  ├─ seed.js              The demo listings, projects and plantations (no staff accounts)
│  ├─ data/                Created on first run: db.json (file storage) and the login-token secret
│  ├─ backups/             Full backups and daily data snapshots (keep private)
│  └─ uploads/             Created on first run: public/ = listing photos, private/ = owner documents
├─ .env.example            Optional settings (email, Google Analytics, Meta Pixel…)
└─ package.json
```

## Pages

Home · Buy · Rent · Lease Land · Property / Rental / Land details · Plantation · Plantation details ·
Projects · Project details · Investment · List Your Property · About · Contact · Privacy Policy ·
Terms & Conditions · Disclaimer · Login · Register · My Account · Saved · Compare · Admin

## Requirement coverage

| Requirement (section) | Where it is |
| --- | --- |
| Four categories, navigation (2, 4) | Navbar, home page category tiles |
| Hero search: looking for / type / location / budget (5) | Home hero |
| Search, filters, 6 sort options (6) | `/buy`, `/rent`, `/lease-land` |
| Property page: ID, price, specs, amenities, gallery, video, floor plan, map, owner, CTAs (7–10) | `/property/…` |
| Rental terms: rent, deposit, maintenance, lease duration, tenant requirements (9) | Rental detail page |
| Lease terms: period, advance, use, water, power, road, soil, documents (10) | Land detail page |
| Plantation project info, parties, terms, risks (11, 12) | `/plantation/…` |
| Profit sharing — ratio configurable per project, never shown as guaranteed (12, 27) | Plantation pages; Admin → Plantations → "Profit share" |
| Plantation financial dashboard (13) | Plantation detail page; Admin dashboard "Plantation report" |
| Investment enquiry (14) | `/investment`, plantation pages |
| Projects with configurations, plans, brochure (15, 29) | `/projects`; brochure PDF downloads after the lead form |
| Amenities configurable from admin (16) | Admin → Settings |
| Gallery: slider, lightbox, full screen, lazy loading, 360° view (17) | All detail pages; 360° viewer when a panorama photo is added in Admin → Properties |
| Location: map, coordinates, nearby places (18) | All detail pages |
| Site visit booking + admin approve / reject / reschedule / assign (19) | "Schedule site visit"; Admin → Site visits |
| List Your Property with photos and documents, pending approval (20) | `/list-your-property`; Admin → Owner submissions |
| Owner module: register, add, edit, upload photos, view enquiries and status, request verification, remove (21) | `/account` → "My live listings" (edits go back to the admin for approval) |
| Customer module: register, save, compare, enquiries, visits, saved searches, notifications (22, 23) | `/register`, `/account`, `/saved`, `/compare`, "Save search" on listing pages |
| Lead management: sources, 10 statuses, notes, assignment, CSV export (24) | Admin → Leads |
| Admin dashboard statistics (25) | Admin → Dashboard |
| Property management: add / edit / delete / approve / reject / feature / mark sold, rented, leased (26) | Admin → Properties |
| Document management, private documents (28) | Stored in `server/uploads/private`, readable only by signed-in staff |
| WhatsApp with the four predefined messages (30) | Floating button on desktop, bottom bar on phones, every listing |
| Call Now: `tel:` on phones, number + copy on desktop (31) | Every listing |
| SEO: meta titles and descriptions per page, clean URLs, schema markup, sitemap, robots.txt, canonical, Open Graph, alt text, breadcrumbs (32) | Server injects tags into every page; `/sitemap.xml`, `/robots.txt` |
| GA4, GTM, Meta Pixel + conversion events (33) | Add IDs in `.env`; events: enquiry, call, whatsapp, brochure_download, floorplan_download, site_visit, investment_enquiry, listing_submission |
| Notifications (34) | Admin bell; in-account notifications for customers; email, WhatsApp Business and SMS when their keys are set in `.env`; hourly site-visit reminders |
| Legal pages, consent checkbox, cookie banner, risk disclosure (35) | `/privacy-policy`, `/terms`, `/disclaimer` |
| Security (36) | Hashed passwords (bcrypt), login tokens (JWT), admin / sales / customer / owner roles, rate limiting, picture CAPTCHA plus a hidden spam trap on public forms, parameterised SQL, input cleaning, security headers (Helmet), upload type and size checks, daily data backup |
| Mobile sticky bar: Call · WhatsApp · Enquire; plantation variant (41) | Bottom of screen on phones |
| Performance (42) | WebP images, lazy loading, pages loaded on demand, self-hosted fonts, compressed responses |

## Things to know before going live

- **Database.** PostgreSQL is supported and tested (see above). Without `DATABASE_URL` the site
  uses a file, which is fine for a demo or a small site but not for a busy production site. Either
  way every change is written before the visitor is told it worked.
- **React, not Next.js.** The requirement allows "Next.js / React.js"; this uses React with
  Vite. The server sends the title, description, Open Graph and schema tags plus a plain-HTML
  heading for every URL, so search engines and link previews get correct information.
- **WhatsApp, SMS and email sending are written but not tested against live accounts** — that
  needs your own Meta WhatsApp Business, Twilio and SMTP credentials in `.env`. Note Meta's
  rule: to message someone who has not written to you in the last 24 hours you need an
  approved template (`WHATSAPP_TEMPLATE`).
- **Accounts and email verification.** New accounts must confirm their email address before
  enquiries, visits or submissions made earlier with that address appear in the account. A record
  belongs to an account only by its account id; customers can only see and change their own.
  "Forgot password" sends a one-hour, single-use link; using it also confirms the address and signs
  out other sessions (so a person who registered someone else's address loses access). Without SMTP
  settings the links cannot be delivered — for local testing set `MAIL_DEV_LOG=true` to print emails
  in the terminal, or point SMTP at a local mail catcher.
- **CAPTCHA** is a self-hosted picture sum rendered on the server as an image. The answer never
  leaves the server; each challenge works once and expires after 10 minutes. It stops casual bots;
  for heavy abuse, or if you run several server processes, switch to Cloudflare Turnstile or
  Google reCAPTCHA.
- **Uploads** are checked by their content (JPEG, PNG, WebP, AVIF, and PDF for documents), not just
  by the type the browser claims; anything else is deleted and refused. Limit: 8 MB per file.
  Owner documents are stored outside the public folder and only staff can open them.
- **360° view** pans a wide panorama photo. The two demo panoramas are ordinary photos
  mirrored into a loop — replace them with real 360° shots.
- **Google Maps.** Listing pages use the free embed (no API key) and always show the address with an
  "Open in Google Maps" link, which uses the listing's coordinates when it has them and the address
  otherwise — so the location still works if the embed is blocked or offline. The Map view on the
  Buy / Rent / Lease result pages (all matching listings as pins) appears only when
  `GOOGLE_MAPS_API_KEY` is set in `.env`; listings without coordinates are listed under that map.
- **Saved properties and comparison.** Visitors who are not signed in keep them in their browser.
  When they sign in, those picks are added to their account (no duplicates; compare holds at most
  three) and removed from the browser; from then on the lists are stored on the account and appear on
  any device they sign in on. Signing out clears them from the screen, so a shared computer does not
  show the previous person's picks.
- **Owner submissions.** "List your property" collects the locality, district, state, an optional map
  pin, and the details for the listing type (bedrooms, built-up area, deposit, lease terms…). On
  approval these are copied into the listing together with the photos; documents, ownership notes and
  the owner's phone and email stay in the submission. Approving twice never creates a second listing,
  and an already-published submission cannot be "rejected" (unpublish the listing instead). The owner
  receives a confirmation when they submit and a link when the listing goes live.
- **Follow-ups (CRM).** Staff create follow-up tasks from a lead (Leads → open a lead), assign them to
  a staff account with a due date (and optional time), and mark them done with an outcome. Admin →
  Follow-ups groups them into Overdue / Due today / Upcoming / Done ("Assigned to me" filter); the
  dashboard counts overdue and due-today tasks. Scheduling, completion and reassignment are written to
  the lead's notes. Sales staff can change tasks assigned to or created by them; admins can change any.
- **Site-visit time slots.** Admin → Settings → Site-visit availability sets the open days, hours,
  slot length, bookings per slot (per listing or shared across all listings), visitors per booking,
  minimum notice, how far ahead, and closed dates. Customers pick a day and an open slot; the server
  re-checks every booking and admin reschedule, one request at a time, so a slot cannot be overbooked.
  Customers can cancel their own upcoming visit from My account; staff can cancel or move visits to an
  open slot. The requirements do not set booking rules, so the defaults (Mon–Sat 10:00–18:00, 60-minute
  slots, 2 bookings per slot per listing, 12 hours' notice, 30 days ahead) are only a starting point.
  Switching slots off restores the old free date/time request.
- **Plantation ledger and P&L.** Admin → Plantation finance: admins record dated income and expenses
  per project (expenses can be marked "not eligible" under the agreement); mistakes are voided with a
  reason, never deleted. For any period it shows revenue, eligible expenses, net profit or loss and the
  project's profit split (investor side rounded down to the paisa, remainder to the operator, so the
  two add up exactly; no split on a loss, with the agreement's loss-sharing clause shown), plus a
  month-by-month view and a CSV export. The summary figures typed into each plantation earlier are kept
  and shown separately; the ledger does not change them. Sales staff can view but not edit.
- **Milestones and investor dashboard.** In Plantation finance, admins add dated milestones (draft or
  published) and link investor accounts to a project (the account must have confirmed its email).
  Linked investors get My account → My investments: read-only, only their projects, published
  milestones, the P&L for a period they choose, the summary figures and the key terms. They do not see
  individual ledger entries or other projects.
- **Recommendations.** Listing pages, the Saved page and (once a visitor has history) the home page
  show "Recommended for you": other published, available listings scored on shared purpose, type,
  city/area, price band, bedrooms and amenities with what the visitor is viewing, has viewed, has
  saved and (signed in) the searches they saved. Each card says why it was suggested.
- **Chat assistant.** "Ask TerraVana" answers only from published listings and the site's own FAQ
  text (server/phase2b.js); there is no external AI. When it cannot answer, it offers to pass the
  conversation to the team as a normal enquiry (with consent and CAPTCHA).
- **Languages: English, Hindi, Telugu.** Text is served through client/src/i18n (en.js is the
  source; hi.js and te.js are first-draft translations awaiting native-speaker review). The switcher
  shows when SITE_LANGUAGES (default `en,hi,te`) lists more than one language; the choice is kept
  in the browser (localStorage `tv_lang`). Translated: navigation, footer, search and filters, forms
  and their validation messages (server messages are matched in the dictionaries), account screens,
  investor dashboard, agreements/payments pages, property-page labels and the assistant. The
  assistant stays rule-based: server/chat-i18n.js maps common Hindi/Telugu words onto the English
  rules and rebuilds replies in the visitor's language.
  Listing text: Admin → Properties has optional Hindi/Telugu title and description fields; without
  them the English text is shown with an "available in English only" note. Legal pages: Admin →
  Settings → Legal page translations (plain text, "## " for headings); without one the English page
  is shown with a notice. All public pages (home, about, contact, plantation, investment, projects,
  404) are translated. Still English: listing, project and plantation data (names, descriptions
  until supplied, addresses, nearby places, terms text), site settings text, admin screens, emails/SMS.
- **360° tours.** The viewer projects a 2:1 equirectangular photo onto a sphere (drag, zoom, keys,
  full screen). Other images are shown as a labelled "Wide view", never as 360°. A synthetic
  calibration image (client/public/img/test/equirect-test.png, made by server/tools/make-test-panorama.js)
  is used for testing only; real tours need real 360° photos uploaded in Admin → Properties.
- **Agreements and payments (sandbox).** Admin → Agreements & payments: templates with placeholders,
  agreements issued to verified customers, sent, accepted by the customer (tick + typed full name,
  with timestamp, IP and document SHA-256 recorded), countersigned, PDF with an acceptance page; and
  payment requests paid through a built-in test checkout (success/failure), signed and idempotent
  webhook handling, receipt numbers and PDF receipts. Everything is labelled SANDBOX; no e-signature
  provider or payment gateway is connected and live use is refused.
- **Project type filter.** A listing can be linked to a project in Admin → Properties → "Part of
  project". The "Project type" filter on the result pages shows listings whose project is of that
  type (Residential, Villa, Plot, Commercial, Land, Plantation).
- **CSRF.** Logins use a token sent in a header (not cookies), so cross-site request forgery
  does not apply. HTTPS/SSL is set up at the hosting provider.
- **Speed.** Lighthouse on a local run scored 99 on desktop and 84–95 on mobile across the
  home, listing and detail pages. Scores on real hosting depend on the server and network.
- **Phase 2 items in the requirements that are still future work:** AI chatbot,
  recommendation engine, multi-language, digital agreements, online payments.
- **All listings, names, prices, RERA numbers and financial figures are sample data.** Photos
  are from Unsplash (free licence).
- **Legal text is a starting draft.** The privacy policy, terms, disclaimer and every
  plantation / profit-sharing statement must be reviewed by the client's legal and compliance
  advisers before publication, as the requirements document itself says.
