# Deploying Jathaga Kannadi

The site is fully static: `npm run build` writes everything to `dist/` with relative paths, so it works at a
domain root or in a sub-folder. There is no server code, no database and no analytics.

**Live site (GitHub Pages):** https://sshankar28.github.io/Jathaga-Kannadi/

## GitHub Pages (in use)

Every push to `main` runs `.github/workflows/deploy.yml`:

1. installs exactly the locked packages (`npm ci`),
2. checks formatting, lint and runs all tests – **if anything fails, nothing is published**,
3. builds `dist/`,
4. publishes it to GitHub Pages.

### One-time setup

1. Open the repository on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab, pick **Deploy to GitHub Pages**, and click **Run workflow** (or just push to `main`).
4. After about 2–3 minutes the site is live at the address above. The run's summary shows the link.

### Everyday use

- Push to `main` → the site updates in a few minutes.
- To see progress or a failure: **Actions** tab → latest **Deploy to GitHub Pages** run.
- To redeploy without a change: **Actions** → **Deploy to GitHub Pages** → **Run workflow**.
- A failed check leaves the previous version online.

### Custom domain (optional)

Settings → Pages → **Custom domain**, then add the DNS record GitHub shows (a `CNAME` to
`sshankar28.github.io` for a subdomain). Tick **Enforce HTTPS** once the certificate is ready.

## Cloudflare Pages (alternative)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**, pick this repository.
2. Framework preset: **None**. Build command: `npm run build`. Output directory: `dist`.
3. Environment variable `NODE_VERSION` = `24`.
4. Save and deploy. Every push to `main` redeploys.

Cloudflare Pages does not run the tests first; run `npm test` before pushing, or keep GitHub Pages.

## Checks before going public

- `SOURCE_URL` in `src/ui/config.ts` points at the public repository (AGPL: the site must link to its source). ✅
- The disclaimer is on every report and PDF. ✅
- The birth data never leaves the browser: no analytics, no external requests except the site's own files.
- Golden charts (docs/GOLDEN_CHARTS.md) and the astrologer review (docs/REVIEW_CHECKLIST.md) are still pending –
  consider calling the site a preview until they are done.

## Size

About 6 MB in total (the Swiss Ephemeris files for 1800–2400 are most of it), well within GitHub Pages limits
(1 GB site, 100 GB/month bandwidth).
