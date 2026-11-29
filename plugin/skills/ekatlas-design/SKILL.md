# Knowledge Atlas design

A graph is an argument. You change it by declaring, not by transforming data.

## The model in one screen

```
records      graph/        what the graph asserts, each with a Meaning
relations    relation/     what the domain contains: source or derived
bindings     binding/      how a relation fulfils a record: grain, identity, coverage
expressions  expression/   project-local value operations (OperationSpec + Operation)
workflow     manifest.py   the steps that build and publish the graph
             modules/      project-local SQL emitters, relation ops, adapters, passes and targets
```

## Rules

**1. Meaning first — one composed argument, bounded scope.** Unlike docstrings
that describe components in isolation, every declaration's `Meaning` is one
premise in a **composed global argument** from the root `Graph` purpose down to
raw source relations (`ekatlas check` reads the whole chain back). Every
declaration states a `Purpose` (one expected use, with a user), `Claim`s
(contextless assertions), and `Limitation`s (what the use does not authorize).

A Knowledge Atlas is a **bounded local graph**: one graph has one singular root
`Purpose`. If a request spans two incompatible uses, bound the graph with a
`Limitation` (or propose a separate local graph) rather than building an
unfocused monolith.

```
Wrong: purpose = "Store the source rows."
Right: purpose = "Answer which sites an operator should inspect first, for that operator";
       limitation = "A reported link is not a mechanism or a decision."
```

Never write a purpose to fill a field. If there is nothing to state, use
`Omitted` where the model allows it.

**2. Identity is a stable key.** A CURIE or an accession is identity; a label is
display. Do not invent a key from a name when a source states one.

**3. An adapter decodes; it does not transform.** An adapter is a module that
contributes one step whose output is the table a source relation names. It keeps
the source's grain, identity and absence. Filtering, joining, identity mapping,
inference, aggregation and unit changes are declared relations, stages or steps,
so the plan shows them.

```
Wrong: the adapter drops nulls and joins a lookup before publishing.
Right: the adapter publishes rows as the source states them; a derived relation
       joins, and a stage or step does the rest.
```

**4. Split at epistemic boundaries, never at operator boundaries.** Choose
between `DerivedRelation` and `Stage` by meaning, not by SQL convenience or
fan-out:

- **No god derivations.** Split into separate `DerivedRelation`s whenever a
  transformation introduces an independent domain concept (nameable in one
  sentence with **no graph nouns and no operator verbs**) or its own epistemic
  assumption / `Limitation` that a reviewer must judge on its own — even if
  only one downstream relation reads it. If a `Purpose` needs *"and"* to cover
  two decisions, or mixes caveats from unrelated steps (such as scope
  selection, entity resolution, and aggregation), split them.
- **No structural noise.** Keep multiple row operations together (inline, or via
  a private `Stage` carrying `Definition` only and no `Meaning`) whenever they
  are purely the **mechanics** needed to construct one domain concept under one
  `Purpose` and `Limitation` set. If an intermediate step can only be
  described with operator verbs (*"drop null codes"*, *"join lookup table"*)
  and adds no independent domain caveat, never publish it as a
  `DerivedRelation`.

**5. If behaviour is not a step, the design does not contain it.** The plan is
the documentation. A script that runs after the build is outside the design; a
planner and executor that contribute a step are the normal extension. The
pipeline is arbitrarily interceptable — add, replace or remove steps — but an
interception changes the graph only through a declaration.

**6. A target is a consumer, not a stage.** The framework ships file, Neo4j and
meta-graph targets and no canonical pipeline shape. Add a target only when the
graph's purpose names who consumes it.

```
Wrong: "Add FilePlanner and Neo4jPlanner so the graph is complete."
Right: "A reader diffs files in git, so file; nobody queries a database, so no Neo4j."
```

**7. Policy is not in SQL.** A threshold or exclusion is a rule module and an
annotator step, not a `HAVING` clause or a filter hidden in a relation. The
shipped graph is the projection of the annotated graph.

**8. Shipped components are a baseline, never a ceiling.** Never rely only on
what `ekatlas` bundles (`csv`/`json`/`parquet` readers, `DEFAULT_OPERATIONS`,
`File`/`Neo4j`/`MetaGraph` targets), never bend a domain concept to fit a
missing operator, and never write a post-build side-car script. Extending a
project locally in `expression/` and `modules/` is ordinary, trivial authoring
(~25–50 lines, composed in `manifest.py`, no registries):

1. **New SQL / value operation (1 row -> 1 value):** `OperationSpec` +
   `Operation` in `expression/`; `ExpressionEmitter` (`sqlglot`) in `modules/`;
   composed with `ExpressionsLanguage((*DEFAULT_OPERATIONS, SPEC))` and
   `DuckDbInstructionEmitter().with_operators(...)` in `manifest.py`.
2. **New relation / grain-changing operation:** `RelationOperationSpec` +
   `RelationOperation` + `RowSourceEmitter` in `modules/`; composed with
   `DuckDbInstructionEmitter().with_row_sources(...)`; published by a
   `DerivedRelation` or `Stage`.
3. **New source format adapter:** `Planner` + `StepExecutor` in `modules/`
   outputting `CoreArtifactTypes.table(<relation_name>)` (decodes raw
   structure/text without filtering or joining).
4. **New workflow pass or consumer output step:** `Planner` + `StepExecutor` in
   `modules/` (for example, consuming `ArtifactPattern.of("core", "graph",
   "**")` / `CoreArtifactTypes.graph_records(...)` to annotate/prune or write a
   custom consumer file or endpoint), added to `planners` and `executors` in
   `manifest.py`.

## Where to look

| Question | Read |
|---|---|
| A declaration and its meaning | `ekatlas/distribution/languages/topology/model/public/declarations.py`; the project's record package (`<package>/graph/`) |
| Meaning vocabulary | `ekatlas/distribution/languages/meaning/model/public` |
| Relations and row sources | the project's `<package>/relation/`; `languages/data/` |
| Bindings | the project's `<package>/binding/`; `languages/binding/service/_private/factories.py` |
| Value / SQL operations | `<package>/expression/README.md`; `templates/fixture/project/expression/hello.py`; `templates/fixture/project/modules/hello_emitter.py`; `templates/fixture/project/manifest.py` |
| Relation ops, adapters & custom steps/targets | `<package>/modules/README.md`; `templates/fixture/project/modules/count_rows.py`; `templates/fixture/project/modules/hello_world.py` |
| Steps, artifacts, extension | `kernel/model/public/workflow.py`; `distribution/modules/file/service/_private/planner.py`; `service/internal/assembly.py` |
| Worked example | `ekatlas init --fixture`; `tests/typecheck/authoring.py`; the framework's `reference_project/` |
| Rules to obey | `ekatlas guide`, `PHILOSOPHY.md`, the project's `AGENTS.md`, each directory's `README.md` |

Run `ekatlas guide` first. Read the directory `README.md` before writing in that
directory. Read a worked example before inventing a pattern. Grep the source
last, not first.

Read the framework from the checkout this project depends on — the one in the
workspace, or the path its `pyproject.toml` names. Do not read another copy of
the framework on the machine, and keep scratch files inside the project.

## Recipes

**Bring in a source.** Declare the asset (`asset/`), write the adapter as a
module step (`modules/`), declare the source relation over its table
(`relation/source/`), then bind it. No transformation in the adapter.

**Add a record or an edge.** One file under `graph/<name>/`, its purpose and
limitations inline, a binding whose purpose names the record use and how the
relation answers it, then the tests.

**Add behaviour.** A derived relation (when it introduces an independent domain
concept or caveat), a private stage (for multi-step mechanics under one meaning),
or a planner + executor that contributes a step. The plan must show it; keep pure
single-concept mechanics inline or in a private stage, and split distinct
epistemic decisions into separate `DerivedRelation`s even with one downstream
reader.

**Add a value / SQL operation.** Declare `OperationSpec` and a typed
`Operation` handle in `expression/<op>.py`, and an `ExpressionEmitter`
(`sqlglot`) in `modules/<op>_emitter.py`. Compose them in `manifest.py` with
`ExpressionsLanguage((*DEFAULT_OPERATIONS, SPEC))` and
`DuckDbInstructionEmitter().with_operators(...)`.

**Add a relation operation.** Define `RelationOperationSpec`,
`RelationOperation`, and a `RowSourceEmitter` (over `RowOperationDTO`) in
`modules/<op>.py`. Compose the emitter with
`DuckDbInstructionEmitter().with_row_sources(...)` in `manifest.py`, then
publish its result through a `DerivedRelation` or `Stage`.

**Add a workflow pass or custom target.** Write a `Planner` + `StepExecutor` in
`modules/<name>.py` (for example consuming `ArtifactPattern.of("core", "graph",
"**")` / `CoreArtifactTypes.graph_records(...)` to annotate, project, or write
a custom consumer file via `OutputStorage`), and add them to `planners` and
`executors` in `manifest.py`.

**Add a target.** Name the consumer, add a bundled target (`FilePlanner`,
`Neo4jPlanner`, `MetaGraphPlanner`) or a custom `Planner` + `StepExecutor` to
`manifest.py`, and say in the plan review who reads it. No consumer, no target.
Then run `uv run ekatlas run --project project`; a declared target that is not
executed is not an output. Read the report and the artifact it names.

**Keep the ledger.** Record each decision as you take it; the chat is not the
record. `uv run ekatlas finding add --observation "<what you found>" --evidence
"<what you saw>"`, then `uv run ekatlas proposal create --subject "<the
declaration>" --rationale "<what changes and why>"`. A revision records the
proposal it implements: `uv run ekatlas revision record --based-proposal P-1
--message "<what changed>"`. A correction becomes a new event or a withdrawal,
not a silent edit.

**Work in stages.** Read and propose, then declare one layer, then the next. End
each turn with what you did, what you recorded, what you assumed and one
question or next command. Do not try to finish the graph in one turn.

At the first stage boundary, tell the user that `/ekatlas_auto <task>` lets the
agent finish the remaining work without questions and leave the revision for
them to record.

In the plugin's autonomous mode these stages are internal: finish them, run the
gates, and stop after the task is complete. Do not create a revision; report what
would be recorded and leave it to the user.

**Talk at the reader's level.** Report what the graph can answer and what it
cannot, in the user's words. Name assets, relations, bindings, adapters and
steps only when the user asks how it works or when a choice needs their
decision; otherwise the report is a few sentences about the domain.

## Before you report done

- `ekatlas check` reads the argument back; if it sounds like a data dictionary, fix
  the meaning.
- `pytest` runs the philosophy gate; a failure means change the declaration, not
  the test.
- `ekatlas workflow` shows the plan; every step must be one you can name.
- `uv run ekatlas run --project project` executes the plan; a plan that is not run is
  not a graph. Read its report and the artifact it names.
- For every target, name its consumer.
- The decisions are in the iteration ledger (`uv run ekatlas revision list`), not
  only in the conversation.
- If you edited a built artifact, revert it and change the declaration instead.
