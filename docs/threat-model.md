# mora threat model

mora is a browser-only app. Nothing ever leaves your device except the direct API calls you authorize to providers (OpenAI, Anthropic, Google, Fal, Replicate-via-proxy). There's no backend to compromise — but that shifts the security boundary to "this browser profile on this machine."

## What mora protects against

| Threat | Defense |
|---|---|
| **Casual disk inspection** of the browser profile | API keys are AES-GCM-256 encrypted at rest. The key is derived via PBKDF2-SHA256 (600k iterations) from a passphrase only the user knows. |
| **Wrong passphrase** | AES-GCM is authenticated — decryption fails cleanly; mora never tries to "guess" a partial match. |
| **Shared machines / lost-and-found laptops** | Without the passphrase, ciphertext is indistinguishable from random bytes. Attackers with disk-level access cannot recover keys. |
| **XSS via generated content** | All LLM/agent output is rendered as plain React text (never `dangerouslySetInnerHTML`). Any future markdown rendering will go through `rehype-sanitize`. Node params are displayed as escaped text. |
| **Accidentally sending a key to the wrong origin** | Each provider adapter hits its own hardcoded origin — there's no "dynamic URL" pattern. CSP (v2) enumerates the allowed `connect-src` origins. |
| **Key leakage through node output** | Keys live only in the adapter's scope during a run. They never traverse `node.output`, `node.params`, or the agent's conversation log. |

## What mora does *not* protect against

Browser-only secret storage has fundamental limits. mora is clear about these rather than pretending otherwise:

- **Compromised browser or OS.** A malicious extension, infostealer, or rooted user account can read anything in memory while mora is unlocked. No client-side scheme can prevent this.
- **Malicious npm dependencies.** mora's supply chain is npm — every dependency has read access to `sessionStorage`, `IndexedDB`, and network calls at runtime. We pin versions and review updates, but nothing stops a compromised transitive dep from exfiltrating a key while mora is unlocked.
- **Memory forensics.** While the derived key is cached in `sessionStorage` (per user opt-in), an attacker with debugger access can read it.
- **Backup / sync services.** If you export a `.mora.json` file and upload it to cloud storage, the assets are included in base64. The encrypted keys are NOT in the project file, but be aware of what you're syncing.
- **Provider-side logging.** Every API call you make is logged by the provider (OpenAI, Anthropic, etc.). mora can't change that — only the provider's terms apply.

## Session cache mechanics

When you check "Remember for this browser session" on the passphrase dialog, mora:

1. Derives the AES-GCM key as usual.
2. Exports it as a JWK via `crypto.subtle.exportKey("jwk", …)`.
3. Stores the JWK string in `sessionStorage` under `mora.derivedKey.jwk`.

On next page load (same tab), mora imports the JWK back into a `CryptoKey` and stays unlocked. `sessionStorage` is:

- Scoped to the current tab
- Cleared when the tab closes
- NOT written to disk (in Chromium; Firefox writes to an SQLite db on Private Browsing exit)

If the tab closes, the session cache is gone — you'll need to enter your passphrase again. If you uncheck "Remember," nothing is persisted at all.

## CSP posture

The production build ships with a strict Content-Security-Policy meta tag:

```
default-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
media-src 'self' data: blob:;
font-src 'self' data:;
connect-src 'self'
  https://api.openai.com
  https://api.anthropic.com
  https://generativelanguage.googleapis.com
  https://fal.run
  https://queue.fal.run
  https://<your-replicate-proxy>;
frame-ancestors 'none';
```

(`connect-src` is extended at runtime with the user-supplied Replicate proxy URL.)

## XSS in practice

The agent and LLM outputs are presented as:

- `<span>{text}</span>` for chat-style streaming text.
- `<pre>{JSON.stringify(…)}</pre>` for tool inputs and results in the agent panel.
- React text nodes inside node cards for previews.

No component calls `dangerouslySetInnerHTML`. If markdown rendering is added in a future milestone, it will use `react-markdown` + `rehype-sanitize` with a deny-by-default allowlist.

## Reporting

If you find a vulnerability, open an issue marked `security:` in the project tracker. Because this is a client-only app, most "fixes" are changes to the app itself — there's no server to patch.
