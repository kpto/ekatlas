# Documentation site

The Quartz multi-perspective knowledge base for **Easpel Knowledge Atlas**, rooted in [`content/`](content/). See [`STYLE.md`](STYLE.md) for voice, link and section conventions.

## Structure

The site exposes the same argument through role-specific perspectives:

| Path | Perspective | Role |
| --- | --- | --- |
| `content/index.md` | Front door | Introduces the dual-track argument, two axes + fulfilment, and every perspective. |
| `content/book/` | Sequential guide | Four-part walkthrough over the monitored-estate example (`intent.md` + Parts I–IV). |
| `content/appendix/subjects/` | Subject hubs | Generated from `content/subjects.yml`; links *Overview · Guide · Spec · API · Philosophy · Review* per topic. |
| `content/appendix/philosophy/` | Concepts & stance | Why a graph is an argument, meaning-first rules and anti-patterns. |
| `content/appendix/reference/` | Public reference | Authoring types, `ekatlas` CLI, viewers, iteration ledger, OpenCode plugin, documents and failures. |
| `content/appendix/spec/` | Specifications | Normative `SPEC-*` requirements, `evidence` paths and limits. |
| `content/appendix/kernel/` & `framework/` | Easpel & composition | Six Easpel extension protocols and the default graph distribution. |
| `content/appendix/developer/` | Developer interfaces | Internal protocols, DTOs, package zones and contract tests. |
| `content/appendix/review/` | Review & evidence | Architecture, invariants, limits, decisions, verification and drift. |

## Serve

```console
cd docs
./serve.sh
```

Open <http://localhost:8080>.

`./serve.sh` is the preview. Do not use `python -m http.server`: Quartz routes
are extensionless and a plain static file server returns 404 for them.

## Check, generate and build

```console
cd docs
./check.sh      # structure, links, specs, frontmatter, stale words and generated blocks
./generate.sh   # regenerate subject hubs, index pages and evidence blocks via scripts/kb.py
./build.sh      # build static Quartz output in public/
./verify.sh     # diagrams, generation, check and static build
```

Run `./check.sh` (or `uv run python docs/scripts/kb.py check` from the repository root) after any content edit. Do not hand-edit `generated: true` pages or `<!-- BEGIN GENERATED:... -->` blocks; update `content/subjects.yml` or the source page and run `./generate.sh`.
