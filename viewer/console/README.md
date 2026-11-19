# Console

The console Next app. It renders the project catalog and the iteration graph,
and talks to the Python console API, which reads the iteration ledger. The
console opens on Iteration; there is no viewer tab. The same host still serves
the design viewer as a separate page at `/`.
The Iteration tab is the revision lineage: `/console/api/revisions` supplies one
card per build with the events it consumed collapsed into counted lines, and
`?focus=<id>` supplies one build's dependency diff. ELK lays out both graphs;
the latest build is highlighted, a card opens a universal structured detail,
and a revision opens its focused diff. The catalog's cards
link through the ledger's typed links; there are no captured revision views.

## Dev mode

```console
kbs console --dev --project /path/to/project --port 9000
```

Starts this app and the design viewer with hot reload behind the kbs proxy; the
console API and snapshot stay on the Python host.

## Build and serve

The console is a static Next export with `basePath=/console`:

```console
cd viewer
npm ci
npm run build:static --workspace console
```

Serve it with the Python host:

```console
kbs up --project /path/to/project
```

`kbs up` serves the console at `/console/`, the design viewer as a separate page
at `/` and the API at `/console/api/`, and opens both pages. `kbs console` serves
the same host but opens only the console. The console has no viewer tab; it opens
on Iteration. Node is not required at runtime.

## Scope

- the shell and tab rail;
- the Iteration tab: the revision lineage and a focused dependency diff, with a
  structured detail for every card;
- Revisions, Eval designs, Eval runs, Findings and Proposals catalog tabs, with
  linked navigation; every card title opens the universal structured detail;
- the shared `@kbs/design` tokens and primitives.

The console identity lives at the bottom of the rail, not in a top banner.
