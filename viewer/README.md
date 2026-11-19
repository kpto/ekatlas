# Viewer workspace

The design viewer and its shared design language:

```text
shared/    @kbs/design: tokens, theme names and primitives
design/    the knowledge graph design viewer
```

Install once from this directory:

```console
cd viewer
npm ci
```

## Committed static build

The static export under `design/out` is committed, so a clone can run
`kbs view` without Node. A wheel packages that export by default and also needs
no Node. Rebuild it and commit the result after changing the viewer; set
`KBS_BUILD_VIEWER=1` to rebuild during a wheel build.

## Dev mode

```console
kbs console --dev --project /path/to/project --port 9000
```

Starts `viewer/design` and `viewer/console` with hot reload and serves both
through the kbs proxy at one origin: the viewer at `/`, the console at
`/console/`, and the ledger API and snapshot from kbs. `kbs` remains the public
origin. One dev server per app is shared by the checkout's sessions and stops
when the last session ends; `KBS_DEV_VIEWER` and `KBS_DEV_CONSOLE` in the
framework `.env` override the shipped commands.

## Build and serve

Build the static export:

```console
npm run build:static --workspace design
```

Serve one project artifact with the Python host:

```console
kbs view --snapshot build/workflow_plan.json
```

`kbs view` serves the design viewer and its snapshot. Node is not required at
runtime.
