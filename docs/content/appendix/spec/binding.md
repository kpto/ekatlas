---
title: Binding specification
summary: A binding states how a published relation fulfils a record's purpose and requires a meaning with a purpose of its own.
section: spec
perspective: spec
subject: binding
spec: SPEC-006
order: 60
status: normative
verified: 2026-11-15
sources:
  - kg_build_system/distribution/languages/binding/service/public/builders.py
  - kg_build_system/distribution/languages/binding/service/_private/factories.py
  - kg_build_system/distribution/languages/binding/service/_private/symbols.py
  - kg_build_system/distribution/languages/binding/service/_private/transcription.py
  - kg_build_system/distribution/languages/binding/model/public/values.py
evidence:
  - tests/test_authoring_api.py
  - tests/distribution/test_binding_meaning.py
  - tests/distribution/test_typed_refs.py
  - docs/content/appendix/reference/bindings.md
---

<!-- BEGIN GENERATED:views -->
<div class="kb-views"><span class="kb-views-subject">Bindings</span><a href="/appendix/subjects/binding">Overview</a><a href="/book/part-2/08-binding">Guide</a><a href="/appendix/spec/binding" class="active">Spec</a><a href="/appendix/reference/api">API</a><a href="/appendix/philosophy/binding-is-fulfilment">Philosophy</a><a href="/appendix/review/contracts">Review</a></div>
<!-- END GENERATED:views -->

## Requirement

- **R1.** `node_binding` MUST target a concrete `Node`; `edge_binding` MUST target a concrete `Edge`. An abstract category, a template or the wrong component kind MUST be refused.
- **R2.** A binding MUST use exactly one form: direct `build_key` plus `properties`, or row-derived `rows` plus `bind`. Supplying both forms, or only half of either, MUST be refused.
- **R3.** `rows=` MUST accept a bindable `RelationRowSource` or a derived row-source value; it MUST refuse a `StageRowSource` and MUST NOT accept a `SourceRelation` or `DerivedRelation` class. `bind` MUST return `NodeValues` for a node and `EdgeValues` for an edge.
- **R4.** Authors SHOULD use a present graph-scalar `Selection` for each build key. The factory refuses nullable keys, arrays and bare literals; its scalar check also admits present struct selections. Narrow a nullable source key with `alter_rows().drop_null()` or deliberately default it. Do not rely on struct-key acceptance; see [open specification questions](/appendix/review/open-spec-questions).
- **R5.** Authors MUST supply one value for every declared property, including inherited properties. The factory rejects missing or extra properties, bare values and mismatched base types. Supply a present selection for a present slot: the factory's compatibility check also admits a nullable selection with the same base type, and the execution guard follows the selection's type. Do not rely on this acceptance; see [open specification questions](/appendix/review/open-spec-questions).
- **R6.** An edge binding MUST supply its own key, a `source_build_key` and a `target_build_key`. The factory rejects nullable endpoint selections. Use `alter_rows().drop_null()` to filter rows with absent endpoints explicitly. If an endpoint selection typed as present evaluates to null, the runtime guard fails the build. See [open specification questions](/appendix/review/open-spec-questions).
- **R7.** A `source_node` or `target_node` token MUST be supplied when the declared side is abstract, MUST name a concrete node equal to or descending from that category, and MUST be an `endpoint(...)` token rather than a raw class. A concrete side MAY supply a token.
- **R8.** The digest is the first 16 hexadecimal characters of SHA-256 over the canonical binding document with `name` and `python_ref` removed. The optional display name also prefixes the symbol key (`name:digest`). Linking refuses distinct declarations with the same symbol key; otherwise identical bindings with different names may both survive. See [open specification questions](/appendix/review/open-spec-questions).
- **R9.** Count one binding record per row after row effects, before downstream deduplication or merging. The planner can filter or expand rows from binding selections. Authors SHOULD put grain-changing transformations in a derived relation or row source so the binding's fulfilment remains explicit. See [open specification questions](/appendix/review/open-spec-questions).
- **R10.** A binding MUST be the only declaration that imports both a data row source and a graph component; topology MUST NOT import data. Binding construction requires a `Meaning` with a `Purpose`. In review, that purpose MUST name the record's use in a clause, say how the relation answers it — which relation, at which grain, identity and coverage — and state where it falls short. A row recipe or a restatement of the record purpose fails review. The binding owns neither side's meaning. See [open specification questions](/appendix/review/open-spec-questions).
- **R11.** A binding MUST read public relation inputs only. Passing a `StageRowSource` directly to `rows=` is refused at construction and by the type checker. Blueprint validation also rejects scans of internal relations in a composed `rows=` plan. That scan check does not guarantee stage refusal in key or property expressions or their lookup targets. For contract omission on a directly bound source, see [Data R12](/appendix/spec/data). See [open specification questions](/appendix/review/open-spec-questions).
- **R12.** Review MUST judge whether the relation grain matches the record grain, the relation carries the record identity, its coverage matches the record purpose, and its meaning fits the record meaning. A failed structural check requires revisiting the design. The factory checks for the presence of a purpose; it does not make these judgements. See [open specification questions](/appendix/review/open-spec-questions).

## Evidence

| Evidence | Proves |
| --- | --- |
| `tests/test_authoring_api.py` | `rows=` accepts a row source and refuses the declaration class; the bind callable receives a typed row and returns `NodeValues`. |
| `tests/distribution/test_binding_meaning.py` | Construction refuses absent or claims-only meaning, and a meaning with a purpose reaches the DTO and rendered source. |
| `tests/distribution/test_typed_refs.py` | A binding references its topology target, data source and expression operations as typed refs; the blueprint round-trips those references. |
| `docs/content/appendix/reference/bindings.md` | The factory arguments, key and property rules, endpoint tokens, identity inputs and duplicate refusal. |

## API

| Public name | Role |
| --- | --- |
| `node_binding(...)` | Maps one row context onto one concrete node. |
| `edge_binding(...)` | Maps one row context onto one concrete edge with two endpoint keys. |
| `rows` | A bindable published-relation or derived row source; a `StageRowSource` is refused. |
| `NodeValues(build_key, properties)` | The row-derived node key and property values. |
| `EdgeValues(build_key, source_build_key, target_build_key, properties)` | The row-derived edge key, endpoint keys and property values. |
| `NodeBinding[N]` / `EdgeBinding[E]` | Frozen binding results accepted by compile. |
| `BindingOptions(annotations=..., meaning=...)` | Portable metadata attached to one binding. |
| `PythonRef` | Module, qualified name and signature for Python mode; excluded from the digest. |
| `endpoint(target)` / `Endpoint[N]` | A concrete node token for an abstract declared side. |
| `build_key` | The present scalar selection that identifies one record. |
| `source_build_key` / `target_build_key` | The edge's endpoint selections, each a present scalar. |
| `name` | A display handle that prefixes the symbol key but stays outside the digest. |
| `meaning` | One required declaration value describing the fulfilment; it must carry a purpose. |

## Limits

- A binding cannot merge or deduplicate records. Duplicate keys survive until a deduplication or merge planner runs.
- A property cannot be omitted because it is usually null. Nullability is declared at topology and supplied as a nullable selection.
- `alter_rows().drop_null()` filters the whole row, not one property. Use `default_to(...)` when the row remains meaningful without the value.
- Python mode carries a module and qualified name, not a callable body. It is an execution mode, not an escape from the declarative model.
- Binding identity includes the row plan and the fulfilment meaning. Two similar bindings over different grains or different purposes are different identities.
- Bindings are discovered as module-level values. A binding created inside a function or stored only in a container is not discovered.
- A binding has no description. `name` names a producer; annotations record facts about the binding.
- A simple one-to-one fulfilment is legal. A vacuous one is not: if the relation already carries the record's key, properties or endpoints, the design happened on the relation side and the binding is a copy.
- Review checks that the relation remains record-agnostic and that its coverage and meaning fit the proposed use.
- A binding purpose is not a local purpose under the graph. It states the adequacy between two peer purposes.

## Rationale

The binding is the fulfilment where a published relation is offered to a record. Stating grain and coverage keeps row effects visible, and supplying one value per property makes the mapping complete. A purpose makes the adequacy claim reviewable.

## Next

Read the [binding subject](/appendix/subjects/binding) for the authoring-level view.
