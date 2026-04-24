# Using Replicate with mora — the 30-line Cloudflare Worker

Replicate's REST API does not send CORS headers, so the browser refuses to call it directly. Since mora has no backend, you must deploy a tiny proxy that forwards requests and adds `Access-Control-Allow-Origin`. A free Cloudflare Worker takes ~2 minutes.

## Why we don't bundle the Worker's URL

The worker is **pass-through only**. Your Replicate API token still lives on your device (encrypted in mora). The proxy only adds CORS headers — it never stores or sees your key's plaintext beyond the in-flight request.

## Deploy steps

1. Install the Cloudflare Wrangler CLI: `npm i -g wrangler`.
2. `mkdir mora-replicate-proxy && cd mora-replicate-proxy && wrangler init -y`.
3. Replace the generated worker with the script below.
4. `wrangler deploy`. Copy the `*.workers.dev` URL.
5. In mora → Settings → Replicate → paste the URL into the proxy field.

## Worker script

```js
// worker.js
export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "Authorization,Content-Type,Prefer",
          "Access-Control-Max-Age": "86400",
        },
      });
    }
    const incoming = new URL(request.url);
    const target = new URL("https://api.replicate.com" + incoming.pathname + incoming.search);
    const forwarded = await fetch(target.toString(), {
      method: request.method,
      headers: request.headers,
      body: request.method === "GET" || request.method === "HEAD" ? null : request.body,
      redirect: "follow",
    });
    const headers = new Headers(forwarded.headers);
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Expose-Headers", "*");
    return new Response(forwarded.body, { status: forwarded.status, headers });
  },
};
```

## Locking the origin (recommended for production)

Replace the `"*"` origins with your mora deployment URL:

```js
const ALLOWED_ORIGIN = "https://your-mora.example.com";
// ...
"Access-Control-Allow-Origin": ALLOWED_ORIGIN,
```

Only browsers on that origin can then use your Worker, which makes it harder for someone to abuse your Cloudflare bandwidth with a URL they grabbed from devtools.

## Caveats

- **Your Cloudflare account pays Worker egress** when mora streams large video blobs back. The free tier is generous (100k requests/day); keep an eye on usage if you generate lots of video.
- **Replicate auth** uses `Authorization: Bearer r8_…`. mora sends this header on every request. The Worker passes it through unchanged.
