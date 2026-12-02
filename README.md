# TerraVana

## Overview

TerraVana is a real-estate platform that brings property sales, rentals, land leasing and managed
plantation projects together in one place. It serves home buyers and tenants, people looking to
lease agricultural or commercial land, landowners and property owners who want to list, and the
team that manages the listings.

> **Demo data:** all listings, projects, figures and contact details are sample content for
> demonstration only.

## Key features

- **Property search** — browse properties to buy, rent or lease, with filters for location, type,
  budget, area and more, in list or map view.
- **Saved listings and comparison** — save properties and compare up to three side by side.
- **Enquiries** — contact the team about any listing from its page.
- **Site visits** — book a visit from the available days and time slots.
- **Owner submissions** — owners submit a house, plot or land for sale, rent or lease.
- **Admin dashboard** — staff manage listings, projects, enquiries, visits and site settings.

The site is available in English, Hindi and Telugu. Agreements and payments are included as
**sandbox features** only: no legally binding signatures or real payments are processed.

## How it works

1. **Visitors** browse listings, save and compare them, and send an enquiry or book a site visit.
2. **Owners** submit a property with details and photos; it is reviewed before it goes live.
3. **Staff** use the admin dashboard to approve listings, follow up on enquiries and confirm visits.

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **Storage:** built-in file storage, with PostgreSQL support

## Run locally

Requires Node.js 18 or later.

```bash
npm install
npm run build
npm start
```

Open http://localhost:5000. Optional settings, such as a PostgreSQL connection, go in `.env`
(see `.env.example`).
