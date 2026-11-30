---
title: CLI
summary: The console commands for checking, building, compiling, running, generating and viewing a project, and their flags and exit codes.
section: reference
order: 20
status: normative
verified: 2026-11-19
sources:
  - pyproject.toml
  - ekatlas/cli/service/_private/main.py
  - ekatlas/cli/service/_private/init.py
  - ekatlas/cli/service/_private/manifest_command.py
  - ekatlas/cli/service/_private/view.py
subject: generation
perspective: reference
---

<!-- BEGIN GENERATED:views -->
<div class="kb-views"><span class="kb-views-subject">Source generation and CLI</span><a href="/appendix/subjects/generation">Overview</a><a href="/book/part-2/09-generation">Guide</a><a href="/appendix/spec/generation">Spec</a><a href="/appendix/reference/api">API</a><a href="/appendix/philosophy/explainability-is-authored">Philosophy</a><a href="/appendix/review/limits">Review</a></div>
<!-- END GENERATED:views -->

## Surface

`ekatlas` is the console entry point for a project. It finds the manifest's
`Blueprint` and `Workflow` values by type; importing the manifest builds nothing.
`compile` and `execute` remain available as Python calls.

| Command | Job |
| --- | --- |
| `ekatlas onboard [workspace] [--project-dir DIR] [--apply] [--no-sync]` | Inspect a workspace and print an approval plan (dry-run by default), or with `--apply`, scaffold `<project-dir>/`, sync `.venv`, and write local `opencode.json` for OpenCode without modifying global config or existing files. |
| `ekatlas init [PATH] [--fixture]` | Write an empty project (or the conformance example with `--fixture`) into an empty directory, point its `pyproject.toml` at the framework, and create the iteration ledger. Refuses a non-empty directory unless `--force` is passed. |
| `ekatlas check --project PATH` | Read the blueprint and print the authored semantic argument: graph purpose, records, relations, bindings and review notes. It is a reading report, not a proof; the project's tests remain the gate. |
| `ekatlas blueprint --project PATH [--output PATH]` | Build and print, or write, the blueprint document. |
| `ekatlas workflow --project PATH [--output PATH]` | Compile and print, or write, the workflow-plan document. |
| `ekatlas run --project PATH [--output-directory PATH]` | Compile and execute; exit `0` when the report succeeds and `1` otherwise. |
| `ekatlas generate ...` | Generate or check edit-time declaration products. |
| `ekatlas view ...` | Serve the bundled design viewer for a plan, blueprint or snapshot. |
| `ekatlas console ...` | Serve the iteration console and design viewer on one host and open the console. |
| `ekatlas up ...` | Serve the same host as `ekatlas console` and open both pages. |
| `ekatlas export ...` | Write the design viewer and, with `--console`, the iteration console as a static site for hosting at a URL path. |

The iteration nouns (`finding`, `proposal`, `revision`, `evaluation`) and the
console are a separate surface: [Iteration ledger](/appendix/reference/iteration).

## `ekatlas onboard`

```console
uvx --from git+https://github.com/kpto/ekatlas.git ekatlas onboard
ekatlas onboard [workspace] [--project-dir DIR] [--apply] [--no-sync]
```

| Flag | Effect |
| --- | --- |
| `workspace` | Target workspace directory; defaults to the current working directory. |
| `--project-dir DIR` | Subdirectory for the scaffolded project; defaults to `graph`. |
| `--apply` | Execute the plan: scaffold `<project-dir>/`, create `<project-dir>/.venv` via `uv sync` (unless `--no-sync` is passed), and write local `opencode.json` with plugin registration and edit-deny permissions. |
| `--no-sync` | With `--apply`, skip `uv sync` when creating the scaffold. |

## `ekatlas generate`

```console
ekatlas generate --project .
ekatlas generate --project . --check
ekatlas generate --project . --regenerate
ekatlas generate --project . --check --regenerate
ekatlas generate --project . --watch --debounce 500
```

| Flag | Effect |
| --- | --- |
| `--project PATH` | Project directory to scan or watch; defaults to the current directory. |
| `--check` | Compare products with requests and ownership records without writing. Does not re-observe sources. |
| `--regenerate` | Re-observe every source and regenerate every product, including products that are current. |
| `--watch` | Run one pass, then watch project files and regenerate on declaration changes. |
| `--debounce MS` | Watch debounce in milliseconds; defaults to `300` and must be greater than zero when watching. |

| Exit code | Meaning |
| --- | --- |
| `0` | `CURRENT` or `CHANGED`; also a watch or view session stopped with Ctrl+C. |
| `1` | `STALE` or a generation failure. |
| `2` | Usage error, including a refused flag combination. |

## `ekatlas view`

`ekatlas view` opens the design viewer at `/` and serves one project artifact at
`/snapshot`.

| Flag | Effect |
| --- | --- |
| `--snapshot PATH` | Workflow plan, blueprint, viewer snapshot or gzip of one. Defaults to a search starting with `build/workflow_plan.json` in the working directory. Fails when there is no readable snapshot. |
| `--title TEXT` | Display title for a bare workflow plan or blueprint. |
| `--host ADDRESS` | Bind address; defaults to `127.0.0.1`. |
| `--port PORT` | Bind to the given port. Defaults to the first free port from `8001` in static mode, or from `8000` with `--dev`. |
| `--dev` | Run the viewer source dev server behind ekatlas instead of the static export. |
| `--no-open` | Do not open a browser. |
| `-h`, `--help` | Print command help and exit. |

## `ekatlas console` and `ekatlas up`

Both serve the iteration console at `/console/` and the design viewer at `/`.
`ekatlas console` opens only the console; `ekatlas up` opens both pages.

| Flag | Effect |
| --- | --- |
| `--project PATH` | Project directory; defaults to `.`. |
| `--snapshot PATH` | Workflow plan, blueprint, viewer snapshot or gzip of one. Defaults to a search starting with the project's `build/workflow_plan.json`. Serves an empty snapshot if none can be read. |
| `--host ADDRESS` | Bind address; defaults to `127.0.0.1`. |
| `--port PORT` | Bind to the given port. Defaults to the first free port from `8000`. |
| `--dev` | Run both source dev servers behind ekatlas instead of serving the static exports. |
| `--no-open` | Do not open a browser. |
| `-h`, `--help` | Print command help and exit. |

See [Serving and developing the viewers](/appendix/reference/serving-viewers)
for snapshot lookup order, dev setup, and building and packaging both apps.

`compile` and `execute` are Python calls, not console commands. Use `compile` to turn a blueprint into a plan and `execute` to run it; the calls are listed on [API surface](/appendix/reference/api) and walked through on [Generation](/book/part-2/09-generation).

## `ekatlas export`

Writes a static site: the design viewer at `/` and, with `--console`, the
iteration console at `/console/`. The project's snapshot and — for the console —
its ledger responses are written beside the export, so the folder is hostable
without Python.

| Flag | Effect |
| --- | --- |
| `--project PATH` | Project directory; defaults to `.`. |
| `--snapshot PATH` | Workflow plan, blueprint, viewer snapshot or gzip of one. Defaults to a search starting with the project's `build/workflow_plan.json`; writes an empty snapshot if none can be read. |
| `--output DIR` | Output directory; defaults to `<project>/exports/site`. |
| `--console` | Also write the console and its ledger data: `relations.json`, `config.json`, `revisions.json`, and one `revisions/<id>.json` per object. |
| `--base-path PATH` | URL path prefix the site is served under, for example `/my-repo`; `auto` reads `GITHUB_REPOSITORY`. Defaults to the root. |
| `--force` | Replace a non-empty output directory. |
| `--json` | Print a JSON result instead of a summary. |
| `-h`, `--help` | Print command help and exit. |

The output contains `index.html`, `snapshot.json`, `.nojekyll` and, with
`--console`, a `console/` tree. `--base-path` prefixes the viewer's `/_next/`
and `/tutorial/` URLs and the console's `/console/_next/` URLs, so one folder
works at `/repo/` on a GitHub Pages project site. The viewer tries
`snapshot.json` beside the page before `/snapshot`, so the exported page loads
without a query string. A static console is a snapshot of the ledger at export
time; re-export to publish later events.

See [Publish a static site](/appendix/reference/serving-viewers#publish-a-static-site).

## Details

`ekatlas onboard` inspects a workspace without writing anything by default and
prints the approval plan (`<project-dir>/` scaffold, `<project-dir>/.venv`,
local `opencode.json`, and keeping existing files untouched). Passing `--apply`
executes that plan without modifying global OpenCode configuration: it creates
the scaffold, runs `uv sync` unless `--no-sync` is passed, and registers the
bundled plugin and read-only output permissions in workspace `opencode.json`.
Once applied, `/ekatlas_init` detects the fresh unanswered `START-HERE.md` and
continues straight into authoring.

`ekatlas generate` runs one desired-state pass over every discovered request. It writes declaration source; it does not read graph data, compile a plan or execute a build. The project layout it scans is described on [Project](/book/part-1/03-a-project).

`--check` performs the full comparison without mutation. It exits `0` for `CURRENT` and `CHANGED`, and `1` for `STALE` or a generation failure. `--check` alone does not observe sources, so a changed source schema is not visible to it.

`--regenerate` forces every provider to observe its source again before the pass. Alone, it rewrites products. Combined with `--check`, it reports source-schema drift as `STALE` without writing.

`--watch` runs one complete pass, then watches project files and regenerates on declaration changes. It cannot be combined with `--check` or `--regenerate`; the source refuses both combinations:

```text
--watch and --check cannot be combined
--regenerate is a single re-observation pass and cannot be combined with --watch
```

The command writes log lines to standard output with a timestamp, level and message. A failed single pass logs the generation error and returns `1`; a failed initial watch pass is logged before the watcher starts. A watch session catches Ctrl+C and returns `0`; an invalid edit during a watched pass is logged without stopping the watcher.

`ekatlas run` compiles and executes the workflow declared in the project manifest. See [Executing and publishing](/book/part-3/03-execution-and-outputs) for graph outputs and [Generating declarations](/book/part-2/09-generation) for the separate edit-time command.
