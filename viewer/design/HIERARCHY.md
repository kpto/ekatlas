# Easpel Knowledge Atlas viewer hierarchy

The viewer is one workbench with one document tab strip and one collapsible
side-bar section. The visual rules are in `DESIGN_LANGUAGE.md`, the detail content contract is
in `DETAIL_CONTENT.md`, and the skin is in `DESIGN_BLENDER.md`; this file states
the structure.

## Ladder

```text
Window        the Easpel Knowledge Atlas viewer
  Document    Graph | Workflow | Subject document: what the editor renders
    Side bar  Explorer: design navigation, not a mode
      View    Explorer view (Argument and Evidence) or the search result view
        Pane  Argument or Evidence in the explorer view
          Section one group inside a pane
            Row   one node, relation, property, step, claim, frame or asset
              Field one value
```

A level may be absent. It is never reordered or nested inside the same kind.

## Window

| Region | Contents | Owner |
| --- | --- | --- |
| Side bar | a search row above the explorer view (**Argument** and **Evidence**) or the search result view; the hide-side-bar control sits at the right of the search row | `workbench/SideBar` |
| Editor | document tabs with the show-side-bar control at the left of the strip while the side bar is hidden, and one mounted pane per document | `workbench/EditorArea` |

The side bar is 220–520 px wide and is the only resizable panel. One
`WorkbenchLayout` is persisted per snapshot: the side-bar width and the explorer
split. Side-bar
visibility is shell state;
the search-row control (or, while the side bar is hidden, the control at the
left of the tab strip) and `Cmd/Ctrl+B` change it, not panel purpose. There is no
window header or status bar. The Graph document owns its floating Inspector
window; there is no bottom panel.

## Explorer view

| Part | Contents |
| --- | --- |
| Search row | the design search bar, above the view and not inside it. The magnifier sits outside the field on its left and becomes a left arrow while the field is focused, which returns to the explorer view. |
| **Argument** | the graph declaration and the topology: abstract categories, nodes, edges and their properties. A context menu jumps a graph subject to the Graph. |
| **Evidence** | assets, source relations, derived relations, bindings and the workflow components and their step catalogue. A selected workflow component expands its step group; an explicit collapse sticks until the active subject changes. Source relations, derived relations and bindings are outline groups; each row opens its own document. |

The search row sits above the view, not inside it. Focusing the field swaps the
view below to the ranked documents that match the term; the left arrow, or
`Escape`, returns to the explorer view and clears the field. Each pane in the
explorer view is a foldable rounded card: its header folds the body, and the
divider between Argument and Evidence is draggable to resize them while both are
open; the split is user state and never changes with the document. Argument and
Evidence always state the whole design. A visualisation
carries the controls that change it: the Graph has a compact toolbar and a View
popover, and the Workflow has a filter bar. A tab is a standalone document that
retains its editor state and scroll position.

## Documents and tabs

| Document | Editor |
| --- | --- |
| **Graph detail** | the graph declaration as a detail deck: banner extent and licence, Meaning, Coverage and Involved steps; opened from the graph item above the Explorer layers |
| **Graph** (pinned) | shared visualisation frame with a header (view name, visible node/link counts, **Inspect** toggle) above a D3 force canvas; bottom-left zoom/Fit navigation; floating Inspector shows graph purpose/overview when nothing is selected, or the selected entity's identity, properties and meaning; clicking empty space deselects |
| **Workflow** (pinned) | compositor-style component graph in the same visualisation frame; the header names the workflow or focused component, states component or step counts and carries step-group actions; selecting a component and using **Open step group** drills into its step-level flow graph with one block per dependency layer, a large layer wrapping into aligned sub-columns, and boundary components aligned to the steps they feed; selecting a component, step or boundary node highlights its incident links and dims the other nodes in the same graph view, and entering another step group requires **Open step group**; drag to pan, wheel to zoom, Fit in the navigation cluster resets; Back returns to components; the Workflow filter bar narrows the step graph |
| **Step** | one workflow step's instruction, payload, openings, connections and blueprint bindings on the same detail surface as node and subject documents; opened from the workflow section of Explorer |
| **Source relation** | a source relation's identity, contract, owning asset, columns, its Constitution (current purpose and fulfilment as the two top boxes on opposite sides of the separator, bound records, relation and asset branches), its full meaning in the Meaning band and its Bindings table; the effective licence is in the banner. Its bindings carry the expressions and build steps. |
| **Derived relation** | a derived relation's identity, contract, columns, row source, its Constitution (current purpose and fulfilment as the two top boxes on opposite sides of the separator, bound records, relation and asset branches), its full meaning in the Meaning band and its Bindings table; the effective licence is in the banner. Its bindings carry the expressions and build steps. |
| **Binding** | one binding's Meaning (when present), Expression and Involved steps on the same detail surface; the banner states record, writes, identity, rows read, step and output; opened from the Explorer Bindings group, a record's Bindings table or a binding pill |
| **Subject** (node, edge, property, asset, abstract) | Meaning first, then the Constitution tree (current subject's purpose and fulfilment as the two top boxes on opposite sides of the separator, a horizontal fulfilment-to-purpose arrow, graph branch from its immediate parent down to the graph purpose, relation branch with its provenance branches below, axis legends at the bottom centre of each lane; hovering a box shows its full meaning, and a label opens that level), the subject's members/properties/connections and its Bindings table; the effective licence is in the banner |

A node or property click in the canvas only changes transient inspection.
Single-clicking an Explorer row opens or reuses one preview tab; double-clicking
it, **Open Detail**, a right-click **Go to Detail**, or the command palette opens
a permanent tab. The same context menu offers **Go to Graph** for graph subjects
and **Go to Workflow** for workflow components and steps. Middle-clicking a subject or step tab closes it; the pinned Graph and
Workflow tabs cannot be closed. Every tab's pane stays mounted. Back/forward walk
the document history.

## Removed surfaces

Audit, decisions, coverage, sign-off, review sidecars, findings, severity
filters, the semantic ledger, JSON/Data tabs, Map/Explore/Review campaign,
Outliner, whole-graph Blueprint, Dossier, Build audit, Diff destination, the old
properties rail, the left activity toolbar, and the global view mode switch are not part of the viewer.
