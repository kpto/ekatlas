---
title: Contents
summary: The four-part sequential guide, its chapter order, and how it pairs with the subject hubs and appendices.
section: book
perspective: meta
order: 0
status: normative
verified: 2026-11-29
sources:
  - docs/content/index.md
  - docs/content/book/part-1/index.md
  - docs/content/book/part-4/index.md
  - docs/content/appendix/subjects/index.md
---

## Before Part I

[Preface: how to describe a graph](/book/intent) — the mentality the rest of the
guide assumes: intention, purpose, claim, limitation, relation, record and the
binding that fulfils one with the other. Read it first; it names no framework
type and is not a tutorial.

## The vocabulary

The guide describes two axes and one fulfilment:

| Term | What it names |
| --- | --- |
| `Meaning` | A purpose (or claims only), plus the limitations that bound the purpose, attached to a declaration. |
| `graph/` | Records: the graph declaration, nodes, edges and properties. |
| `relation/source/` | A `SourceRelation`: a domain relation the source supplies. |
| `relation/derived/` | A `DerivedRelation`: a named domain relation computed from row sources. |
| `Stage` | A private sub-relation inside a derived-relation package; it has no contract meaning. |
| binding | The fulfilment between one relation contract and one record. |

A published derived relation is a **`Contract`**: a `Definition` (grain, identity)
and a `Meaning` (domain purpose, claims, limitations). A source relation that a
binding reads states one too. A field carries its own `FieldDefinition`. The word
*projection* survives only for the SQL and plan operator.

The filesystem form of these terms is [Project structure](/appendix/developer/project-structure).

## In this book

This sequential guide follows one monitored-estate graph from an empty
environment to a reviewed, published result. It is written to be read in order:
the same example returns in every part, and an idea is restated when a later
chapter needs it.

After the preface, the four parts answer four questions:

1. What is a build, and how do you run one?
2. How do you author the declarations a build consumes?
3. How do declarations become a checked plan and published records?
4. How do you extend the machine, and how do you review a change to it?

The guide works alongside the rest of the knowledge base: use
[Subject hubs](/appendix/subjects/index) to switch a single concept across
*Overview · Guide · Spec · API · Philosophy · Review*, and use the
[appendices](/appendix/index) for exact signatures, `SPEC-*` requirements,
internal interfaces and verification evidence.

## Parts

### Part I — The build

| Chapter | Question |
| --- | --- |
| [1. The build](/book/part-1/01-the-build) | What does a build produce, and why are there three artifacts? |
| [2. A first build](/book/part-1/02-a-first-build) | What happens when the reference estate build runs? |
| [3. A project](/book/part-1/03-a-project) | Where do declarations live, and what can a build see? |

### Part II — Authoring a graph

| Chapter | Question |
| --- | --- |
| [4. Meaning and purpose](/book/part-2/01-meaning-and-purpose) | What does the graph claim, and under which purpose is the claim read? |
| [5. Topology](/book/part-2/02-topology) | Which record kinds, properties, directions and categories does the design assert? |
| [6. Source and rows](/book/part-2/03-source-and-rows) | Which source do the rows represent, and what shape does one row have? |
| [7. Values and nullability](/book/part-2/04-values-and-nullability) | What does a field read return, and who decides that a value may be absent? |
| [8. Relations and derived relations](/book/part-2/05-grain-and-projections) | What is one row after a filter, a join, a group or an expansion? |
| [9. Extending the meaning model](/book/part-2/06-extension) | Where do source adaptation, domain operations and named derived relations live? |
| [10. A workflow is a chain of reactions](/book/part-2/07-composition) | How do artifact types, priority and interception compose work without a dependency chain? |
| [11. Binding as fulfilment](/book/part-2/08-binding) | How does a relation fulfil the record the design already declared? |
| [12. Generating declarations](/book/part-2/09-generation) | How is a declaration package generated without taking over the model? |

### Part III — From declarations to records

| Chapter | Question |
| --- | --- |
| [13. Linking and the blueprint](/book/part-3/01-linking-and-blueprint) | Which declarations become symbols, and what semantic model is delivered? |
| [14. Planning the work](/book/part-3/02-planning) | How does one blueprint become components, steps and checked wiring? |
| [15. Executing and publishing](/book/part-3/03-execution-and-outputs) | How does a plan become records, resources and a report? |
| [16. Quality, failures and debugging](/book/part-3/04-quality-and-failure) | Which records should reach a target, and how does a failed run explain itself? |
| [17. Shipping a build](/book/part-3/05-shipping) | What must travel with a run so another person can reproduce and judge it? |

### Part IV — Extending and reviewing

| Chapter | Question |
| --- | --- |
| [18. Easpel and the extension surface](/book/part-4/01-the-kernel-and-extension) | What must a composition provide before it can add a capability? |
| [19. The default distribution](/book/part-4/02-the-default-distribution) | Which parts of the shipped graph system are choices, and which are model rules? |
| [20. Architecture and tests](/book/part-4/03-architecture-and-tests) | What makes a boundary reviewable before the implementation is read? |
| [21. Limits and evidence](/book/part-4/04-limits-and-evidence) | When is a missing capability a limit, and what evidence supports the claim? |

## How to read

Read the guide in order the first time. The estate example accumulates decisions:
chapter 6 assumes the design from chapter 5, chapter 11 assumes the grain from
chapter 8, and chapter 13 assumes the binding from chapter 11.

For a task, the parts also work as routes:

| If you need to | Start at |
| --- | --- |
| Understand the mentality before the mechanism | [Preface: how to describe a graph](/book/intent) |
| Browse one topic across guide, spec, API and review | [Index of subjects](/appendix/subjects/index) |
| Install and run the reference build | [2. A first build](/book/part-1/02-a-first-build) |
| Add a source relation or a field | [6. Source and rows](/book/part-2/03-source-and-rows) |
| Fix a duplicated or multiplied row | [8. Relations and derived relations](/book/part-2/05-grain-and-projections) |
| Add a node or edge | [5. Topology](/book/part-2/02-topology) |
| Add a domain operation | [9. Extending the meaning model](/book/part-2/06-extension) |
| Compose a producer or consumer | [10. A workflow is a chain of reactions](/book/part-2/07-composition) |
| Populate a record from rows | [11. Binding as fulfilment](/book/part-2/08-binding) |
| Add a capability | [18. Easpel and the extension surface](/book/part-4/01-the-kernel-and-extension) |
| Extend a project before Easpel | [Extension reference](/appendix/reference/extension) |
| Judge a change | [20. Architecture and tests](/book/part-4/03-architecture-and-tests) |

The other perspectives live in [Appendices](/appendix/index): [subject hubs](/appendix/subjects/index),
[specifications](/appendix/spec/index), [reference](/appendix/reference/index),
[developer interfaces](/appendix/developer/index), [review evidence](/appendix/review/index),
[philosophy](/appendix/philosophy/index), [Easpel reference](/appendix/kernel/index)
and [framework reference](/appendix/framework/index).

## Next

[Part I — The build](/book/part-1/index) — start with what a build produces.
