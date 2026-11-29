# Easpel Knowledge Atlas

Declarative, typed, reproducible knowledge-graph builds.

The framework turns typed Python declarations into an inspectable knowledge
graph. It compiles declarations into a `WorkflowPlan`, executes the plan and
publishes the graph with the meaning declared for it.

## Start a project

`ekatlas init <dir>` writes an empty project: the declaration tree, one graph
declaration with a placeholder purpose, an unanswered `START-HERE.md` design
record, the philosophy gate and the ledger. The first `uv run pytest` fails two
tests until the design record and the graph purpose are answered; that failure is
the first task. `ekatlas init --fixture <dir>` writes the conformance example: a
complete small project that builds and passes its tests.

`templates/project/` is the empty template; `templates/fixture/` is the
conformance example. A project states its composition in `manifest.py` as
declarative `Blueprint` and `Workflow` values; importing it builds nothing. The
CLI finds them by type:

```console
ekatlas init my-project
cd my-project
uv run pytest                           # red until START-HERE.md is answered
uv run ekatlas blueprint --project project
uv run ekatlas workflow --project project
uv run ekatlas run --project project
```

On an interactive terminal `ekatlas run` shows a live progress display on stderr;
the JSON report stays on stdout. `--no-monitor` suppresses the display and
`--monitor` forces it in a non-interactive shell.

`create_blueprint`, `compile` and `execute` remain the Python entry points for
tests and embedding.

## Package groups

| Group | Responsibility |
| --- | --- |
| `kernel/` | domain-agnostic toolchain: language, declaration, symbol, linker, planner, executor, resource, runtime, workflow plan and canonical types |
| `distribution/languages/` | the annotations, expressions, meaning, asset, data, topology, binding and graph languages |
| `distribution/interpreter/` | `GraphBlueprint`, `BlueprintLinker` and `create_blueprint` |
| `distribution/modules/` | feature packages: core, deduplication, merging, conflict validation, file, meta-graph, Neo4j, DuckDB, Python and runtime resources |
| `distribution/implementations.py` | language and linker implementations composed by `api.py` |
| `generation/` | edit-time code generation |
| `api.py` | the composition root: `default_toolchain`, `DEFAULT_TOOLCHAIN`, `create_blueprint`, `compile` and `execute` |
| `cli/` | the `ekatlas` entry point |

`ekatlas` re-exports the authoring vocabulary for the canonical types in
`kernel/model/public/types`.

The Easpel vocabulary is toolchain vocabulary: language, declaration, symbol,
linker, planner, workflow plan, runtime, executor, resource and toolchain. The
distribution vocabulary is domain vocabulary: graph, blueprint, node, edge,
binding, source relation, derived relation, asset, core, meta-graph, Neo4j, DuckDB and Python.

Every framework leaf uses the zones it needs from the model/service layout:

```text
pkg/
  __init__.py          docstring, imports and __all__ only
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

## Extension is expected

The default distribution is one composition of Easpel, not the framework's
boundary. A project extends it before it changes Easpel:

- **Value operation**: an `OperationSpec` plus a typed `Operation` handle in
  `expression/`; an engine emitter in `modules/`; the expressions language is
  composed with the operation set in `manifest.py`.
- **Relation operation**: a `RelationOperationSpec` plus a `RelationOperation`
  and a `RowSourceEmitter` in `modules/`; its output is plan-local until a
  `Stage`/`DerivedRelation` publishes it with a matching grain.
- **Source adapter**: a source planner and executor in `modules/`; it decodes
  and preserves the source schema, null assumptions, grain and identity.
- **Planner and executor module**: a new pass over records or a new artifact,
  composed in `manifest.py`.

The six Easpel protocols — `Language`, `Linker`, `Planner`, `StepExecutor`,
`ResourceProvider` and `Runtime` — are for a different composition. The exact
surfaces are in
[docs/content/appendix/reference/extension.md](docs/content/appendix/reference/extension.md).
The conformance example under `templates/fixture/` carries a runnable value
operation, input adapter and relation operation.

## Iteration ledger

The project's records are an append-only ledger of typed events under
`journal/events/`. `ekatlas init` creates it; the iteration nouns append and read
it:

```console
uv run ekatlas finding add --observation "One site is hot."
uv run ekatlas proposal create --subject edge:associated_with --rationale "Add a frame."
uv run ekatlas revision record --based-proposal P-1 --message "First revision"
uv run ekatlas evaluation run --revision B-1
```

Every command takes `--project` (default `.`) and `--json`. A revision names the
proposals it implements, a proposal names the revision it is based on, and every
link points at an earlier event. `ekatlas console` serves the console at `/console/`
and the design viewer at `/`; `ekatlas view` serves the viewer alone for a plan,
blueprint or snapshot, and `ekatlas up` starts the console host and opens both
pages.

See [Iteration ledger](docs/content/appendix/reference/iteration.md).

See the [design viewer](docs/content/appendix/reference/design-viewer.md),
[iteration console](docs/content/appendix/reference/iteration-console.md), and
[OpenCode plugin](docs/content/appendix/reference/opencode-plugin.md) references
for their workflows and options.

## Authoring model

- `Selection[T]` is the single authoring type; `NullableSelection[T]` is the
  alias `Selection[Nullable[T]]`. The compiler expression tree is private.
- A `Field[T]` declares a value type, never `T | None`. `SourceRelation` and
  `Struct` reads yield `NullableSelection[T]`; `DerivedRelation` and
  `ComputedStruct` reads yield the type of their `computed_field` selection.
  Nested array-item nullability stays in the value type.
- `SourceRelation` and `DerivedRelation` are published row-source providers. Use
  `SourceRelation.row_source()` / `DerivedRelation.row_source()`; a derived
  relation is pinned with `DerivedRelation(source)`, and a `Stage(source)` is its
  private sub-relation.
- `field()` declares a source member and `computed_field(selection)` a computed
  member. Binding lambdas receive a typed row proxy.
- `alter_rows()` is the one-shot row-effect gate; it exposes only `drop_null`,
  `drop_if` and `expand` where they are valid. `lookup`, `zip`, `at`, `slice`,
  `extract` and the present value operations are selection methods.
- A language reports authoring references with `get_references` and transcribes
  one declaration at a time with `transcribe`; the linker resolves the closure
  before transcription.

## Source data

- An **asset** is one logical unit of source data, like a package. One asset may
  back many source relations. A source relation names its asset with
  `SourceRelation[Asset]`; the relation carries that identity as an `AssetRef`.
- `AssetOptions` carries `website`, optional `layout`, `meaning` and
  `governance`. `AssetLayout` is optional descriptive metadata: `kind`,
  `locator`, `format`, `selector`, `partition_by`, `members` and `properties`.
  It is not an access contract.
- `DuckDbSourcePlanner` is the generic module planner for `parquet`, `json` and
  `csv` assets. There is no adapter concept in the toolchain and no adapter
  registry; another format is another ordinary module planner.
- `@asset_generation(AssetGenerationOptions(...))` is an inert edit-time decorator
  on an asset. Code generation is not part of `AssetOptions`, `AssetDTO` or the
  blueprint, and there are no source binding values.
- Generation observes a source and renders declarations. Observation is
  provenance: a generated source-backed field renders `Field[T]` and never adds
  absence to the declaration.

## Documentation

- The book starts at `docs/content/index.md` and `docs/content/book/index.md`.
- Exact appendices start at `docs/content/appendix/index.md`.
- The extension surface starts at `docs/content/appendix/kernel/index.md`; the default graph
  composition starts at `docs/content/appendix/framework/index.md`.
- Developer documentation starts at `docs/content/appendix/developer/index.md`.
- The content and its builder are both under `docs/`:
  `./docs/build.sh`.
- [System design](docs/content/appendix/developer/system-design.md) maps the
  packages and their interfaces.
- [Limits](docs/content/appendix/review/limits.md) and
  [Open specification questions](docs/content/appendix/review/open-spec-questions.md)
  cover design boundaries and decisions awaiting review.

## Verification

```console
uv run pytest -q
uv run pyright
./docs/check.sh && ./docs/build.sh
```

See [Verification](docs/content/appendix/review/verification.md) for dated
results and the source commit they describe.

The framework is experimental; the guide describes the current model, not a
compatibility promise.
