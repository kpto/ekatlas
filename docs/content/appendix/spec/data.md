---
title: Data specification
summary: A source relation names its asset, a derived relation states a contract, and each field owns its type and any field definition.
section: spec
perspective: spec
subject: data
spec: SPEC-002
order: 20
status: normative
verified: 2026-11-15
sources:
  - kg_build_system/distribution/languages/data/model/public/declarations.py
  - kg_build_system/distribution/languages/data/model/public/fields.py
  - kg_build_system/distribution/languages/data/model/public/row_sources.py
  - kg_build_system/distribution/languages/topology/model/public/values.py
  - docs/content/book/part-2/03-source-and-rows.md
evidence:
  - tests/test_authoring_api.py
  - tests/typecheck/authoring.py
  - tests/typecheck/authoring_negative.py
  - tests/distribution/test_data_meaning.py
  - docs/content/appendix/reference/declarations.md
---

<!-- BEGIN GENERATED:views -->
<div class="kb-views"><span class="kb-views-subject">Data contracts and types</span><a href="/appendix/subjects/data">Overview</a><a href="/book/part-2/03-source-and-rows">Guide</a><a href="/appendix/spec/data" class="active">Spec</a><a href="/appendix/reference/api">API</a><a href="/appendix/philosophy/meaning-first">Philosophy</a><a href="/appendix/review/contracts">Review</a></div>
<!-- END GENERATED:views -->

## Requirement

- **R1.** A concrete source relation MUST be declared `SourceRelation[AssetT]` for an `Asset` subclass; a source relation without a logical asset or one that inherits another final `SourceRelation` MUST be refused.
- **R2.** A `Field[T]` MUST declare a value type and MUST NOT declare `T | None`; `Field[str | None]` MUST be a static type error.
- **R3.** A source `SourceRelation` or `Struct` field read MUST yield `Selection[Nullable[T]]`; the owner MUST supply absence and the annotation MUST NOT.
- **R4.** A `DerivedRelation` output declared with `computed_field(selection)` MUST read as the selection's type; a `ComputedStruct` member MUST use that selection as its witness and compose presence with its carrier.
- **R5.** A nested record MUST be declared `Struct` or `ComputedStruct`; a `SourceRelation` or `DerivedRelation` MUST NOT be a `Field` value type, and a relation MUST be read through `row_source()`.
- **R6.** `Field[Array[Nullable[T]]]` MUST be legal and MUST keep item nullability; `Field[Nullable[T]]` MUST be refused as a nullable owner.
- **R7.** A graph property SHOULD use a `GraphScalar` or a flat `Array[GraphScalar]` with non-null items. Runtime property type validation refuses structs and nested arrays but also accepts nullable scalar items. Do not rely on that acceptance; see [Topology R4](/appendix/spec/topology) and [open specification questions](/appendix/review/open-spec-questions).
- **R8.** `SourceRelationGroup` MUST be a catalog of final source relations or nested groups, MUST contain at least one member, and MUST NOT produce rows or act as a row source.
- **R9.** When supplied, `StructTemplate.options` MUST be a `StructOptionsTemplate`, which carries annotations only. Authors MUST use the mixin only with `SourceRelation`, `Struct` or `ComputedStruct`. The host check refuses `DerivedRelation` and `SourceRelationGroup`; it does not cover `Stage`. The template itself does not enter the blueprint. See [open specification questions](/appendix/review/open-spec-questions).
- **R10.** `SourceRelation`, `DerivedRelation` and `SourceRelationGroup` MUST be terminal; a final declaration MUST NOT inherit another final declaration of the same kind.
- **R11.** A `SourceRelation` MUST be the source-backed declaration, with `field(...)` members; a `DerivedRelation` MUST be the published derived declaration, with `computed_field(...)` outputs. A `Stage` MUST be a private computed relation with no public contract.
- **R12.** A `DerivedRelation` MUST carry a `Contract`: a `Definition` stating grain and identity, and a `Meaning` with a domain purpose. A `SourceRelation` MAY omit its contract even when read directly by a binding. Authors SHOULD supply the contract for a directly bound source; its absence is a review finding. For a generated source, raise the finding against the generation request rather than hand-editing the declaration. A relation purpose MUST NOT be written under the graph's root purpose. See [open specification questions](/appendix/review/open-spec-questions).
- **R13.** A field definition is optional: `field(...)` and `computed_field(...)` accept an omitted `definition`. When supplied, it MUST sit on the field it describes. A `FieldDefinition` carries only `value`, `unit` and `null_meaning`; name, logical type, source and provenance MUST be derived, never restated. See [open specification questions](/appendix/review/open-spec-questions).
- **R14.** A `Stage` MUST be private: it MUST carry a `Definition`, MUST NOT carry a contract `Meaning`, and is recorded with internal visibility. `StageOptions` has no meaning member. Authors MUST NOT read a stage from a binding; [Binding R11](/appendix/spec/binding) identifies the checks in place. See [open specification questions](/appendix/review/open-spec-questions).
- **R15.** A published relation MUST be record-agnostic: it MUST NOT name a graph record's properties, build key, endpoint tokens or component class. A relation that names a record MUST be a private `Stage`, or the decision MUST move to topology and the binding.
- **R16.** A `Definition` MUST state grain as authored text and identity as output names; every identity name MUST be a declared output of the relation.

## Evidence

| Evidence | Proves |
| --- | --- |
| `tests/test_authoring_api.py` | Source and computed read types, `Field[str \| None]` refusal, `extract` presence and row-effect shape. |
| `tests/typecheck/authoring.py` | Static reads for `SourceRelation`, `Struct`, `DerivedRelation` and `ComputedStruct`, including `Array[Nullable[str]]`. |
| `tests/typecheck/authoring_negative.py` | A nullable field annotation is a static type error and removed names are absent. |
| `tests/distribution/test_data_meaning.py` | A source relation, derived relation and field carry their meaning value into the DTO and rendered source. |
| `docs/content/appendix/reference/declarations.md` | Finality, group catalog rules, template rules and their refusal messages. |

## API

| Name | Meaning |
| --- | --- |
| `SourceRelation[AssetT]` | Final source-backed row shape read from one logical asset. |
| `Field[T]` | Declares one member's value type, never its absence. |
| `field()` | Constructor for a source-backed member; it may carry a `FieldDefinition`. |
| `Struct` | Nested record used as a field type. |
| `ComputedStruct` | Value record whose members are computed witnesses. |
| `computed_field(selection)` | Constructor for a computed member or derived output; it may carry a `FieldDefinition`. |
| `DerivedRelation` | Published named relation pinned to one row source; it requires a contract. |
| `Stage` | Private computed relation with a definition and internal visibility. |
| `SourceRelationGroup` | Named catalog of final source relations and nested groups. |
| `StructTemplate` | Annotations-and-fields mixin that never becomes a declaration. |
| `SourceRelationOptions` / `DerivedRelationOptions` / `StageOptions` | Name, annotations, and the contract or definition; a source relation states `contract=Omitted` when it publishes no contract. |
| `Contract` | A published relation's `Definition` plus `Meaning`. |
| `Definition` | Grain as authored text and identity as output names. |
| `FieldDefinition` | One field's value, unit and null meaning. |

The facade groups and defining modules are listed in [API surface](/appendix/reference/api).

## Limits

- `SourceRelation` and `DerivedRelation` are not field value types; a relation is read through `row_source()`.
- `Any`, `list[T]`, `dict[K, V]`, tuples and unions of two real types are not logical types.
- A `Struct` or custom scalar must be a top-level importable class.
- Generated source always renders `Field[T]`; observed nullability is provenance, never an optional annotation.
- A computed field annotation is not a second schema; it follows its selection.
- A source relation group is a catalog, not a union, and each member relation names its own asset.
- Use `drop_null_items()` to remove null items before supplying an array to a graph property.
- The data language validates shape; the grain belongs to the row source.
- A `FieldDefinition` describes one value; it does not change the read type, which stays owned by the source or the selection.
- A `Stage` is recorded with internal visibility under `derived_relations`; it is plan lineage for composing relations, not a public binding input.
- A relation contract's identity is the relation's; a record key belongs to the binding.
- A relation stores no owner and no consumer list. Ownership is read from the plan, and provenance from the bindings that read it.

## Rationale

Data declarations keep the row contract separate from the mapping, so every value has one type and one owner for absence. A single `Field[T]` spelling prevents a second nullable schema from drifting from the source, while `computed_field` makes every derived value traceable to a selection. A published relation is also a contract: its grain, identity, purpose and limits are readable without the pipeline that computes it, and its record-agnostic shape is what lets a binding be a fulfilment rather than a copy.

## Next

[Data subject](/appendix/subjects/data) — the hub for this subject.
