import { describe, expect, it } from "vitest";

import {
  constitutionModel,
  contributionModel,
} from "../detail/model/constitution";
import { buildConstitutionScene } from "../detail/view/constitutionScene";
import { buildViewerIndex } from "../lib/indexes";
import { loadSnapshotFromObject } from "../lib/load";
import { contractSnapshot } from "./fixtures";

/**
 * A published relation is often declared over a private stage. The stage is
 * mechanics, not a component of the argument, so the constitution must read
 * through it to the relations and assets the published relation actually
 * depends on — and the contribution of a relation must name the published
 * relation that reads it, not the stage in between.
 */

const derived = contractSnapshot.blueprint.data?.derived_relations ?? [];
const defectProjection = derived.find((item) => item.name === "defect")!;

const stageIndex = buildViewerIndex(
  loadSnapshotFromObject({
    ...contractSnapshot,
    blueprint: {
      ...contractSnapshot.blueprint,
      data: {
        ...contractSnapshot.blueprint.data,
        derived_relations: [
          {
            ...defectProjection,
            row_source: {
              kind: "scan",
              relation: ["data", "relation", "defect_stage"],
            },
          },
          {
            name: "defect_stage",
            visibility: "internal",
            definition: {
              grain: "one defect row per survey",
              identity: ["survey_id"],
            },
            row_source: { kind: "scan", relation: ["data", "relation", "surveys"] },
            columns: [],
            annotations: [],
          },
        ],
      },
    },
  }),
);

describe("constitution through a private stage", () => {
  it("shows the relations and asset a published relation reads through a stage", async () => {
    const model = constitutionModel(stageIndex, {
      level: "projection",
      component: "defect",
    });
    expect(model.relation.map((branch) => branch.node.name)).toEqual([
      "surveys",
    ]);
    expect(model.relation[0].node.kind).toBe("relation");
    expect(model.relation[0].children.map((child) => child.node.name)).toEqual([
      "estate",
    ]);
    // The private stage is mechanics, not a component.
    expect(JSON.stringify(model.relation)).not.toContain("defect_stage");

    const scene = await buildConstitutionScene(model);
    expect(scene.nodes.some((entry) => entry.node.name === "surveys")).toBe(
      true,
    );
    expect(scene.notes.some((note) => note.text.includes("No component"))).toBe(
      false,
    );
  });

  it("names the published consumer of a relation read through a stage", () => {
    const model = contributionModel(stageIndex, {
      level: "relation",
      component: "surveys",
    });
    expect(model.relation.map((branch) => branch.node.name)).toEqual(["defect"]);
    expect(model.bindings.map((binding) => binding.index)).toEqual([0]);
    expect(JSON.stringify(model.relation)).not.toContain("defect_stage");
  });
});
