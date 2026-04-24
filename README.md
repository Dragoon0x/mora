# mora

A browser-based, node-based AI creative canvas. Inspired by Flora.ai's paradigm; built as a static site you can run locally or deploy anywhere.

> ⚠️ **Experimental & educational.** mora is a curiosity project — built to explore what a "local, BYOK, node-based creative canvas" looks like when you design every layer yourself. It's usable and thoroughly tested, but not a commercial product. Expect rough edges, evolving APIs, and no SLAs. **Use at your own risk, BYO keys, DYOR.** Not affiliated with or endorsed by Flora.ai, Anthropic, OpenAI, Google, Fal.ai, or Replicate.

- **Browser-only.** No backend, no signup, no login.
- **Bring your own keys (BYOK).** OpenAI, Anthropic, Google Gemini, Fal.ai, Replicate (via tiny proxy). Keys are encrypted on-device with a passphrase only you know.
- **Local persistence.** Projects, assets, and keys live in your browser's IndexedDB.
- **Educationally polished.** Strict TypeScript, comprehensive tests, deployable to Vercel / Netlify / Cloudflare Pages — the code is meant to be read.

## Status

All five milestones shipped:

| Milestone | What it added |
|---|---|
| **M1** | Canvas, projects, undo/redo, autosave, sticky notes, export/import |
| **M2** | Passphrase + AES-GCM key store, OpenAI text adapter, execution engine with streaming + retry + cancel, TextPrompt + LLMChat nodes |
| **M3** | Anthropic, Google Gemini, Fal.ai, Replicate (via proxy) adapters. Image-gen, image-edit, video-gen, upload, display nodes. Asset registry with blob-URL lifecycle + thumbnailer. |
| **M4** | Claude-powered agent with full tool use (10 canvas tools), Assist/Auto/Plan modes, per-project thread persistence, streaming chat + tool-call cards + approval gating, token counter |
| **M5** | Group frame node, command palette (⌘K), keyboard shortcuts help (`?`), orphaned-asset cleanup, threat model + deploy + adding-a-provider docs, strict CSP |

## Quick start

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>.

First visit → create a project → Settings → set a passphrase → paste a real API key for a provider → canvas → double-click → add nodes → connect → Run → watch it happen. Or hit `⌘/` and ask the agent to build it for you.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check then build for production |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint with zero-warning gate |
| `npm run test` | Run vitest once |
| `npm run test:watch` | Vitest watch mode |
| `npm run e2e` | Playwright end-to-end tests |
| `npm run verify` | Full pre-merge gate: typecheck + lint + test + build |

## Keyboard shortcuts

| Key | What it does |
|---|---|
| Double-click canvas | Open the node picker |
| `⌘K` | Command palette |
| `⌘/` | Toggle the agent panel |
| `?` | Show this shortcuts reference |
| `⌘Z` / `⌘⇧Z` | Undo / Redo |
| `⌘E` / `⌘I` | Export / Import project |
| `⌫` | Delete selected nodes / edges |
| Shift+Click / Shift+Drag | Add to selection / Box select |

## Architecture

See [docs/architecture.md](docs/architecture.md). The five most load-bearing files:

- [src/state/store.ts](src/state/store.ts) — Zustand store with zundo undo/redo
- [src/persistence/db.ts](src/persistence/db.ts) — IndexedDB schema + migrations
- [src/exec/ExecutionEngine.ts](src/exec/ExecutionEngine.ts) — DAG run, retry, cancel, streaming
- [src/providers/ProviderAdapter.ts](src/providers/ProviderAdapter.ts) — the interface every provider implements
- [src/agent/AgentRuntime.ts](src/agent/AgentRuntime.ts) — Claude tool-use loop

## Docs

- [Adding a new provider](docs/adding-a-provider.md)
- [Threat model](docs/threat-model.md)
- [Deploying mora](docs/deploy.md)
- [Replicate proxy Worker](docs/replicate-proxy-worker.md)

## Browser support

Evergreen browsers only — Chrome / Edge 100+, Firefox 110+, Safari 16+. mora uses WebCrypto, IndexedDB, WebStreams, and modern ES2022 features.

## License

MIT — see [LICENSE](LICENSE). Do whatever you want with it.

mora is released as experimental, educational software, built out of curiosity. The author provides no warranty and accepts no liability for anything you do with it. Your API keys, your AI calls, your costs, your responsibility.
