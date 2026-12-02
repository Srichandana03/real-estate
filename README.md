# TerraVana

TerraVana is a real-estate platform for buying and renting homes, leasing land, and exploring
managed plantation projects — all in one place, with the terms of each listing shown up front.

> **Demo data:** the listings, projects, plantation figures, names, prices and contact details on
> this site are sample content for demonstration only. They are not real properties or offers.

## Features

- **Property search and filters** — buy, rent and lease land, with filters for location, type,
  budget, area, bedrooms, furnishing and more, plus list and map views.
- **Saved listings and comparison** — save properties and compare up to three side by side.
- **Enquiries and site-visit booking** — send an enquiry from any listing, or book a site visit
  from the available days and time slots.
- **Owner submissions** — owners can submit a house, plot or land for sale, rent or lease; listings
  go live after review.
- **Plantation projects** — project pages explain how revenue, eligible expenses and profit sharing
  work, with an interactive calculator and risk information.
- **Customer accounts** — track enquiries, visits, saved searches and submitted listings.
- **Admin dashboard** — manage listings, projects, enquiries, site visits, owner submissions and
  site settings.
- **English, Hindi and Telugu** — switch language at any time; the choice is remembered.
- **Agreements and payments (sandbox)** — a test workflow for reviewing agreements and simulated
  payments. No legally binding signatures or real payments are processed.

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **Storage:** built-in file storage, with PostgreSQL support

## Getting started

Requires Node.js 18 or later.

```bash
npm install
npm run build
npm start
```

Then open http://localhost:5000. Copy `.env.example` to `.env` to change settings such as the
port or a PostgreSQL connection (`DATABASE_URL`).

## Credits

Photos are from [Unsplash](https://unsplash.com) (free licence). The cover image of the test rental
TV-1022 is an illustrative image, not a photograph of a real property.
