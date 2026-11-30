---
title: Serving and developing the viewers
summary: How ekatlas serves the design viewer and iteration console, how to develop both apps, and how to rebuild and package their static exports.
section: reference
perspective: reference
order: 185
status: normative
verified: 2026-11-26
sources:
  - ekatlas/cli/service/_private/view.py
  - ekatlas/cli/service/_private/console.py
  - ekatlas/cli/service/_private/dev/service.py
  - viewer/package.json
  - hatch_build.py
---

## Surface

| Command | What it serves | What it opens | Default port search |
| --- | --- | --- | --- |
| `ekatlas view` | Design viewer at `/` and its project snapshot at `/snapshot`. | Design viewer | `8001`–`8011` static; `8000`–`8010` with `--dev` |
| `ekatlas console` | Design viewer and snapshot, plus the iteration console at `/console/` and the project API under `/console/api/`. | Iteration console | `8000`–`8010` |
| `ekatlas up` | The same host and routes as `ekatlas console`. | Both pages | `8000`–`8010` |

All three bind to `127.0.0.1` by default and take the first available port in
their search range. An explicit `--port` disables that search; `--no-open`
suppresses browser launch. See [CLI](/appendix/reference/cli) for the full flags.

From a project directory, serve an existing workflow plan by name:

```console
ekatlas view --snapshot build/workflow_plan.json
```

Or point the shared host at a project:

```console
ekatlas up --project /path/to/project
```

Without `--snapshot`, the commands look for these paths in order:

1. `build/workflow_plan.json`
2. `data/build/workflow_plan.json`
3. `viewer.snapshot.json`
4. `.ekatlas/viewer.snapshot.json`

`ekatlas view` searches the working directory and fails if it cannot read a
snapshot. `ekatlas console` and `ekatlas up` search the project directory and serve an
empty snapshot if the file is missing or invalid, so the ledger can still be
read. An explicit relative `--snapshot` path is relative to the working
directory for all three commands. The input can be a workflow plan, blueprint,
viewer snapshot, or gzip of any of those. `ekatlas` serves the selected snapshot at
`/snapshot` (also `/api/snapshot`) and ships no sample as a fallback.

## Details

### Workspaces and static exports

| npm workspace | Role | Committed export | Installed wheel path |
| --- | --- | --- | --- |
| `viewer/design` | [Design viewer](/appendix/reference/design-viewer) Next app | `viewer/design/out` | `ekatlas/viewer_dist` |
| `viewer/console` | [Iteration console](/appendix/reference/iteration-console) Next app, with base path `/console` | `viewer/console/out` | `ekatlas/console_dist` |
| `viewer/shared` | `@ekatlas/design`: shared tokens, theme names and UI primitives | — | — |

The Python host uses the packaged exports in an installed wheel or the
committed exports in a source checkout. Static serving requires no Node or Next
process.

### Develop against a project

Install dependencies from the framework checkout's `viewer/` directory:

```console
cd viewer
npm ci
```

Use a `ekatlas` installation backed by that source checkout. Run
`ekatlas console --dev --project /path/to/project --port 9000` to develop both
apps, or `ekatlas view --dev --snapshot /path/to/workflow_plan.json` for the design
viewer alone. `ekatlas up --dev` starts both apps and opens both pages. The Next dev
servers provide hot reload behind the Python reverse proxy. Open the address
printed by `ekatlas`: it is the browser's origin and serves the snapshot and, for
the shared host, the project API. Dev mode needs Node and the npm dependencies
but does not require a wheel or a static build.

The shipped commands run from the framework checkout root:

| Key in the framework `.env` | Default command |
| --- | --- |
| `EKATLAS_DEV_VIEWER` | `node scripts/dev-server.mjs viewer/design` |
| `EKATLAS_DEV_CONSOLE` | `node scripts/dev-server.mjs viewer/console` |

Set either key in that `.env` to override its command. Each command must print
its loopback HTTP port as an integer on the first output line and serve its app
on `127.0.0.1`, at `/` for the viewer or `/console/` for the console. The
shipped commands share one dev server per app across the checkout's `ekatlas`
sessions. Each app stops when its last session releases the server.

### Rebuild and verify

After `npm ci`, run these commands from `viewer/` for the affected workspaces.
Changes to `@ekatlas/design` affect both apps.

```console
npm test --workspace design
npm exec --workspace design -- tsc --noEmit
npm exec --workspace console -- tsc --noEmit
npm run build:static --workspace design
npm run build:static --workspace console
```

The design viewer test script runs the theme and architecture checks and the
Vitest suite. Serve the rebuilt exports with `ekatlas up` without `--dev` and
verify that `/` loads the project's design and `/console/` loads its ledger.
Commit each affected `out/` export with its source changes.

### Publish a static site

`ekatlas export` writes the design viewer at `/` and, with `--console`, the
iteration console at `/console/`, with the project's snapshot and ledger
responses beside them. The output is a plain folder:

| Path | Contents |
| --- | --- |
| `index.html`, `_next/`, `tutorial/` | the design viewer |
| `snapshot.json` | the project snapshot the viewer loads |
| `console/` | the iteration console, when `--console` is passed |
| `console/api/relations.json`, `config.json`, `revisions.json`, `revisions/<id>.json` | the console's ledger responses |
| `.nojekyll` | keeps GitHub Pages from dropping `_next/` |

```console
ekatlas export --project my-project --console --base-path /my-repo --output dist
```

Serve it over HTTP (GitHub Pages, or `python -m http.server --directory dist`).
For a GitHub Pages project site, pass `--base-path /<repo>` — or `--base-path
auto` under `GITHUB_REPOSITORY` — and publish the folder to the `gh-pages`
branch or a `/docs` directory; the same folder then works at
`https://<user>.github.io/<repo>/`. `--base-path` prefixes the viewer's
`/_next/` and `/tutorial/` URLs and the console's `/console/_next/` URLs.

The viewer tries `snapshot.json` beside the page before `/snapshot`, so the
exported page loads without a query string. A static console is a snapshot of
the ledger at export time: later findings, proposals and revisions appear only
after another `ekatlas export`. The live `ekatlas console` reads the ledger on
every request.

### Package a wheel

From the framework root, `uv build --wheel` packages both committed exports by
default. Each export must contain `index.html`. The wheel excludes the exports'
`data/` directories; the host supplies project data at runtime.
Editable installs use the checkout's exports.

To rebuild during wheel packaging, set the build flag for each app to rebuild:

```console
EKATLAS_BUILD_VIEWER=1 EKATLAS_BUILD_CONSOLE=1 uv build --wheel
```

| Environment variable | Effect |
| --- | --- |
| `EKATLAS_BUILD_VIEWER=1` | Rebuild the design viewer before packaging. |
| `EKATLAS_BUILD_CONSOLE=1` | Rebuild the iteration console before packaging. |
| `EKATLAS_SKIP_VIEWER_BUILD=1` | Package the existing design viewer export even if a rebuild was requested. |
| `EKATLAS_SKIP_CONSOLE_BUILD=1` | Package the existing iteration console export even if a rebuild was requested. |
| `EKATLAS_SKIP_VIEWER_INSTALL=1` | Skip `npm ci` during a rebuild and reuse the installed workspace dependencies. |
| `EKATLAS_NPM=/path/to/npm` | Select the npm executable for a rebuild; defaults to `npm` on `PATH`. |

When a rebuild is requested, the build hook installs dependencies once at
`viewer/` unless installation is skipped, then replaces the selected exports
using their `build:static` scripts. Node and npm are needed only for the rebuild.
