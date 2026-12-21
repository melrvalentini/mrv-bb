# Brandbucket

Items, clients, storage and batches for Brandbucket. Replaces the Airtable base.

- Plain HTML and JavaScript, hosted on GitHub Pages. No build step.
- Data lives in Supabase, in the `bb_orders` (items), `bb_clients`, `bb_storage` and `bb_batches` tables. Storage is a separate list (brand, type, how many, paid for one, note, location), not linked to items or clients. A batch holds its first item and every newer item, up to the item before the next batch. Only people listed in `bb_members` (by email) can see or change anything (row level security).
- Scripts load as `app.js?v=N`: raise N, and the cache name in `sw.js`, with every change.
- This repository holds only the project address and the public (publishable) key. No secret keys and no client data.

## Add a person

1. Supabase > Authentication > Users: add the user with their email and a password.
2. Add their email (lower case) as a row in the `bb_members` table.

## Install

- iPhone (Safari): open the site, tap Share, then Add to Home Screen.
- Mac (Safari): open the site, then File > Add to Dock.
