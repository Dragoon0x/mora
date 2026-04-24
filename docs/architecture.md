# mora architecture (M1)

## High-level flow

```
UI (React + React Flow) ──► Zustand store ──► IndexedDB (via idb)
                              │
                              └─► (M2+) Execution engine ──► Provider adapters ──► AI APIs
                              └─► (M4+) Agent runtime (Claude tool use)
```

## State

`src/state/store.ts` is the single source of truth. The store is composed of three slices:

- `canvasSlice` — projectId, name, nodes, edges, viewport, revision counter
- `selectionSlice` — selected node/edge ids
- `settingsSlice` — theme

Middleware (innermost → outermost): `immer` (ergonomic mutations) → `temporal` (zundo undo/redo, scoped to canvas data only).

The `revision` counter is bumped on every meaningful mutation; the autosave hook listens to it and schedules debounced writes to IndexedDB.

## Persistence

`src/persistence/db.ts` opens a single IndexedDB database `mora` with these stores:

| Store | Key | Indexes |
|---|---|---|
| `projects` | `id` | `by-updatedAt` |
| `assets` | `id` | `by-projectId` |
| `keys` | `provider` | — |
| `meta` | `key` | — |

Schema upgrades live in `migrations.ts`, keyed by version number. Per-project `schemaVersion` enables lazy per-doc migrations on open.

## Canvas

mora keeps its own domain model (`MoraNode`, `MoraEdge`) as the source of truth. React Flow nodes/edges are derived on every render via `moraToReactFlowNode` / `moraToReactFlowEdge`. Connection attempts go through `ConnectionValidator.validateConnection` which enforces:

- type compatibility (text/image/video/json/any)
- single vs multi input ports
- no self-connections
- no cycles (DAG invariant)

## Export / import

`.mora.json` files contain the project doc plus base64-encoded asset blobs. Importing remaps asset ids so collisions can't occur, and either preserves or regenerates the project id.

## Adding a new node kind (preview for M2)

1. Add the kind to `NODE_KINDS` in `src/types/node.ts`.
2. Define its params interface and add it to `NodeParamMap`.
3. Register a blueprint (inputs, outputs, defaults) in `src/canvas/nodeFactory.ts`.
4. Implement the React component in `src/canvas/nodeTypes/{Kind}Node.tsx` and register it in `nodeTypes`.
5. Implement an inspector in `src/panels/RightPanel/inspectors/{Kind}Inspector.tsx` and add the case to `Inspector.tsx`.
6. Add a unit test for any new node-specific logic.
