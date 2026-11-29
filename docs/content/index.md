---
title: Easpel Knowledge Atlas
summary: "Multi-perspective knowledge base for Easpel Knowledge Atlas: concepts, subject hubs, guide, API reference and specifications."
section: meta
perspective: meta
order: 0
status: normative
verified: 2026-11-29
sources:
  - README.md
  - reference_project/
  - docs/content/book/index.md
  - docs/content/appendix/index.md
  - docs/content/appendix/subjects/index.md
---

<div class="kb-hero">
  <p class="kb-kicker">Easpel Knowledge Atlas · knowledge base</p>
  <div class="kb-display">Build a knowledge graph whose meaning survives the build.</div>
  <p class="kb-lede"><strong>Experimental Argument-Structured Programming Embedded Language / case Knowledge Atlas.</strong> Before the machinery, the mentality: describe what exists, what it is for, what it asserts and what it excludes. Then the build is one way to make that description executable.</p>
  <div class="kb-actions">
    <a class="kb-button kb-button-primary" href="/book/intent">Start with intention</a>
    <a class="kb-button" href="/appendix/subjects/index">Browse by subject</a>
    <a class="kb-button" href="/book/index">Read the guide</a>
    <a class="kb-button" href="/appendix/spec/index">Read the specs</a>
  </div>
</div>

<!-- BEGIN GENERATED:status-strip -->
<div class="kb-stats"><span><b>not measured</b> tests</span><span><b>not measured</b> subtests</span><span><b>0 errors</b> pyright</span><span><b>c84f0332</b> source</span><span><b>2026-11-29</b> checked</span></div>
<!-- END GENERATED:status-strip -->

## One declaration tree, two compiled artifacts

A graph is an argument about what exists and what it is for, not a pipeline that happens to write files. `ekatlas` models knowledge as **bounded local knowledge graphs and meta-graph linkages** (a Knowledge Atlas), modularized by **semantic atomicity**: each declaration states one premise, never god-steps or hidden SQL policy.

From one declaration tree, the compiler produces **two synchronized artifacts**:

1. **An executable plan** (`WorkflowPlan`) that builds the graph records and row-level provenance.
2. **A composed global argument** (`ekatlas check` and the [Design viewer](/appendix/reference/design-viewer)) that chains every `Purpose`, `Claim`, `Limitation` and `Binding` fulfilment from root intent down to raw source relations.

Compiler checks deterministically enforce the grammar, wiring and completeness of meaning: `Omitted` is explicit and refused on the root `Graph`, published `Contract`s and `Binding`s, and every `Limitation` lives strictly inside the `Purpose` it bounds. Human reviewers and AI verifiers then judge the honesty and adequacy of the assembled story—steering authoring through purpose, limitations and [iteration ledger](/appendix/reference/iteration) revisions rather than auditing ETL code line by line.

## Multi-perspective knowledge base

Any core concept—such as [Meaning](/appendix/subjects/meaning), [Bindings](/appendix/subjects/binding), [Grain](/appendix/subjects/grain) or [Topology](/appendix/subjects/topology)—is readable through its role-specific lens:

| Perspective | Entry | What it answers |
| --- | --- | --- |
| **Subject Hubs** | [Index of subjects](/appendix/subjects/index) | One hub per concept switching across *Overview · Guide · Spec · API · Philosophy · Review*. |
| **Concepts & Philosophy** | [Preface: how to describe a graph](/book/intent), [Philosophy](/appendix/philosophy/index) | Why a graph is an argument, two axes + fulfilment, and design anti-patterns. |
| **Step-by-Step Guide** | [Guide contents](/book/index) | The 4-part sequential walkthrough over the monitored-estate example. |
| **Public Reference** | [Reference](/appendix/reference/index), [API surface](/appendix/reference/api), [CLI](/appendix/reference/cli) | Authoring types, `ekatlas` commands, viewers, iteration ledger and [OpenCode plugin](/appendix/reference/opencode-plugin). |
| **Normative Specifications & Architecture** | [Specifications](/appendix/spec/index), [Easpel reference](/appendix/kernel/index), [Developer interfaces](/appendix/developer/index), [Review and evidence](/appendix/review/index) | `SPEC-*` requirements, Easpel protocols, internal boundaries and verification evidence. |

## The mentality comes first

Records and relations are two independent axes, tested against each other at the binding:

- A **`Meaning`** carries a `Purpose` (or `Claim`s only), plus the `Limitation`s that bound that purpose. Every declaration states its own.
- Records and relations are separate axes. The **record axis** lives in `graph/`; the **relation axis** lives in `relation/`. A **binding** is the fulfilment: it states which relation satisfies which record, at a stated grain, identity and coverage.
- A **`SourceRelation`** is a domain relation the source supplies. A **`DerivedRelation`** is a named domain relation computed from row sources. A **`Stage`** is private inside a derived relation and is never a consumer contract.

Read [Preface: how to describe a graph](/book/intent) before the build chapters. It names no framework type; it states the mentality the rest of the knowledge base assumes.

## Extension is expected

Bundled readers (`csv`/`json`/`parquet`), expressions, and targets (`File`/`Neo4j`/`MetaGraph`) are a starter baseline rather than a ceiling. Whenever a dataset, domain calculation, or consumer needs something outside the defaults, a project or AI agent defines it directly inside the project (`expression/`, `modules/`, `manifest.py`) in a few dozen lines without modifying Easpel or `ekatlas`:

- a **SQL / value operation** (`OperationSpec` + `ExpressionEmitter`) in `expression/` and `modules/` for one calculated value per row;
- a **relation operation** (`RelationOperationSpec` + `RowSourceEmitter`) in `modules/` for a different row count, grain, or aggregate shape;
- a **decode-only source adapter** (`Planner` + `StepExecutor` outputting `CoreArtifactTypes.table(name)`) in `modules/` for any physical input format;
- a **workflow pass or output step** (`Planner` + `StepExecutor` reading `CoreArtifactTypes.records`) in `modules/` for a new pass over records or consumer output format.

The six Easpel protocols support entirely different compositions. Read [Extension reference](/appendix/reference/extension) and [Easpel reference](/appendix/kernel/index) for the exact surfaces and limits, or scaffold `ekatlas init example --fixture` for runnable project-local extensions.

## The vocabulary

Every lens uses one vocabulary on both axes:

| Term | What it names |
| --- | --- |
| `Meaning` | A purpose (or claims only), plus the limitations that bound the purpose, attached inline to a declaration. |
| `graph/` | Records: the graph declaration, nodes, edges and properties. |
| `relation/source/` | A `SourceRelation`; a binding that reads it requires its `Contract`. |
| `relation/derived/` | A `DerivedRelation`, published from a package with private `Stage` files. |
| `Contract` | A published relation's `Definition` (grain, identity) plus its `Meaning`. |
| `FieldDefinition` | The value, unit and null meaning on `field(...)` or `computed_field(...)`. |
| binding | The fulfilment between one relation contract and one record. |

The word *projection* survives only for the SQL and plan operator. The declaration is a `DerivedRelation`.

The filesystem form of these terms is [Project structure](/appendix/developer/project-structure).

## The four-part guide

The [step-by-step guide](/book/index) pairs a preface on intention with four sequential parts over the monitored-estate example. Chapters return to the same example and restate rules in context, while [Subject hubs](/appendix/subjects/index) and the [appendices](/appendix/index) hold the topic-scoped views, exact signatures and requirement tables.

| Part | Question | Chapters |
| --- | --- | --- |
| [I — The build](/book/part-1/index) | What does a build produce, and what does it mean to run one? | 1–3 |
| [II — Authoring a graph](/book/part-2/index) | How do meaning, topology, extension and reaction compose the relations and binding that implement them? | 4–12 |
| [III — From declarations to records](/book/part-3/index) | How does a declaration become a checked plan and a published result? | 13–17 |
| [IV — Extending and reviewing](/book/part-4/index) | How does Easpel carry a new capability, and how is a change judged? | 18–21 |

## How to navigate

- **Start in any data folder with OpenCode.** Run `uvx --from git+https://github.com/kpto/ekatlas.git ekatlas onboard` for an approval-gated, local-only setup (`./graph/`, `./graph/.venv`, and `./opencode.json`), or open the bundled `demo/` workspace and run `/ekatlas_init`. See [OpenCode plugin](/appendix/reference/opencode-plugin) and [CLI](/appendix/reference/cli).
- **First time with the mentality.** Read [Preface: how to describe a graph](/book/intent) or [Philosophy](/appendix/philosophy/index), then follow the [four-part guide](/book/index) in order.
- **Need one concept across every lens.** Open [Index of subjects](/appendix/subjects/index) and switch between *Overview*, *Guide*, *Spec*, *API*, *Philosophy* and *Review*.
- **Need to build and inspect.** Start with [A first build](/book/part-1/02-a-first-build) and [A project](/book/part-1/03-a-project), then inspect with [Design viewer](/appendix/reference/design-viewer) and [Iteration console](/appendix/reference/iteration-console).
- **Need an exact name or command.** Use [Reference](/appendix/reference/index), [API surface](/appendix/reference/api) or [CLI](/appendix/reference/cli).
- **Need normative requirements or review evidence.** Use [Specifications](/appendix/spec/index), [Architecture](/appendix/review/architecture), [Contracts](/appendix/review/contracts) and [Limits](/appendix/review/limits).

> [!note] What this knowledge base is not
> It describes one checkout, not a compatibility promise. The framework is experimental; there is no schema version, migration path or stable plan format. Recompile when a declaration, planner or executor changes.

<p class="kb-attribution">Interface choices follow <a href="https://lawsofux.com">Laws of UX</a> (Jon Yablonski). The mapping is in <a href="/appendix/review/design-notes">Design notes</a>.</p>
