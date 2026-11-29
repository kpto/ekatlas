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

## What Authoring Looks Like

Both axes stay independent—`Sites` names no graph node, and `Site` names no table—until `node_binding` states the fulfilment between them:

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

## Visual Review & The Iteration Ledger

Ekatlas ships two browser surfaces via `ekatlas up` (or `ekatlas console`), so reviewers can inspect the argument without reading pipeline code:

- **Design Viewer (`/`)** — reads `build/workflow_plan.json` to display the graph's constitution, per-record `Meaning`, relation contracts, binding fulfilment, and step lineage.
- **Iteration Console (`/console/`)** — reads the append-only scientific lab notebook under `journal/events/` (`finding`, `proposal`, `revision`, `evaluation`), where earlier claims are superseded through explicit withdrawals rather than silent edits.

The bundled OpenCode plugin (`plugin/`) adds `/ekatlas_init` and `/ekatlas_auto` so an AI agent can scaffold, declare, check, and build layer-by-layer—or autonomously until gates pass—while humans steer at the level of purpose and reviewable revisions.

## Quickstart

### 1. Inspect a complete worked graph first

Scaffold the built-in conformance example to see a compiled argument, build plan, and viewer right away:

```console
ekatlas init example --fixture
cd example
uv sync
uv run ekatlas check --project project
uv run ekatlas run --project project
uv run ekatlas up --project .
```

`ekatlas check` prints the authored semantic argument and review notes; `ekatlas run` compiles and executes the `WorkflowPlan`; `ekatlas up` opens both the Design Viewer and Iteration Console.

### 2. Start a new graph from intention

```console
ekatlas init my-project
cd my-project
uv sync
uv run pytest   # starts red until START-HERE.md and the graph's Purpose are answered
```

An empty project leaves `START-HERE.md` and the root `Graph` purpose unanswered on purpose—the failing gate is the first task. Answer the intention directly, or install the [OpenCode plugin](plugin/README.md) and run `/ekatlas_init` to author interactively with an agent.

## Where to Go Next

| Resource | What it covers |
| --- | --- |
| [`ekatlas/PHILOSOPHY.md`](ekatlas/PHILOSOPHY.md) | The six enforced principles (also `uv run ekatlas guide`) |
| [`docs/`](docs/README.md) & [`docs/content/index.md`](docs/content/index.md) | Multi-perspective knowledge base: concepts, book, API reference, and specs |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Package groups, visibility zones, authoring types, source mechanics, and extensions |
| [`plugin/`](plugin/README.md) & [`viewer/`](viewer/README.md) | OpenCode AI authoring harness and browser review surfaces |
