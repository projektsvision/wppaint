# West Pacific Painting Inc.

Pre-rendered TypeScript website, with 64 draft pages, local photography and fonts, a guided estimate form, contact form, color studio, ZIP checker and calculators.

## Deploy a review on Vercel

1. Import [sh44ni/wppaint](https://github.com/sh44ni/wppaint) into Vercel. Use the repository root, the **Other** preset and Node.js 22.x. Keep the settings in vercel.json. The install command is `npm ci --include=dev`, the build is `npm run build:vercel` and the output is `dist/site`.
2. Leave the database setting unset for email mode. No credentials or external service are needed. Enable deployment protection for private reviews. The source repository itself is public.
3. Check the homepage, /free-estimate/, /contact/, /tools/color-visualizer/ and /api/coverage?zip=92083 on the generated deployment URL. Keep existing DNS and mail records unchanged until launch.

In email mode the forms prepare a message for info@wppaint.com. The customer sends it through their own email app and attaches any photos there. A copyable draft and phone number are provided if no mail app opens. There is no automatic delivery, stored submission or CRM sync in this mode.

## Optional online intake

Use a dedicated private PostgreSQL database. Apply [db/schema.sql](db/schema.sql), then set **WP_DATABASE_URL** to an encrypted, pooled connection string in the Vercel environment and redeploy. Keep preview and production data separate. The build reads only whether that variable is present to select the form mode. Only the server function uses the connection string. Never put credentials in source or static assets.

The form then saves requests, privately re-encoded photos (up to eight, 4 MB each) and one pending CRM delivery record per request. The wp_leads, wp_photos and wp_outbox tables are for authorized operators. There is no notification worker, calendar reservation or external CRM connected. Assign a staff member to monitor new leads before accepting them. Unattached photos expire after one hour and are pruned on uploads. Schedule cleanup of expired unattached records and confirm a retention policy before collecting customer information. Configure access control, backups and rate limiting on the host.

## Publishing

Pages remain excluded from indexing for review. The empty sitemap, robots rule, metadata and X-Robots-Tag in vercel.json are intentional. Before public launch, confirm contact details, territory, rights, project evidence, terms, privacy and domain. Publish approved pages only, generate the matching sitemap, update all indexing controls and rerun the crawl. Photos illustrate project types. They do not represent customer work.

Pricing defaults to a scope summary. An approved price book can be supplied as server-side JSON in WP_PRICE_BOOK using the schema in src/pricing.ts. Keep proprietary rates out of Git. The contents of an approved public price book are visible through the pricing API. The example under scripts/fixtures is synthetic test data.

## Local development

Use Node 22.x and `npm ci`, then `npm run dev`. Open http://127.0.0.1:4173/. This local server uses SQLite in .private for synthetic submissions. The hosted Vercel function uses a separate storage adapter. Rebuild after changing the intake mode.

For checks, set PLAYWRIGHT_BROWSERS_PATH=0 and install Playwright's Chromium, Firefox and WebKit browsers. Run `npm test` for the local app, `npm run test:visual` for browser captures and `npm run test:hosted` for the hosted email flow with WP_DATABASE_URL unset.

Content lives in content/pages.json and content/routes.json. Territory drafts are in content/coverage.json. The Manrope font license is in prototype/assets. Photography credits appear in content/photos.json and below.

- Home by [Megan Majocha](https://unsplash.com/photos/Ntg1U6l4YpU)
- Community by [Vanessa Zhu](https://unsplash.com/photos/F7pHobpv5kw)
- Office by [Deliberate Directions](https://unsplash.com/photos/r89UoZoDYVo)
- Coast by [Jaipreet Singh](https://unsplash.com/photos/IGlsIMDy-TQ)
