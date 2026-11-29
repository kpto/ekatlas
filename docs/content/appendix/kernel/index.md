---
title: Appendix F · Easpel reference
summary: The Easpel protocols and model that form the extension surface beneath the default graph distribution.
section: kernel
perspective: meta
order: 0
status: normative
verified: 2026-11-10
sources:
  - ekatlas/kernel/__init__.py
  - ekatlas/kernel/service/public/pipeline.py
  - ekatlas/kernel/model/public/workflow.py
  - docs/content/appendix/developer/system-design.md
  - tests/kernel/test_toolchain_flow.py
---

<div class="kb-section-head">
  <p class="kb-kicker">Appendix F · Easpel reference</p>
  <p class="kb-lede">Easpel is the extension surface. The default graph distribution is one composition of it.</p>
</div>

## In this section

Easpel is a domain-agnostic toolchain with three verbs: it links language declarations into an opaque model, compiles that model into a workflow plan, and executes the plan through exact instruction-kind executors. It imports no distribution, graph, SQL, DuckDB, Python or generation package.

The default graph distribution — the blueprint, the graph languages, the interpreter, the core planners, the source planner and the file, meta-graph and Neo4j modules — is one composition of the Easpel protocols. It is replaceable. A new source, declaration syntax, derivation, storage engine or lifecycle resource is another composition, not a framework change.

Project-local extension is expected before an Easpel change. A project adds a value operation in `expression/`; a relation operation, source adapter or planner/executor module in `modules/`; and composes the objects in `manifest.py`. The [Extension reference](/appendix/reference/extension) states those surfaces. The six protocols below are for a different toolchain or distribution, or for a capability no project object can carry.

> **"Not in the default distribution" is not "not in the framework."**
> The default distribution is one composition of the Easpel protocols.
> A new source, syntax, derivation, engine or lifecycle resource is another
> composition, not a framework change.

### Terms

| Term | Meaning |
| --- | --- |
| Authoring surface | What a graph author writes: `SourceRelation`, `DerivedRelation`, `Field`, `Selection`, `Node`, `Edge`, `Meaning` and bindings. It guards declarations. |
| Extension surface | The Easpel protocols: `Language`, `Linker`, `Planner`, `StepExecutor`, `ResourceProvider` and `Runtime`. |
| Default distribution | One composition of the extension surface: the graph languages, blueprint, core planners, DuckDB source and targets. It is replaceable. |
| Model rule | A deliberate semantic constraint; changing it is a model change, not a new composition. Example: a graph property is scalar, so a nested object is reified. |

| Page | States | Read when |
| --- | --- | --- |
| [Easpel protocols](/appendix/kernel/protocols) | The six protocols, their supporting values and the cost of each extension. | Implementing or reviewing an extension. |
| [Easpel model](/appendix/kernel/model) | Canonical types, keys, declarations, symbols, workflow values and runtime results. | Reading an artifact value or a plan. |
| [Easpel boundaries](/appendix/kernel/boundaries) | The three verbs, the dependency spine, the zones and the tests that guard them. | Proposing a cross-package change. |

## Pages

Read [Easpel protocols](/appendix/kernel/protocols) first: it names the objects a composition supplies. [Easpel model](/appendix/kernel/model) states the values those objects exchange. [Easpel boundaries](/appendix/kernel/boundaries) states the dependency direction and the contract tests that enforce it.

Related surfaces:

- [Framework](/appendix/framework/index) — the default graph distribution as a whole.
- [Extend the toolchain](/book/part-4/01-the-kernel-and-extension) — the task guide, with a worked module example.
- [Extension specification](/appendix/spec/extension) — the requirements for composition.
- [System design](/appendix/developer/system-design) — the full internal interface, including every signature.

## Next

[Easpel protocols](/appendix/kernel/protocols) — the six protocols a composition implements.
