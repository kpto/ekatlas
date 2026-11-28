---
title: Open specification questions
summary: Observed implementation behavior and candidate changes awaiting specification review.
section: review
perspective: review
order: 65
status: draft
verified: 2026-11-28
sources:
  - docs/content/appendix/spec/
  - kg_build_system/api.py
  - kg_build_system/distribution/
  - kg_build_system/kernel/
  - tests/
---

## What it is

The conformance questions compare Appendix A with implementation and tests at `15d78c5`. The branch candidates compare experimental work with `dev` at `00f03c0`. Each item records an observation and a decision still to make. It creates no requirement.

## Rules

- Close an item by recording the decision in its owning specification. Update the implementation and evidence if the decision changes behavior.
- Keep author-review criteria separate from runtime and type-checker refusals.

## Evidence

### Graph authoring and documents

- **Source contracts** ([Data R12](/appendix/spec/data), [Binding R11](/appendix/spec/binding)). The authoring test and reference project bind sources with `contract=Omitted`. Should a missing contract remain a review finding or block linking?
- **Graph values** (Topology R4, Data R7, Binding R4–5). Runtime accepts nullable array items in properties, nullable selections for present slots, and present struct keys. Which values should the declaration, type checker and binder each refuse?
- **Binding identity, rows and access** (Binding R6, R8–9, R11; Data R14). An unexpected null endpoint fails at execution. The display name prefixes the symbol key, so renaming can bypass duplicate detection. Bindings can expand. Stage privacy is checked for scanned row plans but not uniformly for expression reads. Which row effects belong in bindings? Is uniqueness by digest or symbol key? Where should stage access and endpoint absence be refused?
- **Pinned grain** ([Grain R6, R9–10](/appendix/spec/grain)). `unnest` can accept a transformed array. Product planning infers scans from expressions; literal-only outputs can omit the declared pin and a foreign selection can drive the output. Must `unnest` accept only a direct field? Should the pin drive every row, including literal-only products?
- **Declaration conventions** ([Meaning R20](/appendix/spec/meaning), Data R9 and R13, [Topology R7](/appendix/spec/topology), [Asset R1](/appendix/spec/asset)). Some declarations default to omission, field definitions may be absent, a stage can accept a struct template, and topology checks parent counts but not base order. Asset options validation checks the resulting value, not assignment count. Which conventions should receive a mechanical refusal?
- **Selection surface** ([Selection R4–5, R9–10](/appendix/spec/selection)). Row-effect handles can be constructed directly. Float operands widen an integer literal. `to_string()` is statically broad and can return nullable text. Which boundaries should the typed API enforce?
- **Document validation** ([Linking R8–9](/appendix/spec/linking), [Identity R8–9](/appendix/spec/identity)). Decoders enforce some local checks but accept incomplete relation contracts, invalid visibility/meaning combinations, and missing binding purposes. Binding assignments use owner-relative string keys. The blueprint decoder accepts legacy `binding`. Which local invariants, reference forms and input spellings should decoding enforce?

### Planning, execution and extensions

- **Assembly** ([Plan R4–5, R10, R13](/appendix/spec/plan)). Zero-match patterns produce no ports. Same-type ambiguity is checked when a consumer resolves an input. Should patterns allow zero matches? Should ambiguity be refused even without a consumer?
- **Runtime lifecycle** ([Execution R2–3, R6, R9](/appendix/spec/execution)). The toolchain preflights executor kinds; direct runtime execution checks at dispatch. An event error can interrupt cleanup, and a raising run does not remove an existing report. What should each entry point guarantee about preflight, cleanup and report lifetime?
- **Engine and operation extensions** ([Extension R8, R10–11](/appendix/spec/extension)). Core has a neutral emitter boundary but emits a DuckDB aggregate instruction. `OperationRegistry` can carry row-effect specs; a test binds a relation operation directly. What can engine replacement cover? Which project-local effects are admissible, and when does an operation output require a published contract?
- **Linker and package edges** (Linking R1–2, R7; [Architecture R5–6](/appendix/spec/architecture)). The default linker ignores extra languages and publishes operations from its resolved closure. Some internal imports reach private services eagerly. Should the linker reject unsupported languages? Which facade edges and delegation rules should the architecture tests enforce?
- **File output identity** ([Modules R7](/appendix/spec/modules), [Planning chapter](/book/part-3/02-planning)). `FilePlanner` emits `write.graph` by default and supports an opening and a writer name. `test_the_file_planner_emits_its_one_deferred_step` expects `write`. Which step and publication identities should the file-target contract pin?

### Branch candidates

All four are pending. The source commits remain on `iteration-model` and `fork/df06520`.

- **Build identity** (`da5d1a4`; [Iteration ledger](/appendix/reference/iteration)). Should builds have a separate identity from revisions? The prototype hashes the manifest, version and graph summary. Decide what evidence distinguishes builds with equal counts but different records.
- **Revision ancestry and supersession** (`ea1f579`, `5a33f1d`, `3087e99`; [Iteration ledger](/appendix/reference/iteration)). `dev` derives ancestry through proposals. Identify which cases it misses, including multiple parents or intervening events, and decide whether supersession is a separate relation in the append-only ledger.
- **Parquet graph export** (`0835877`; [File target](/appendix/reference/planners-and-executors)). Decide how a Parquet file represents mixed node and edge types and how the export fits named writers and opening selection.
- **Custom executor helpers** (`ec59160`; [Extension](/appendix/spec/extension)). Review typed interfaces for named inputs, relation queries and exports, output paths and successful outcomes. Expose only the helpers a concrete extension needs through its declared resources.

## Limits

The tests named in a specification establish the cases they assert. Uncovered negative cases are evidence gaps; they do not establish either compliance or failure.

## Next

[Decisions](/appendix/review/decisions) records accepted design decisions.
