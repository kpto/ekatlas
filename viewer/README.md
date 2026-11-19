# Viewer workspace

Two Next apps share one design language:

```text
shared/    @kbs/design: tokens, theme names and primitives
design/    the knowledge graph design viewer
console/   the project notebook console
```

Install once from this directory:

```console
cd viewer
npm ci
```

## Source checkout without a wheel

A source checkout needs no wheel and no static build:

```console
cd viewer && npm ci
cd .. && kbs view --dev
```

`kbs view --dev` uses the shipped `scripts/dev-server.mjs viewer/design`
command. The framework `.env` is optional: it overrides the shipped viewer and
console commands when present. `kbs console --dev` starts both the viewer and
the console.

## Committed static build

The static exports under `design/out` and `console/out` are committed, so a
clone can run `kbs view` or `kbs console` without Node. A wheel packages those
exports by default and also needs no Node. Rebuild both and commit the result
after changing the viewer; set `KBS_BUILD_VIEWER=1` and
`KBS_BUILD_CONSOLE=1` to rebuild during a wheel build.

## Build and serve

Build both static exports:

```console
npm run build:static --workspace design
npm run build:static --workspace console
```

Serve a project with the Python host:

```console
kbs console --project /path/to/project
```

`kbs console` serves the console at `/console/`, the design viewer at `/` and the
API at `/console/api/`. `kbs view` serves the standalone design viewer and its
snapshot. Node is not required at runtime.

## Dev mode

`kbs view --dev` and `kbs console --dev` use the shipped source commands. The
untracked framework-repo `.env` is optional and overrides them:

```dotenv
KBS_DEV_VIEWER="node scripts/dev-server.mjs viewer/design"
KBS_DEV_CONSOLE="node scripts/dev-server.mjs viewer/console"
```

Each command runs from the framework repository root (the `.env` directory when
present) and must print its port as the first line. `kbs` reads that port, waits for the server, and serves the snapshot and
API itself. The proxy binds `127.0.0.1:8000`, or the next free port in
`8001–8010`. HTTP and the Next HMR WebSocket are proxied.

One dev server runs per app and is shared by every `kbs` session in the
checkout. The first session starts it; later sessions print the same port. When
the last session exits, the shared server stops.

`kbs console --dev` needs both the viewer and console upstreams before it binds
its proxy. The viewer runs Turbopack and the console runs webpack, which keeps
both inside a normal inotify budget. If either still reports
`OS file watch limit reached`, raise the budget
(`sudo sysctl -w fs.inotify.max_user_watches=524288`) and retry. Stop a
shared server manually with:

```console
node scripts/dev-server.mjs stop viewer/design
node scripts/dev-server.mjs stop
```
