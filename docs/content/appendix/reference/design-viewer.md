---
title: Design viewer
summary: Inspect the authored graph, its relation and binding provenance, and the compiled workflow from one snapshot.
section: reference
perspective: reference
order: 183
status: normative
verified: 2026-11-26
sources:
  - viewer/design/lib/load.ts
  - viewer/design/workbench/
  - viewer/design/tutorial/
  - viewer/design/detail/
  - viewer/design/workflow/
---

## Surface

The design viewer reads a build artifact and presents the graph's declared meaning, its data sources and fulfilment, and the steps that produce it. Open it with `ekatlas view`, or open `/` on the host started by `ekatlas console` or `ekatlas up`. See [Serving the viewers](/appendix/reference/serving-viewers) for command examples and snapshot selection.

| Entry | What it shows |
| --- | --- |
| Tutorial | The initial document. It introduces the Explorer, Graph, a record's constitution and Workflow. **Open Graph** opens the graph alongside the tutorial. |
| Graph | The graph declaration. Its first card, **Visualiser**, shows the topology; **Meaning**, **Coverage** and **Involved steps** give the declaration and evidence behind it. |
| Workflow | The workflow collection. Its **Visualiser** starts at component level. Select a component and use **Open step group** to see its steps. |
| Explorer view — Argument | The graph declaration and its topology: abstract categories, nodes, edges and their properties. A foldable card: its header folds the pane, and a row opens the document it names; its arrow expands or folds its children. |
| Explorer view — Evidence | Assets, source relations, derived relations, bindings and the workflow components and steps. A foldable card: its header folds the pane, and a row opens the document it names; its arrow expands or folds its children. |
| Search row | The design search bar, above the explorer view. Focusing the field swaps the view below to the ranked documents that match the term, each row opening that document; the magnifier becomes a left arrow that returns to the explorer view. |
| Split | The divider between Argument and Evidence. Drag it to resize the two panes while both are open; the split is remembered per snapshot. |

## Details

### Navigation and inspection

- A single click in Explorer reuses the preview tab; a double click opens a permanent tab. An already-open subject reuses its tab. Middle-click a concept reference to open it in the background, or a closable tab to close it.
- **Back** and **Forward** walk view history. A closed document reached through history reopens as a preview. Closing the last document returns to the tutorial.
- `Ctrl/Cmd+K` opens the command palette; `Ctrl/Cmd+B` toggles Explorer; `Alt+Left` and `Alt+Right` navigate history.
- Hovering a graph entity previews it in **Inspect**. Selecting it keeps it in the inspector until selection is cleared. Inspection stays in the visualiser; opening a subject document is an explicit action.
- Pan, zoom, fit, labels and visibility controls belong to the visualisation they change. In Workflow, selecting a component highlights its connections; entering its step group requires a separate action.

### Reading a document

Subject pages use a horizontal deck. The index above the deck opens a card. Available cards depend on the subject and the snapshot.

| Card | Question it answers |
| --- | --- |
| Constitution | What declarations supply this subject? A record traces its graph ancestry and bindings back through relations to assets. A relation traces the sources it reads. |
| Contribution | What uses this subject immediately? For example, an asset supplies source relations and a binding supplies a record. |
| Meaning, Properties, Fields | What does the declaration state, and which members does it expose? Node and edge members are properties; relation members are fields. |
| Connections, Bindings, Expression | Which edges meet this record, which bindings supply it, or how does a binding compute its values? |
| Involved steps | Which compiled steps participate? The workflow is narrowed to the subject; an empty card explains when no steps resolve. |

A collection's **Items** opens the individual documents. Concepts shown as pills preview their identity and meaning on hover or focus; clicking a pill opens the concept's own document.

### Artifact boundary

The browser reads `/snapshot` by default. `?snapshot=<url>` selects a different reachable JSON or gzip URL. The loader accepts a blueprint, a workflow plan, or a viewer snapshot. A plan can carry its graph in `provenance.blueprint`; a bare blueprint does not contain a workflow. A viewer snapshot can include a report and meta-graph data.

The viewer displays what the artifact contains, including missing meaning or provenance. It does not execute a build or edit declarations, and it has no bundled project dataset or file picker. The loader recognizes some older snapshot member names for display; this does not define a migration path for framework documents. See [Documents](/appendix/reference/documents) for the Python artifacts.

### Source layout

`viewer/design/workbench/` owns the document shell and tab state; `topology/` and `workflow/` own visualisation features; `detail/` owns subject documents; and `lib/` loads and indexes artifacts. Both apps consume `@ekatlas/design` from `viewer/shared/`: CSS tokens, JavaScript theme values, and shared primitives for panels, rows, inputs and controls.
