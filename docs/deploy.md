# Deploying mora

mora is a static site. Any host that can serve HTML, JS, CSS, and SVG will work. These are the paths the team uses.

## Prerequisites

- Node 20+ or bun 1.x
- A git remote (for the hosted platforms)

## Local preview

```
npm install
npm run build
npm run preview
```

Open <http://localhost:4173> — this is the exact production build served locally. Use this to sanity-check anything before a public deploy.

## Vercel

1. `vercel link` (one-time, in the repo).
2. Push to your git remote. Vercel auto-detects Vite and builds with `npm run build`.
3. Set the output directory to `dist` (Vercel detects this for Vite).
4. No env vars are required — mora has no build-time secrets.

SPA routing: mora uses client-side routes like `/p/:id`. Add a `vercel.json` at the repo root so direct-URL visits don't 404:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

## Netlify

1. New Site from Git. Build command `npm run build`, publish dir `dist`.
2. For SPA routing, create `public/_redirects`:

```
/*  /index.html  200
```

## Cloudflare Pages

1. `npx wrangler pages project create mora` then `wrangler pages deploy dist`.
2. The Pages UI ("Workflows") can also point at your git remote directly.
3. SPA routing: add `public/_redirects` with the same line as Netlify.

## GitHub Pages (optional)

Works but annoying because of the path prefix. Build with:

```
npm run build -- --base=/mora/
```

Then push `dist/` to the `gh-pages` branch.

## Post-deploy smoke test

1. Open the deployed URL.
2. Create a project — verify the canvas loads.
3. Open Settings → set a passphrase → add a real OpenAI key.
4. Spawn a Text Prompt + LLM Chat, connect them, type a prompt, click ▶. Confirm tokens stream.
5. Refresh — confirm the project state persists (IndexedDB is per-origin).
6. Lock → Unlock with wrong passphrase → expect the error.

## HTTPS required

Web Crypto (`crypto.subtle`) is only available on HTTPS or `localhost`. Any production host you use must serve over HTTPS. The listed hosts all do by default.

## Auto-deploy on every push (optional)

If you want every push to `main` to deploy to production and every PR to get a preview URL, drop the ready-made workflow into place:

```bash
mkdir -p .github/workflows
cp docs/github-actions-deploy.yml .github/workflows/deploy.yml
```

Then add three repo secrets:

```bash
# One-time: generate at https://vercel.com/account/tokens
gh secret set VERCEL_TOKEN
# Already set if you used the CLI to deploy — otherwise pull from .vercel/project.json
gh secret set VERCEL_ORG_ID
gh secret set VERCEL_PROJECT_ID
```

Commit, push, and your next push to `main` auto-deploys. The workflow first gates on `typecheck + lint + test + build` — a red gate blocks the deploy.

> Note: writing to `.github/workflows/*` from the GitHub CLI requires the `workflow` OAuth scope. Run `gh auth refresh -s workflow -h github.com` once if your CLI token was issued without it.

## Deploying the Replicate proxy

Needed only if you use Replicate. See [replicate-proxy-worker.md](./replicate-proxy-worker.md).

## Costs

mora itself is a few hundred KB of static assets — free tier of any of the above covers it easily. The real costs are AI provider tokens/seconds, which go directly from your browser to the provider and have nothing to do with the host.
