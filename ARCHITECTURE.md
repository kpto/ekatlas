# Architecture & Contributor Guide

Technical layout, authoring types, extension surfaces, and verification commands for **Easpel Knowledge Atlas (`ekatlas`)**. See [README.md](README.md) for the core philosophy and quickstart, and [ekatlas/PHILOSOPHY.md](ekatlas/PHILOSOPHY.md) for the six enforced design principles.

## Package Groups

The framework separates the domain-agnostic **Easpel** toolchain vocabulary (`language`, `declaration`, `symbol`, `linker`, `planner`, `workflow plan`, `runtime`, `executor`, `resource`, `toolchain`) from the **distribution** domain vocabulary (`graph`, `blueprint`, `node`, `edge`, `binding`, `source relation`, `derived relation`, `asset`, `core`, `meta-graph`, `Neo4j`, `DuckDB`, `Python`).

| Group | Responsibility |
| --- | --- |
| `kernel/` | Domain-agnostic toolchain: language, declaration, symbol, linker, planner, executor, resource, runtime, workflow plan, and canonical types |
| `distribution/languages/` | The annotations, expressions, meaning, asset, data, topology, binding, and graph languages |
| `distribution/interpreter/` | `GraphBlueprint`, `BlueprintLinker`, and `create_blueprint` |
| `distribution/modules/` | Feature packages: core, deduplication, merging, conflict validation, file, meta-graph, Neo4j, DuckDB, Python, and runtime resources |
| `distribution/implementations.py` | Language and linker implementations composed by `api.py` |
| `generation/` | Edit-time code generation |
| `api.py` | The composition root: `default_toolchain`, `DEFAULT_TOOLCHAIN`, `create_blueprint`, `compile`, and `execute` |
| `cli/` | The `ekatlas` entry point |

- `ekatlas` (`ekatlas/__init__.py`) lazily re-exports the public authoring vocabulary and canonical types in `kernel/model/public/types`.
- `create_blueprint`, `compile`, and `execute` are the Python entry points for tests and embedding.
- A project states its composition in `manifest.py` as declarative `Blueprint` and `Workflow` values; importing `manifest.py` builds nothing, and the CLI discovers them by type.

### Visibility Zones

Every framework leaf uses the zones it needs from the `model/` + `service/` layout:

```text
pkg/
  __init__.py          docstring, imports, and __all__ only
  model/
    public/            authoring models, returned values, public DTOs
    internal/          cross-package data: dto/, model/
    _private/          private plans, render models, SQL types
  service/
    public/            authoring methods; thin wrappers
    internal/          service interfaces, codec/assembly wrappers, adapters/
    _private/          codecs, transcription, rendering, validation, assembly,
                       planning, engines, runtime
```

## Extension Is Expected

The default distribution is one composition of Easpel, not the framework's boundary. A project extends the composition before changing Easpel:

- **Value operation**: an `OperationSpec` plus a typed `Operation` handle in `expression/`, paired with an engine emitter in `modules/`; the expressions language is composed with the operation set in `manifest.py`.
- **Relation operation**: a `RelationOperationSpec` plus a `RelationOperation` and a `RowSourceEmitter` in `modules/`; its output is plan-local until a `Stage` or `DerivedRelation` publishes it with a matching grain.
- **Source adapter**: a source planner and executor in `modules/`; it decodes and preserves the source schema, null assumptions, grain, and identity without filtering, joining, or mapping identifiers.
- **Planner and executor module**: a new pass over records or a new target/artifact, composed in `manifest.py`.

The six Easpel protocols — `Language`, `Linker`, `Planner`, `StepExecutor`, `ResourceProvider`, and `Runtime` — support building an entirely different composition. Exact extension surfaces are documented in [docs/content/appendix/reference/extension.md](docs/content/appendix/reference/extension.md). The conformance example under `templates/fixture/` carries a runnable value operation, input adapter, and relation operation.

## Authoring Model

- `Selection[T]` is the single authoring type; `NullableSelection[T]` is the alias `Selection[Nullable[T]]`. The compiler expression tree is private.
- A `Field[T]` declares a value type, never `T | None`. `SourceRelation` and `Struct` reads yield `NullableSelection[T]`; `DerivedRelation` and `ComputedStruct` reads yield the type of their `computed_field` selection. Nested array-item nullability stays in the value type.
- `SourceRelation` and `DerivedRelation` are published row-source providers (`SourceRelation.row_source()` / `DerivedRelation.row_source()`). A derived relation is pinned with `DerivedRelation(source)`, and a `Stage(source)` is its private sub-relation.
- `field()` declares a source member and `computed_field(selection)` declares a computed member. Binding lambdas receive a typed row proxy.
- `alter_rows()` is the one-shot row-effect gate; it exposes only `drop_null`, `drop_if`, and `expand` where valid. `lookup`, `zip`, `at`, `slice`, `extract`, and present value operations are selection methods.
- A language reports authoring references with `get_references` and transcribes one declaration at a time with `transcribe`; the linker resolves the closure before transcription.

## Source Data & Code Generation

- An **asset** is one logical unit of source data, such as a package. One asset may back many source relations; a `SourceRelation[Asset]` carries that identity as an `AssetRef`.
- `AssetOptions` carries `website`, optional `layout`, `meaning`, and `governance`. `AssetLayout` is optional descriptive metadata (`kind`, `locator`, `format`, `selector`, `partition_by`, `members`, `properties`); it is not an access contract.
- `DuckDbSourcePlanner` is the generic module planner for `parquet`, `json`, and `csv` assets. There is no adapter concept or adapter registry in the toolchain; another format is another ordinary module planner.
- `@asset_generation(AssetGenerationOptions(...))` is an inert edit-time decorator on an asset. Code generation is not part of `AssetOptions`, `AssetDTO`, or the blueprint, and there are no source binding values.
- `ekatlas generate` observes a source and renders declarations. Observation is provenance: a generated source-backed field renders `Field[T]` and never adds absence to the declaration.

## CLI, Execution & Iteration Surfaces

- `ekatlas blueprint --project <dir>` and `ekatlas workflow --project <dir>` emit the compiled blueprint and `WorkflowPlan` documents (`--output <path>` writes a file).
- `ekatlas run --project <dir>` shows a live progress display on stderr in an interactive terminal while keeping the JSON report on stdout (`--no-monitor` suppresses the display; `--monitor` forces it).
- `ekatlas finding`, `proposal`, `revision`, and `evaluation` append and read typed events under `journal/events/` (every command takes `--project` and `--json`). Revisions name the proposals they implement; proposals name the revision they are based on; every link points to an earlier event.
- `ekatlas console` serves the Iteration Console at `/console/` and the Design Viewer at `/`; `ekatlas up` starts the same host and opens both pages; `ekatlas view` serves the Design Viewer alone for a plan, blueprint, or snapshot.

Reference pages: [CLI](docs/content/appendix/reference/cli.md), [Iteration ledger](docs/content/appendix/reference/iteration.md), [Design viewer](docs/content/appendix/reference/design-viewer.md), [Iteration console](docs/content/appendix/reference/iteration-console.md), and [OpenCode plugin](docs/content/appendix/reference/opencode-plugin.md).

## Documentation

The Quartz knowledge base lives under `docs/`:

- Entry points: [docs/content/index.md](docs/content/index.md) and [docs/content/book/index.md](docs/content/book/index.md)
- Appendices: [docs/content/appendix/index.md](docs/content/appendix/index.md)
- Kernel extension & default composition: [docs/content/appendix/kernel/index.md](docs/content/appendix/kernel/index.md) and [docs/content/appendix/framework/index.md](docs/content/appendix/framework/index.md)
- Developer docs & system map: [docs/content/appendix/developer/index.md](docs/content/appendix/developer/index.md) and [docs/content/appendix/developer/system-design.md](docs/content/appendix/developer/system-design.md)
- Design limits & open questions: [docs/content/appendix/review/limits.md](docs/content/appendix/review/limits.md) and [docs/content/appendix/review/open-spec-questions.md](docs/content/appendix/review/open-spec-questions.md)

Build and serve locally from `docs/`:

```console
./docs/check.sh      # structure, links, specs, and generated blocks
./docs/build.sh      # static site output in docs/public/
./docs/verify.sh     # diagrams, generation, check, and build
```

## Verification

```console
uv run pytest -q
uv run pyright
./docs/check.sh && ./docs/build.sh
```

See [Verification](docs/content/appendix/review/verification.md) for dated verification records and source commits. The framework is experimental; these documents describe the design in this checkout rather than a compatibility promise.
