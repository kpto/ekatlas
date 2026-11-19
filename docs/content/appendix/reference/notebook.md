---
title: Iteration records and console
summary: The kbs iteration nouns for findings, proposals, revisions and evaluations, and the console that serves the design viewer on the same origin.
section: reference
perspective: reference
order: 181
status: normative
verified: 2026-11-18
sources:
  - kg_build_system/notebook/cli.py
  - kg_build_system/notebook/config.py
  - kg_build_system/notebook/relations.py
  - kg_build_system/notebook/console.py
  - viewer/console/app/page.tsx
---

> [!lede]
> `kbs` records the project's findings, proposals, revisions and evaluations as
> noun groups with verb subcommands. It is not the graph language and it is not
> the design viewer. `kbs console` serves the console at
> `/console/` and the design viewer at `/` on one origin; the Viewer tab frames
> the static viewer, and a revision is read from a snapshot URL.

## Surface

| Command | Job |
| --- | --- |
| `kbs init` | Create an empty project and its records; `--fixture` copies the conformance example. |
| `kbs finding add` / `list` | Append or read findings. |
| `kbs finding accept` / `reject` / `close` | Resolve a finding. |
| `kbs proposal create` / `list` | Record or read a proposal. |
| `kbs proposal accept` / `reject` / `close` | Resolve a proposal. |
| `kbs revision record` / `list` | Record or list revision pins. |
| `kbs revision compare --before … --after …` | Compare two revisions. |
| `kbs evaluation run [--quick\|--full]` | Run the project's evaluation command. |
| `kbs console` | Serve the console at `/console/`, the design viewer at `/` and the API on one available port. `--dev` starts the shipped source commands, or their `.env` overrides, and proxies them. It opens `/console/` unless `--no-open` is passed. |

Every iteration command takes `--project <dir>` (default `.`) and `--json`.
Human output is key/value text; `--json` prints the same result as JSON. A
failed command writes `error: …` to stderr and exits non-zero.

The records live in `notebook/records/`: revisions, findings, proposals,
documents and captured views. The package owns `records/`; the project
owns `notebook/ops/` and `notebook/eval/`.

## The catalog

The catalog has seven kinds:

```text
revision -> evaluation_run -> result -> finding -> change_design -> revision
```

An evaluation protocol describes a mode; a proposal is advice until it is
accepted.

A finding states an observation, its evidence and the decision it motivates. A
proposal is advice, not a decision; accepting it makes it available as a change
design. A revision records the manifest, revision fingerprint, build counts and
evaluation summary, and names the design that produced it. Events form a chain
through `prev`; captured views are attached to a revision by the snapshot
sidecar.

## Details

The console and the design viewer share one origin, not one application:

- `kbs console` serves the console Next export at `/console/`, the design viewer
  export at `/`, and the API at `/console/api/` and `/api/`. It binds an
  available port and prints the `/console/` URL.
- The Viewer tab frames `/`; the viewer reads the current snapshot from
  `/snapshot`. A revision tab appends its snapshot URL, so the viewer keeps its
  own rendering, selection and document model without a message bridge.
- `kbs view` remains the standalone design viewer for a workflow plan or
  snapshot. It serves the same design viewer export.
- The console owns the relational catalog, revision timeline and subject lookup.
  The design viewer remains the place where a graph is read.
- The console UI is the `viewer/console` Next app; it consumes the shared
  `@kbs/design` tokens and primitives from `viewer/shared/`. There are no copied
  console assets in the Python package.

A project command is a JSON contract: it runs from the project root with the
workspace on `PYTHONPATH`, and it prints one JSON object. A missing command
returns `ok: false` with the reason, so the console can render it instead of
failing the page.

The `kg_build_system.notebook` package has no runtime dependency on the graph
language or the viewer implementation. It can read a compiled blueprint, workflow
plan or viewer snapshot without importing the design system.
