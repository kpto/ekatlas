import { describe, expect, it } from "vitest";

import { contractIndex, contractSnapshot } from "./fixtures";
import { createWorkbenchState, workbenchReducer } from "../workbench/store";
import {
  documentTitle,
  subjectTitle,
  type WorkbenchState,
} from "../workbench/types";

function state(): WorkbenchState {
  return createWorkbenchState(contractSnapshot, contractIndex);
}

function activeTitle(current: WorkbenchState): string | undefined {
  const tab = current.tabs.find((candidate) => candidate.id === current.activeTabId);
  return tab ? documentTitle(tab.document) : undefined;
}

const initialTitle = documentTitle(state().tabs[0].document);

const defectNode = {
  kind: "node" as const,
  level: "node" as const,
  component: "defect",
  name: "defect",
};

const defectProperty = {
  kind: "property" as const,
  level: "property" as const,
  component: "defect",
  property: "title",
  name: "defect.title",
};

describe("workbench documents and geometry", () => {
  it("starts with the tutorial and no permanent visualisation tabs", () => {
    const initial = state();
    expect(initial.tabs).toHaveLength(1);
    expect(initial.tabs[0]).toMatchObject({
      id: "tutorial",
      document: { kind: "tutorial" },
    });
    expect(initial.tabs[0].pinned).toBeUndefined();
    expect(activeTitle(initial)).toBe("Tutorial");
    expect(initial.inspection).toBeUndefined();
    expect(initial.layout.sidebarWidth).toBe(300);
  });

  it("resizes one geometry for every document", () => {
    const current = workbenchReducer(state(), {
      type: "set-layout",
      patch: { sidebarWidth: 348 },
    });
    expect(current.layout.sidebarWidth).toBe(348);
  });

  it("clamps the side-bar width", () => {
    const current = workbenchReducer(state(), {
      type: "set-layout",
      patch: { sidebarWidth: 999 },
    });
    expect(current.layout.sidebarWidth).toBe(520);
  });

  it("clamps the explorer split and keeps the default", () => {
    expect(state().layout.explorerSplit).toBe(0.45);
    const high = workbenchReducer(state(), {
      type: "set-layout",
      patch: { explorerSplit: 2 },
    });
    expect(high.layout.explorerSplit).toBe(0.85);
    const low = workbenchReducer(state(), {
      type: "set-layout",
      patch: { explorerSplit: 0 },
    });
    expect(low.layout.explorerSplit).toBe(0.15);
  });

  it("opens the graph declaration as one reusable detail document", () => {
    const current = workbenchReducer(state(), {
      type: "open-tab",
      input: {
        selection: {
          kind: "graph",
          component: "fixture_graph",
          name: "fixture_graph",
        },
      },
    });
    expect(current.tabs).toHaveLength(2);
    expect(documentTitle(current.tabs[0].document)).toBe("Tutorial");
    expect(documentTitle(current.tabs[1].document)).toBe("fixture_graph");
    expect(current.activeTabId).toBe(current.tabs[1].id);
  });

  it("opens the graph from the tutorial with the tutorial still open", () => {
    const current = workbenchReducer(state(), { type: "show-graph" });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      "Tutorial",
      "fixture_graph",
    ]);
    expect(activeTitle(current)).toBe("fixture_graph");
    expect(current.inspection).toBeUndefined();
    const again = workbenchReducer(current, { type: "show-graph" });
    expect(again.tabs).toHaveLength(2);
  });

  it("reuses one preview tab for single-click navigation", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode, preview: true },
    });
    expect(current.tabs).toHaveLength(2);
    expect(current.tabs[1].preview).toBe(true);

    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty, preview: true },
    });
    expect(current.tabs).toHaveLength(2);
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect.title",
    ]);
    expect(activeTitle(current)).toBe("defect.title");
    expect(current.tabs[1].preview).toBe(true);
  });

  it("keeps preview ids unique when the shown subject changes", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode, preview: true },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty, preview: true },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectNode },
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect.title",
      "defect",
    ]);
    expect(new Set(current.tabs.map((tab) => tab.id)).size).toBe(3);
  });

  it("promotes a preview tab when the document is opened explicitly", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode, preview: true },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectNode },
    });
    expect(current.tabs).toHaveLength(2);
    expect(current.tabs[1].preview).toBeUndefined();
  });

  it("pins a preview tab into a permanent document", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode, preview: true },
    });
    const previewId = current.activeTabId;
    current = workbenchReducer(current, { type: "pin-tab", tabId: previewId });
    expect(current.tabs[1].preview).toBeUndefined();

    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty, preview: true },
    });
    // The former preview was pinned, so the new preview needs its own tab.
    expect(current.tabs).toHaveLength(3);
  });

  it("inspects without opening a document", () => {
    const inspected = workbenchReducer(state(), {
      type: "inspect",
      selection: defectNode,
    });
    expect(inspected.tabs).toHaveLength(1);
    expect(inspected.inspection).toMatchObject(defectNode);
    expect(inspected.activeTabId).toBe(inspected.tabs[0].id);
  });

  it("opens and reuses subject documents", () => {
    const opened = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    expect(opened.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect",
    ]);
    const again = workbenchReducer(opened, {
      type: "open-tab",
      input: { selection: defectNode },
    });
    expect(again.tabs).toHaveLength(2);
  });

  it("deduplicates equivalent explorer and pill selections", () => {
    // The Explorer supplies a display name and level; a pill supplies the
    // component alone. They are the same document and must reuse one tab.
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: {
        selection: { kind: "node", level: "node", component: "defect" },
        preview: true,
      },
    });
    expect(current.tabs).toHaveLength(2);
    expect(
      current.tabs.filter((tab) => documentTitle(tab.document) === "defect"),
    ).toHaveLength(1);

    current = workbenchReducer(current, {
      type: "open-tab",
      input: {
        selection: {
          kind: "edge",
          level: "edge",
          component: "target_belongs_to_class",
          name: "target_belongs_to_class",
        },
      },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: {
        selection: {
          kind: "edge",
          level: "edge",
          component: "target_belongs_to_class",
        },
        preview: true,
      },
    });
    expect(
      current.tabs.filter(
        (tab) => documentTitle(tab.document) === "target_belongs_to_class",
      ),
    ).toHaveLength(1);
  });

  it("deduplicates a property with or without its qualified display name", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectProperty },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: {
        selection: {
          kind: "property",
          level: "property",
          component: "defect",
          property: "title",
          name: "title",
        },
      },
    });
    expect(current.tabs).toHaveLength(2);
    expect(activeTitle(current)).toBe("defect.title");
  });

  it("walks back and forward across documents", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty },
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect",
      "defect.title",
    ]);

    current = workbenchReducer(current, { type: "back" });
    expect(activeTitle(current)).toBe("defect");

    current = workbenchReducer(current, { type: "forward" });
    expect(activeTitle(current)).toBe("defect.title");
  });

  it("updates the active document without a history step", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    const historyLength = current.history.length;
    current = workbenchReducer(current, {
      type: "set-selection",
      selection: defectProperty,
    });
    expect(current.history).toHaveLength(historyLength);
    expect(activeTitle(current)).toBe("defect.title");
  });

  it("closes a subject document and falls back to the previous document", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty },
    });
    const propertyId = current.activeTabId;
    current = workbenchReducer(current, { type: "close-tab", tabId: propertyId });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect",
    ]);
    expect(activeTitle(current)).toBe("defect");
  });

  it("opens a background tab without changing the active view", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode, background: true },
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect",
    ]);
    expect(activeTitle(current)).toBe(initialTitle);
    expect(current.history).toHaveLength(1);

    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty, background: true },
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect",
      "defect.title",
    ]);
    expect(activeTitle(current)).toBe(initialTitle);
    expect(current.history).toHaveLength(1);

    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectNode },
    });
    expect(activeTitle(current)).toBe("defect");
    expect(current.tabs).toHaveLength(3);
  });

  it("reopens a closed view when history reaches it", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty },
    });
    const nodeTab = current.tabs.find(
      (tab) => documentTitle(tab.document) === "defect",
    );
    expect(nodeTab).toBeTruthy();
    current = workbenchReducer(current, {
      type: "close-tab",
      tabId: nodeTab!.id,
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect.title",
    ]);
    expect(current.history).toHaveLength(3);

    current = workbenchReducer(current, { type: "back" });
    expect(activeTitle(current)).toBe("defect");
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect.title",
      "defect",
    ]);
    expect(
      current.tabs.find(
        (tab) => documentTitle(tab.document) === "defect",
      )?.preview,
    ).toBe(true);
    expect(current.historyIndex).toBe(1);

    current = workbenchReducer(current, { type: "forward" });
    expect(activeTitle(current)).toBe("defect.title");
  });

  it("reopens the closed active view from history", () => {
    let current = workbenchReducer(state(), {
      type: "open-tab",
      input: { selection: defectNode },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: { selection: defectProperty },
    });
    const propertyTab = current.tabs.find(
      (tab) => documentTitle(tab.document) === "defect.title",
    );
    expect(propertyTab).toBeTruthy();
    current = workbenchReducer(current, {
      type: "close-tab",
      tabId: propertyTab!.id,
    });
    expect(activeTitle(current)).toBe("defect");

    current = workbenchReducer(current, { type: "back" });
    expect(activeTitle(current)).toBe("defect.title");
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "defect",
      "defect.title",
    ]);
    expect(
      current.tabs.find(
        (tab) => documentTitle(tab.document) === "defect.title",
      )?.preview,
    ).toBe(true);
  });

  it("titles a step document by its step name", () => {
    expect(
      subjectTitle({
        kind: "step",
        component: "core",
        name: "binding.0",
        stepId: ["core", "binding.0"],
      }),
    ).toBe("binding.0");
  });

  it("keeps two bindings of one record as distinct documents", () => {
    let current = state();
    current = workbenchReducer(current, {
      type: "open-tab",
      input: {
        selection: {
          kind: "binding",
          component: "defect",
          name: "binding #0",
          bindingIndex: 0,
        },
      },
    });
    current = workbenchReducer(current, {
      type: "open-tab",
      input: {
        selection: {
          kind: "binding",
          component: "defect",
          name: "binding #1",
          bindingIndex: 1,
        },
      },
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      initialTitle,
      "binding #0",
      "binding #1",
    ]);
    expect(subjectTitle({
      kind: "binding",
      component: "defect",
      name: "#1",
      bindingIndex: 1,
    })).toBe("binding #1");
  });

  it("opens a virtual collection as its own document", () => {
    const current = workbenchReducer(state(), {
      type: "open-tab",
      input: {
        selection: {
          kind: "collection" as const,
          collection: "derivedRelations" as const,
          name: "Derived relations",
        },
        preview: true,
      },
    });
    expect(activeTitle(current)).toBe("Derived relations");
    expect(current.tabs.at(-1)?.document).toMatchObject({
      kind: "subject",
      selection: { kind: "collection", collection: "derivedRelations" },
    });
  });

  it("keys a collection document by its collection and component", () => {
    const derived = workbenchReducer(state(), {
      type: "open-tab",
      input: {
        selection: { kind: "collection", collection: "derivedRelations" },
      },
    });
    const component = workbenchReducer(derived, {
      type: "open-tab",
      input: {
        selection: {
          kind: "collection",
          collection: "workflow",
          component: "duckdb",
        },
      },
    });
    expect(component.tabs).toHaveLength(3);
    expect(activeTitle(component)).toBe("duckdb");
  });

  it("does not pin the tutorial and keeps it when the graph closes", () => {
    const initial = state();
    expect(initial.tabs[0].pinned).toBeUndefined();
    const opened = workbenchReducer(initial, { type: "show-graph" });
    const graphTab = opened.tabs.find(
      (tab) =>
        tab.document.kind === "subject" &&
        tab.document.selection.kind === "graph",
    )!;
    const closed = workbenchReducer(opened, {
      type: "close-tab",
      tabId: graphTab.id,
    });
    expect(closed.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      "Tutorial",
    ]);
    expect(activeTitle(closed)).toBe("Tutorial");
  });

  it("returns to the tutorial when the last document closes", () => {
    let current = workbenchReducer(state(), { type: "show-graph" });
    const tutorial = current.tabs.find(
      (tab) => tab.document.kind === "tutorial",
    )!;
    current = workbenchReducer(current, {
      type: "close-tab",
      tabId: tutorial.id,
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      "fixture_graph",
    ]);

    current = workbenchReducer(current, {
      type: "close-tab",
      tabId: current.activeTabId,
    });
    expect(current.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      "Tutorial",
    ]);
    expect(current.tabs[0].document).toEqual({ kind: "tutorial" });
    expect(activeTitle(current)).toBe("Tutorial");

    // The closed graph stays in history and reopens as a preview view.
    const back = workbenchReducer(current, { type: "back" });
    expect(activeTitle(back)).toBe("fixture_graph");
    expect(back.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      "Tutorial",
      "fixture_graph",
    ]);
    expect(
      back.tabs.find(
        (tab) => documentTitle(tab.document) === "fixture_graph",
      )?.preview,
    ).toBe(true);
  });

  it("keeps the tutorial when it is the only document", () => {
    const initial = state();
    const closed = workbenchReducer(initial, {
      type: "close-tab",
      tabId: initial.activeTabId,
    });
    expect(closed).toBe(initial);
    expect(closed.tabs.map((tab) => documentTitle(tab.document))).toEqual([
      "Tutorial",
    ]);
  });
});
