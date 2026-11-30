# Ekatlas — Easpel Knowledge Atlas

*Experimental Argument-Structured Programming Embedded Language / case Knowledge Atlas*

**A graph is an argument, not a pipeline.**

Traditionally, a knowledge graph is an ETL pipeline, a bare data file, and afterthought documentation that drifts from the code. When an AI builds a knowledge graph, it reproduces that same disconnected trio—trapping reviewers between trusting a black box or auditing every line of SQL and Python.

**Ekatlas** (`ekatlas`) is an argument-structured design language embedded in Python for modelling knowledge as **bounded local knowledge graphs and meta-graph linkages** (a Knowledge Atlas). Modules split by **semantic atomicity**—each declaration states one premise in an argument, never god-steps or hidden SQL policy—and one declaration tree compiles into **two synchronized artifacts**:

1. **An executable plan** (`WorkflowPlan`) that builds the graph records and row-level provenance.
2. **A composed global argument** (`ekatlas check` and the Design Viewer) that chains every `Purpose`, `Claim`, `Limitation`, and `Binding` fulfilment from root intent down to raw source relations.

Compiler checks deterministically enforce the *grammar, wiring, and completeness* of meaning (`Omitted` is explicit and refused on the root `Graph`, published `Contract`s, and `Binding`s; every `Limitation` lives strictly inside the `Purpose` it bounds). AI verifiers and human reviewers then judge the *honesty and adequacy* of the assembled story—steering autonomous AI authoring at the level of **purpose and reviewable revisions** rather than micromanaging code.

| Pipeline + Docstrings | Argument-Structured (`ekatlas`) |
| --- | --- |
| Docstrings describe functions in isolation | Declarations compose a global argument from root intent to source |
| Policy hides inside SQL filters, joins, and post-build scripts | Adapters only decode; every transformation and rule is declared |
| Docs drift as soon as the pipeline changes | Code and semantic argument compile from the same declaration tree |
| AI generates opaque ETL that humans must debug line by line | Humans steer purpose, limitations, and ledger revisions; compiler checks wiring |

## The Model in One Screen

A graph design separates **what the graph asserts** from **what the domain contains**, and tests one against the other at the binding:

```text
records (graph/)                          relations (relation/)
what the graph asserts                    what the domain contains
  Graph: root Purpose + Limitations         Contract: Definition (grain, identity)
    Node / Edge / PropertySlot                        + Meaning (domain Purpose)
        ▲                                         │
        └─────────────── binding/ ────────────────┘
                        fulfilment
        (how the relation answers the record's use,
         at what grain/coverage, and where it falls short)
```

Every `Meaning` block organizes statements into three epistemic units:

| Unit | Question it answers | Rule |
| --- | --- | --- |
| `Purpose` | What is this subject for? | One expected use; owns the `Limitation`s that bound it |
| `Claim` | What is asserted regardless of use? | Contextless fact (definition, grain, cardinality); carries no limitations |
| `Limitation` | What must a reader not infer? | Exclusion, absence, or ceiling; lives strictly inside a `Purpose` |

## Quickstart (AI-First, Local-Only)

### 1. Start in any folder of your own data (zero global config)

Open your data folder in OpenCode 2 (with no plugins pre-installed) and say:

```text
Run `uvx --from git+https://github.com/kpto/ekatlas.git ekatlas onboard` and build a knowledge graph from the files here to answer: [your question].
```

`ekatlas onboard` inspects the folder without modifying any file and instructs the agent to ask your approval for exactly what will be created and installed (`./graph/`, `./graph/.venv`, and local `./opencode.json` with read-only output permissions). Once you approve, `ekatlas onboard --apply` scaffolds locally, OpenCode reactively activates `opencode-ekatlas` for that folder only (never touching global OpenCode config), opens the **Design Viewer** (`/`) and **Iteration Console** (`/console/`), and lets you steer by **purpose and reviewable revisions**—with `/ekatlas_auto` available to finish layers hands-off up to the revision gate.

### 2. Try the bundled Everyday Interactions `demo/`

```console
git clone https://github.com/kpto/ekatlas.git
```

Open `ekatlas/demo` in OpenCode 2 (`demo/opencode.json` already registers `../plugin` locally) and say:

```text
/ekatlas_init read PURPOSE.md for what I want
```

`demo/` holds an **Everyday Medicines, Food & Supplement Interactions** dataset spanning official leaflet warnings, *in-vitro* enzyme assays, substrate pathways, and consumer self-reports. Naive bare-triple knowledge graphs flatten these incompatible evidence grades into a single `interacts_with` edge and treat missing rows as safe (*in-vitro != clinical*, *anecdote != verified*, *missing != safe*), whereas Ekatlas separates epistemic layers, keeps raw flaws visible, and states explicit `Limitation`s.

### 3. Inspect or build directly from the CLI

For engineers and CI pipelines, scaffold the built-in conformance example to inspect a compiled argument, build plan, and viewer right away:

```console
ekatlas init example --fixture
cd example
uv sync
uv run ekatlas check --project project
uv run ekatlas run --project project
uv run ekatlas up --project .
```

`ekatlas check` prints the authored semantic argument and review notes; `ekatlas run` compiles and executes the `WorkflowPlan`; `ekatlas up` opens both the Design Viewer and Iteration Console. To start an empty project manually instead, run `ekatlas init my-project && cd my-project && uv sync && uv run pytest` (which starts red until `START-HERE.md` and the root `Graph` purpose are answered).

## What the AI Writes Under the Hood (and Why You Can Audit It)

Instead of generating opaque SQL or ETL scripts, the agent authors typed Python declarations across two independent axes—`Sites` names no graph node, and `Site` names no table—until `node_binding` states the fulfilment between them:

```python
from ekatlas import (
    Asset, BindingOptions, Claim, Contract, Definition, Field, Graph,
    GraphOptions, Limitation, Meaning, Node, NodeOptions, NodeValues,
    Omitted, PropertySlot, Purpose, SourceRelation, SourceRelationOptions,
    field, node_binding, property,
)

class Estate(Asset):
    ...  # Pinned source package; decodes raw files without filtering or joins

class EstateGraph(Graph):
    options = GraphOptions(
        name="estate",
        meaning=Meaning(
            purpose=Purpose(
                text="Estate asset management.",
                limitations=(Limitation("Unregistered equipment is absent."),),
            ),
            claims=(Claim("A site holds installed equipment."),),
        ),
    )

class Site(Node):
    options = NodeOptions(
        meaning=Meaning(
            purpose=Purpose(
                text="Use this node as the published site register.",
                limitations=(Limitation("Closed sites are absent."),),
            ),
            claims=(Claim("A site has one name."),),
        ),
    )
    name: PropertySlot[str] = property(meaning=Omitted)

class Sites(SourceRelation[Estate]):
    options = SourceRelationOptions(
        name="sites",
        contract=Contract(
            definition=Definition(grain="One row per premises.", identity=("site_id",)),
            meaning=Meaning(
                purpose=Purpose(
                    text="Supply the site register to domain consumers.",
                    limitations=(Limitation("Unregistered premises are absent."),),
                ),
            ),
        ),
    )
    site_id: Field[str] = field(meaning=Omitted)
    site_name: Field[str] = field(meaning=Omitted)

site_binding = node_binding(
    target=Site,
    rows=Sites.row_source(),
    bind=lambda row: NodeValues(
        build_key=row.site_id.alter_rows().drop_null(),
        properties=Site(name=row.site_name.default_to("Unnamed site")),
    ),
    options=BindingOptions(
        meaning=Meaning(
            purpose=Purpose("Sites fulfils the site register at one row per site."),
            claims=(Claim("One Sites row yields one Site record."),),
        ),
    ),
)
```

## Bundled Defaults Are a Baseline — Extending a Project Is Trivial

Neither an author nor an AI agent is ever restricted to the readers (`csv`/`json`/`parquet`), expressions, or targets (`File`/`Neo4j`/`MetaGraph`) bundled with `ekatlas`. Whenever a dataset, domain calculation, policy rule, or consumer demands something new, the project defines it locally in `expression/` or `modules/` and composes it in `manifest.py`—no global registries, no fork of `ekatlas`, and no post-build side-car scripts.

| Need | Project-local unit | Composed in `manifest.py` |
| --- | --- | --- |
| New SQL / value calculation (1 row -> 1 value) | `OperationSpec` + `Operation` (`expression/`) + `ExpressionEmitter` (`modules/`) | `ExpressionsLanguage` + `DuckDbInstructionEmitter().with_operators(...)` |
| New grain-changing / aggregate query | `RelationOperationSpec` + `RowSourceEmitter` (`modules/`), published by a `DerivedRelation` or `Stage` | `DuckDbInstructionEmitter().with_row_sources(...)` |
| New input format (e.g. `demo/community_reports.txt`, XML, SQL dumps) | Decode-only `Planner` + `StepExecutor` (`modules/`) outputting `CoreArtifactTypes.table(name)` | `default_toolchain(planners=..., executors=...)` |
| New workflow pass or consumer output format | `Planner` + `StepExecutor` (`modules/`) consuming `ArtifactPattern.of("core", "graph", "**")` (e.g. keep/prune pass, evidence sidecar, custom export) | `default_toolchain(planners=..., executors=...)` |

A complete custom SQL operator takes ~20 lines in `expression/` and `modules/` (taken from the built-in conformance fixture):

```python
# expression/hello.py — typed spec and authoring handle
HELLO = OperationSpec(name="hello", arity=1, arguments=(ArgumentSpec(expected=STR),), result_type=STR)
hello: Operation[[Selection[str]], str] = Operation(HELLO)

# modules/hello_emitter.py — DuckDB SQL emission via sqlglot.exp
class HelloEmitter:
    operator = "hello"

    def emit(self, expression: object, operands: Sequence[Operand], context: EmissionContext):
        del expression, context
        return exp.Anonymous(this="concat", expressions=[exp.Literal.string("hello "), operands[0].sql()])

# manifest.py — compose locally into the project's language and toolchain
expressions = ExpressionsLanguage((*DEFAULT_OPERATIONS, HELLO))
engine = DuckDbSqlEmitter(instruction_emitter=DuckDbInstructionEmitter().with_operators(HelloEmitter()))
```

Run `ekatlas init example --fixture` to inspect runnable examples of a custom value operation, a relation operation, and a custom workflow step inside one project.

## Visual Review & The Iteration Ledger

Ekatlas ships two browser surfaces via `ekatlas up` (or `ekatlas console`), so reviewers can inspect the argument without reading pipeline code:

- **Design Viewer (`/`)** — reads `build/workflow_plan.json` to display the graph's constitution, per-record `Meaning`, relation contracts, binding fulfilment, and step lineage.
- **Iteration Console (`/console/`)** — reads the append-only scientific lab notebook under `journal/events/` (`finding`, `proposal`, `revision`, `evaluation`), where earlier claims are superseded through explicit withdrawals rather than silent edits.

`ekatlas export --console --base-path /<repo>` writes both surfaces as a static site (snapshot and ledger responses included) for hosting at a URL path such as a GitHub Pages project site.

The bundled OpenCode plugin (`plugin/`) adds `/ekatlas_init` and `/ekatlas_auto` so an AI agent can scaffold, declare, check, and build layer-by-layer—or autonomously until gates pass—while humans steer at the level of purpose and reviewable revisions.

## Where to Go Next

| Resource | What it covers |
| --- | --- |
| [`ekatlas/PHILOSOPHY.md`](ekatlas/PHILOSOPHY.md) | The six enforced principles (also `uv run ekatlas guide`) |
| [`docs/`](docs/README.md) & [`docs/content/index.md`](docs/content/index.md) | Multi-perspective knowledge base: concepts, book, API reference, and specs |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Package groups, visibility zones, authoring types, source mechanics, and extensions |
| [`plugin/`](plugin/README.md) & [`viewer/`](viewer/README.md) | OpenCode AI authoring harness and browser review surfaces |
