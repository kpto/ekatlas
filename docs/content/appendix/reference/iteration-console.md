---
title: Iteration console
summary: Read the revision lineage, dependency graph and typed event catalogue of a project.
section: reference
perspective: reference
order: 184
status: normative
verified: 2026-11-26
sources:
  - viewer/console/app/
  - kg_build_system/cli/service/_private/console.py
  - kg_build_system/iteration/
---

## Surface

The console reads a project's [iteration ledger](/appendix/reference/iteration). It opens at `/console/` on **Iteration**. The [design viewer](/appendix/reference/design-viewer) is a separate page at `/` on the same host.

| View | What it shows |
| --- | --- |
| Iteration | Revision lineage, starting from the beginning event and showing the newest revision at the top. |
| Revisions | Recorded builds and the proposals they implement. |
| Eval designs and Eval runs | Evaluation protocols and their results for specific revisions. |
| Findings and Proposals | Observations and proposed changes, with their typed links to other events. |

To open the console and design viewer together, run `kbs up --project PATH`. To open just the console in the browser, run `kbs console --project PATH`. See [Serving the viewers](/appendix/reference/serving-viewers) for the host and development options.

## Details

### Read a revision

1. In **Iteration**, follow lineage links from the beginning to a revision. They represent the proposals a later revision implements. A revision card counts the events it consumed; the latest is highlighted and a dangling revision has a dashed outline.
2. Click a card to open its structured event detail. On a revision, choose **open focused view** to display its dependency graph.
3. Use the dependency graph's pan, zoom and **Fit** controls independently of the lineage view. The walk stops at earlier revisions and shows relevant evaluation runs and external references. Dotted lines show named references, fine dashes show external references, and gold lines show outcomes.
4. Use the catalogue tabs to browse by event type. A card title opens its detail; a typed link jumps to the referenced event's catalogue entry.

With no revision lineage to show, the console displays an empty state. Record ledger events with the `kbs` commands listed in the [iteration ledger reference](/appendix/reference/iteration). The console does not write events or maintain historical copies of the design viewer.

### Read endpoints

| GET | Result |
| --- | --- |
| `/console/api/relations` | Typed event catalogue and timeline. |
| `/console/api/config` | Project and ledger configuration. |
| `/console/api/revisions` | Revision lineage and structured event details. |
| `/console/api/revisions?focus=<id>` | Dependency view for one event identifier. |
| `/snapshot` | Artifact read by the separate design viewer. |

The console is a static Next export. Its frontend lives under `viewer/console/app/`; the Python host owns ledger access and the read endpoints. Both frontends share the `@kbs/design` tokens and primitives.
