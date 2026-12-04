/**
 * The constitution as one directed acyclic graph: how the subject comes to be.
 *
 * A record is one DAG: its graph ancestry, its binding nodes and its relation
 * provenance are ranked and ordered by the layered layout rather than pinned
 * to a fixed side. A relation, binding or asset has the subject at the top and
 * only the declarations that produce it below. The graph is laid out by ELK as
 * a layered DAG, so ranks, ordering and edge routes are computed rather than
 * hand-placed. A declaration is one node: a source relation or asset shared by
 * several consumers appears once and carries one edge per consumer. Every edge
 * points from the supply to the consumer.
 */

import ELK, { type ElkNode } from "elkjs/lib/elk.bundled.js";

import type {
  ConstitutionBinding,
  ConstitutionFrameId,
  ConstitutionModel,
  ConstitutionNode,
  ConstitutionRelation,
} from "../model/constitution";

export interface ConstitutionSceneNode {
  id: string;
  axis: "subject" | "binding" | "graph" | "relation";
  node: ConstitutionNode;
  /** The binding's purpose, shown instead of the node's own purpose. */
  text?: string;
  /** The pill's owner and binding identity for navigation. */
  component?: string;
  bindingIndex?: number;
  stepId?: [string, string];
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConstitutionSceneEdge {
  id: string;
  source: string;
  target: string;
  path: string;
}

export interface ConstitutionSceneLabel {
  text: string;
  x: number;
  y: number;
}

export interface ConstitutionSceneNote {
  text: string;
  x: number;
  y: number;
}

/** One frame: the graph, relation, fulfilment or workflow group. */
export interface ConstitutionSceneFrame {
  id: ConstitutionFrameId;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConstitutionScene {
  nodes: ConstitutionSceneNode[];
  edges: ConstitutionSceneEdge[];
  labels: ConstitutionSceneLabel[];
  notes: ConstitutionSceneNote[];
  /** The graph, fulfilment and relation frames present on this subject. */
  frames: ConstitutionSceneFrame[];
  /** The renderer translates the scene so frame padding stays visible. */
  offset: { x: number; y: number };
  width: number;
  height: number;
}

const NODE = {
  subject: { width: 440, height: 108 },
  binding: { width: 300, height: 104 },
  graph: { width: 440, height: 104 },
  relation: { width: 300, height: 104 },
} as const;

const FRAME_PAD = 8;
const FRAME_TOP = 28;
const FRAME_LABEL_INSET = 12;
const FRAME_LABEL_BASELINE = 16;
const NOTE_GAP = 24;
const NOTE_HEIGHT = 24;

/** The scene's rank direction: a `BT` DAG reads bottom-to-top. */
const RANKDIR = "BT";
const NODE_SEP = 32;
// The rank gap is the edge's bend space: a wider gap gives the route a longer
// straight run between two ranks.
const RANK_SEP = 128;

export function sceneNodeId(node: ConstitutionNode): string {
  if (node.kind === "binding" && node.bindingIndex !== undefined) {
    return `binding:${node.bindingIndex}`;
  }
  return `${node.kind}:${node.name}`;
}

/** ELK's routed section points become one sharp polyline, translated by dx/dy. */
function routedPath(
  points: ReadonlyArray<{ x: number; y: number }>,
  dx: number,
  dy: number,
): string {
  return points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x + dx} ${point.y + dy}`,
    )
    .join(" ");
}

interface LayeredNode {
  id: string;
  width: number;
  height: number;
}

interface LayeredEdge {
  source: string;
  target: string;
}

interface LayeredLayout {
  positions: Map<string, { x: number; y: number }>;
  paths: Map<string, string>;
  width: number;
  height: number;
}

/**
 * Lay out one layered DAG with ELK and translate it into the scene by `offset`.
 *
 * The scene supplies nodes, edges and a rank direction; ELK computes the ranks,
 * the ordering within each rank, the node coordinates and the edge routes. The
 * result is bound to the origin so the caller only adds its document anchors.
 * The scene's `BT` reads as ELK's `UP` and its `LR` as `RIGHT`; the orthogonal
 * routes come back as section points, joined into a sharp polyline.
 */
async function layeredLayout(
  nodes: LayeredNode[],
  edges: LayeredEdge[],
  offset: { x: number; y: number } = { x: 0, y: 0 },
  rankdir: "BT" | "LR" = RANKDIR,
): Promise<LayeredLayout> {
  const direction = rankdir === "LR" ? "RIGHT" : "UP";
  const layout = (await new ELK().layout({
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": direction,
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.spacing.nodeNode": String(NODE_SEP),
      "elk.layered.spacing.nodeNodeBetweenLayers": String(RANK_SEP),
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.layered.crossingMinimization.semiInteractive": "true",
      "elk.padding": "[top=0,left=0,bottom=0,right=0]",
    },
    children: nodes.map((node) => ({
      id: node.id,
      width: node.width,
      height: node.height,
    })),
    edges: edges.map((edge, index) => ({
      id: `e${index}`,
      sources: [edge.source],
      targets: [edge.target],
    })),
  })) as ElkNode;

  const placed = new Map<string, { x: number; y: number }>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const child of layout.children ?? []) {
    const x = child.x ?? 0;
    const y = child.y ?? 0;
    const width = child.width ?? 0;
    const height = child.height ?? 0;
    placed.set(child.id, { x, y });
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, y + height);
  }
  const dx = offset.x - minX;
  const dy = offset.y - minY;

  const positions = new Map(
    [...placed].map(([id, point]) => [
      id,
      { x: point.x + dx, y: point.y + dy },
    ]),
  );
  const paths = new Map<string, string>();
  for (const routed of layout.edges ?? []) {
    const index = Number(routed.id.replace(/^e/, ""));
    const edge = edges[index];
    if (!edge) continue;
    const points: Array<{ x: number; y: number }> = [];
    for (const section of routed.sections ?? []) {
      points.push(
        section.startPoint,
        ...(section.bendPoints ?? []),
        section.endPoint,
      );
    }
    if (!points.length) continue;
    paths.set(`${edge.source}->${edge.target}`, routedPath(points, dx, dy));
  }
  const hasNodes = Number.isFinite(minX) && Number.isFinite(minY);
  return {
    positions,
    paths,
    width: hasNodes ? maxX - minX : 0,
    height: hasNodes ? maxY - minY : 0,
  };
}

interface RelationProvenance {
  nodes: Map<string, ConstitutionNode>;
  roots: string[];
  down: Array<{ parent: string; child: string }>;
}

function relationProvenance(
  relations: ConstitutionRelation[],
): RelationProvenance {
  const nodes = new Map<string, ConstitutionNode>();
  const roots: string[] = [];
  const down: Array<{ parent: string; child: string }> = [];
  const downKeys = new Set<string>();
  const walk = (relation: ConstitutionRelation, parent?: string) => {
    const id = sceneNodeId(relation.node);
    nodes.set(id, relation.node);
    if (parent) {
      const key = `${parent}->${id}`;
      if (!downKeys.has(key)) {
        downKeys.add(key);
        down.push({ parent, child: id });
      }
    } else if (!roots.includes(id)) {
      roots.push(id);
    }
    relation.children.forEach((child) => walk(child, id));
  };
  relations.forEach((relation) => walk(relation));
  return { nodes, roots, down };
}

function bindingNode(binding: ConstitutionBinding): ConstitutionSceneNode {
  const node: ConstitutionNode = {
    kind: "binding",
    name: binding.name,
    label: "Binding",
    meaning: binding.meaning,
  };
  return {
    id: `binding:${binding.index}`,
    axis: "binding",
    node,
    component: binding.component,
    bindingIndex: binding.index,
    text: binding.purpose ?? binding.meaning.purpose ?? "No purpose is stated.",
    x: 0,
    y: 0,
    ...NODE.binding,
  };
}

function relationNode(node: ConstitutionNode): ConstitutionSceneNode {
  return {
    id: sceneNodeId(node),
    axis: "relation",
    node,
    x: 0,
    y: 0,
    ...NODE.relation,
  };
}

/** A relation the bindings read supplies the binding that reads it. */
function bindingRelationEdges(
  model: ConstitutionModel,
  rootByName: Map<string, string>,
): Array<{ source: string; target: string }> {
  const edges: Array<{ source: string; target: string }> = [];
  const seen = new Set<string>();
  model.bindings.forEach((binding) => {
    for (const name of binding.relations) {
      const rootId = rootByName.get(name);
      if (!rootId) continue;
      const target = `binding:${binding.index}`;
      const key = `${rootId}->${target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: rootId, target });
    }
  });
  return edges;
}

/** The padded bounds of one group: a topology-style category frame. */
function frameFor(
  id: ConstitutionSceneFrame["id"],
  members: ConstitutionSceneNode[],
): ConstitutionSceneFrame | undefined {
  if (!members.length) return undefined;
  const minX = Math.min(...members.map((node) => node.x)) - FRAME_PAD;
  const minY = Math.min(...members.map((node) => node.y)) - FRAME_TOP;
  const maxX =
    Math.max(...members.map((node) => node.x + node.width)) + FRAME_PAD;
  const maxY =
    Math.max(...members.map((node) => node.y + node.height)) + FRAME_PAD;
  return { id, x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** A subject whose constitution is its own box over its components. */
function isComponentsSubject(kind: ConstitutionNode["kind"]): boolean {
  return (
    kind === "relation" ||
    kind === "projection" ||
    kind === "binding" ||
    kind === "asset"
  );
}

/**
 * A record's constitution: one DAG whose graph ancestry and relation provenance
 * are placed by the layered layout, with no fixed side for either. The binding
 * nodes connect the two sides and are enclosed by the fulfilment frame. The
 * subject box and the bindings converge on the subject; no separator or axis
 * frame divides them.
 */
async function buildRecordScene(model: ConstitutionModel): Promise<ConstitutionScene> {
  const nodes: ConstitutionSceneNode[] = [];
  const edges: ConstitutionSceneEdge[] = [];
  const labels: ConstitutionSceneLabel[] = [];
  const notes: ConstitutionSceneNote[] = [];

  const subject: ConstitutionSceneNode = {
    id: "subject",
    axis: "subject",
    node: model.subject,
    x: 0,
    y: 0,
    ...NODE.subject,
  };
  const graphNodes: ConstitutionSceneNode[] = model.graph.map((node) => ({
    id: sceneNodeId(node),
    axis: "graph",
    node,
    x: 0,
    y: 0,
    ...NODE.graph,
  }));
  const bindings = model.bindings.map(bindingNode);
  const provenance = relationProvenance(model.relation);
  const relations = [...provenance.nodes.values()].map(relationNode);
  const sceneNodes = [subject, ...graphNodes, ...bindings, ...relations];

  const rootByName = new Map<string, string>();
  provenance.roots.forEach((id) => {
    const node = provenance.nodes.get(id);
    if (node) rootByName.set(node.name, id);
  });

  const links: LayeredEdge[] = [];
  const linkKeys = new Set<string>();
  const addLink = (source: string, target: string) => {
    const key = `${source}->${target}`;
    if (linkKeys.has(key)) return;
    linkKeys.add(key);
    links.push({ source, target });
  };
  graphNodes.forEach((node, index) =>
    addLink(node.id, index === 0 ? subject.id : graphNodes[index - 1].id),
  );
  bindings.forEach((binding) => addLink(binding.id, subject.id));
  bindingRelationEdges(model, rootByName).forEach((edge) =>
    addLink(edge.source, edge.target),
  );
  provenance.down.forEach((edge) => addLink(edge.child, edge.parent));

  const layered = await layeredLayout(sceneNodes, links);
  const positioned = sceneNodes.map((node) => ({
    ...node,
    ...(layered.positions.get(node.id) ?? { x: 0, y: 0 }),
  }));
  nodes.push(...positioned);
  const positionedById = new Map(
    positioned.map((node) => [node.id, node]),
  );
  links.forEach((edge) => {
    const source = positionedById.get(edge.source);
    const target = positionedById.get(edge.target);
    if (!source || !target) return;
    const path = layered.paths.get(`${edge.source}->${edge.target}`);
    if (!path) return;
    edges.push({
      id: `${edge.source}->${edge.target}`,
      source: edge.source,
      target: edge.target,
      path,
    });
  });
  const bindingNodes = positioned.filter((node) => node.axis === "binding");
  const axes = [
    {
      id: "graph" as const,
      text: "GRAPH",
      frame: frameFor(
        "graph",
        positioned.filter(
          (node) => node.axis === "subject" || node.axis === "graph",
        ),
      ),
    },
    {
      id: "fulfilment" as const,
      text: "FULFILMENT",
      frame: frameFor("fulfilment", bindingNodes),
    },
    {
      id: "relation" as const,
      text: "RELATION",
      frame: frameFor(
        "relation",
        positioned.filter((node) => node.axis === "relation"),
      ),
    },
  ];
  const frames = axes.flatMap((axis) => (axis.frame ? [axis.frame] : []));
  const offset = {
    x: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.x))),
    y: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.y))),
  };
  for (const axis of axes) {
    if (!axis.frame) continue;
    labels.push({
      text: axis.text,
      x: axis.frame.x + FRAME_LABEL_INSET,
      y: axis.frame.y + FRAME_LABEL_BASELINE,
    });
  }

  const subjectNode = positioned.find((node) => node.id === subject.id)!;
  if (bindingNodes.length && !provenance.roots.length) {
    const last = bindingNodes.reduce((lower, node) =>
      node.y + node.height > lower.y + lower.height ? node : lower,
    );
    const fulfilmentFrame = axes[1].frame;
    notes.push({
      text: "No relation is shown.",
      x: fulfilmentFrame
        ? fulfilmentFrame.x + fulfilmentFrame.width / 2
        : last.x + last.width / 2,
      y: last.y + last.height + NOTE_GAP,
    });
  }

  const nodeMaxX = Math.max(
    ...positioned.map((node) => node.x + node.width),
  );
  const nodeMaxY = Math.max(
    ...positioned.map((node) => node.y + node.height),
  );
  const noteMaxX = notes.reduce(
    (max, note) => Math.max(max, note.x + 140),
    0,
  );
  const noteMaxY = notes.reduce(
    (max, note) => Math.max(max, note.y + NOTE_HEIGHT),
    0,
  );
  const contentMaxX = Math.max(
    nodeMaxX,
    noteMaxX,
    ...frames.map((frame) => frame.x + frame.width),
  );
  const contentMaxY = Math.max(
    nodeMaxY,
    noteMaxY,
    ...frames.map((frame) => frame.y + frame.height),
  );

  return {
    nodes,
    edges,
    labels,
    notes,
    frames,
    offset,
    width: contentMaxX + offset.x,
    height: contentMaxY + offset.y,
  };
}

/**
 * A relation's, binding's or asset's constitution: the subject at
 * the top and only the declarations that produce it below. A relation subject
 * frames its provenance as RELATION; a binding frames its target record as
 * GRAPH and its relations as RELATION. An asset has no producer at all.
 */
async function buildComponentsScene(
  model: ConstitutionModel,
): Promise<ConstitutionScene> {
  const subject: ConstitutionSceneNode = {
    id: "subject",
    axis: "subject",
    node: model.subject,
    x: 0,
    y: 0,
    ...NODE.subject,
  };
  const graphNodes: ConstitutionSceneNode[] = model.graph.map((node) => ({
    id: sceneNodeId(node),
    axis: "graph",
    node,
    x: 0,
    y: 0,
    ...NODE.graph,
  }));
  const provenance = relationProvenance(model.relation);
  const relationNodes = [...provenance.nodes.values()].map(relationNode);
  const components = [...graphNodes, ...relationNodes];
  const nodes: ConstitutionSceneNode[] = [subject, ...components];
  const edges: ConstitutionSceneEdge[] = [];
  const notes: ConstitutionSceneNote[] = [];
  const edgeKeys = new Set<string>();
  const subjectFrameId =
    model.subject.kind === "binding"
      ? ("fulfilment" as const)
      : model.subject.kind === "relation" ||
          model.subject.kind === "projection"
        ? ("relation" as const)
        : undefined;

  if (!components.length) {
    const subjectFrame = subjectFrameId
      ? frameFor(subjectFrameId, [subject])
      : undefined;
    const frames = subjectFrame ? [subjectFrame] : [];
    const offset = {
      x: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.x))),
      y: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.y))),
    };
    const noteY = NODE.subject.height + NOTE_GAP;
    notes.push({
      text: "No component is declared.",
      x: NODE.subject.width / 2,
      y: noteY,
    });
    return {
      nodes,
      edges,
      labels: subjectFrame
        ? [
            {
              text: subjectFrameId === "fulfilment" ? "FULFILMENT" : "RELATION",
              x: subjectFrame.x + FRAME_LABEL_INSET,
              y: subjectFrame.y + FRAME_LABEL_BASELINE,
            },
          ]
        : [],
      notes,
      frames,
      offset,
      width:
        Math.max(
          NODE.subject.width,
          subjectFrame ? subjectFrame.x + subjectFrame.width : 0,
          NODE.subject.width / 2 + 140,
        ) + offset.x,
      height:
        Math.max(
          noteY + NOTE_HEIGHT,
          subjectFrame ? subjectFrame.y + subjectFrame.height : 0,
        ) + offset.y,
    };
  }

  const links: LayeredEdge[] = [];
  const addLink = (source: string, target: string) => {
    const key = `${source}->${target}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    links.push({ source, target });
  };
  graphNodes.forEach((node) => addLink(node.id, subject.id));
  provenance.roots.forEach((id) => addLink(id, subject.id));
  provenance.down.forEach((edge) => addLink(edge.child, edge.parent));

  const layered = await layeredLayout(nodes, links);
  nodes.forEach((node) => {
    const position = layered.positions.get(node.id);
    if (position) {
      node.x = position.x;
      node.y = position.y;
    }
  });
  links.forEach((edge) => {
    const path = layered.paths.get(`${edge.source}->${edge.target}`);
    if (!path) return;
    edges.push({
      id: `${edge.source}->${edge.target}`,
      source: edge.source,
      target: edge.target,
      path,
    });
  });

  const frames: ConstitutionSceneFrame[] = [];
  const labels: ConstitutionSceneLabel[] = [];
  const addFrame = (
    frame: ConstitutionSceneFrame | undefined,
    label: string,
  ) => {
    if (!frame) return;
    frames.push(frame);
    labels.push({
      text: label,
      x: frame.x + FRAME_LABEL_INSET,
      y: frame.y + FRAME_LABEL_BASELINE,
    });
  };

  if (subjectFrameId === "relation") {
    addFrame(
      frameFor("relation", [subject, ...relationNodes]),
      "RELATION",
    );
  } else if (subjectFrameId === "fulfilment") {
    addFrame(frameFor("fulfilment", [subject]), "FULFILMENT");
    addFrame(
      graphNodes.length ? frameFor("graph", graphNodes) : undefined,
      "GRAPH",
    );
    addFrame(
      relationNodes.length ? frameFor("relation", relationNodes) : undefined,
      "RELATION",
    );
  } else {
    addFrame(
      graphNodes.length ? frameFor("graph", graphNodes) : undefined,
      "GRAPH",
    );
    addFrame(
      relationNodes.length ? frameFor("relation", relationNodes) : undefined,
      "RELATION",
    );
  }

  const offset = {
    x: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.x))),
    y: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.y))),
  };

  const nodeMaxX = Math.max(
    ...nodes.map((node) => node.x + node.width),
  );
  const nodeMaxY = Math.max(
    ...nodes.map((node) => node.y + node.height),
  );
  const contentMaxX = Math.max(
    nodeMaxX,
    ...frames.map((frame) => frame.x + frame.width),
  );
  const contentMaxY = Math.max(
    nodeMaxY,
    ...frames.map((frame) => frame.y + frame.height),
  );

  return {
    nodes,
    edges,
    labels,
    notes,
    frames,
    offset,
    width: contentMaxX + offset.x,
    height: contentMaxY + offset.y,
  };
}

const FRAME_LABEL: Record<ConstitutionFrameId, string> = {
  graph: "GRAPH",
  fulfilment: "FULFILMENT",
  relation: "RELATION",
};

function frameIdForKind(kind: ConstitutionNode["kind"]): ConstitutionFrameId {
  if (kind === "binding") return "fulfilment";
  if (kind === "relation" || kind === "projection" || kind === "asset") {
    return "relation";
  }
  return "graph";
}

function frameIdForSceneNode(node: ConstitutionSceneNode): ConstitutionFrameId {
  if (node.node.frame) return node.node.frame;
  if (node.axis === "subject") return frameIdForKind(node.node.kind);
  if (node.axis === "binding") return "fulfilment";
  if (node.axis === "relation") return "relation";
  return "graph";
}

function layerAxis(frame: ConstitutionFrameId | undefined): ConstitutionSceneNode["axis"] {
  if (frame === "fulfilment") return "binding";
  if (frame === "relation") return "relation";
  return "graph";
}

/**
 * One boundary scene: the subject's subject and one level of boxes, with the
 * same box grammar, frames and layered routing as the constitution. The caller
 * decides whether the edge enters the subject (dependency) or the contribution
 * boxes (contribution).
 */
async function buildBoundaryScene(
  model: ConstitutionModel,
  nodes: ConstitutionSceneNode[],
  links: LayeredEdge[],
  note?: string,
  orientation: "vertical" | "horizontal" = "vertical",
  withFrames = true,
): Promise<ConstitutionScene> {
  const subject = nodes.find((node) => node.id === "subject");
  if (!subject) {
    return {
      nodes,
      edges: [],
      labels: [],
      notes: [],
      frames: [],
      offset: { x: 0, y: 0 },
      width: NODE.subject.width,
      height: NODE.subject.height,
    };
  }
  const horizontal = orientation === "horizontal";
  const layered = await layeredLayout(
    nodes,
    links,
    { x: 0, y: 0 },
    horizontal ? "LR" : "BT",
  );
  nodes.forEach((node) => {
    const position = layered.positions.get(node.id);
    if (position) {
      node.x = position.x;
      node.y = position.y;
    }
  });

  const edges: ConstitutionSceneEdge[] = [];
  links.forEach((link) => {
    const path = layered.paths.get(`${link.source}->${link.target}`);
    if (!path) return;
    edges.push({
      id: `${link.source}->${link.target}`,
      source: link.source,
      target: link.target,
      path,
    });
  });

  const groups = new Map<ConstitutionFrameId, ConstitutionSceneNode[]>();
  for (const node of nodes) {
    const id = frameIdForSceneNode(node);
    groups.set(id, [...(groups.get(id) ?? []), node]);
  }
  const frames: ConstitutionSceneFrame[] = [];
  const labels: ConstitutionSceneLabel[] = [];
  // A step boundary is steps only: it declares no graph ancestry, so it draws
  // no GRAPH frame around the subject.
  if (withFrames) {
    for (const id of ["graph", "fulfilment", "relation"] as const) {
      const members = groups.get(id);
      if (!members?.length) continue;
      const frame = frameFor(id, members);
      if (!frame) continue;
      frames.push(frame);
      labels.push({
        text: FRAME_LABEL[id],
        x: frame.x + FRAME_LABEL_INSET,
        y: frame.y + FRAME_LABEL_BASELINE,
      });
    }
  }

  const offset = {
    x: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.x))),
    y: Math.max(0, -Math.min(0, ...frames.map((frame) => frame.y))),
  };
  const notes: ConstitutionSceneNote[] = [];
  if (note) {
    const lowest = nodes.reduce((lower, node) =>
      node.y + node.height > lower.y + lower.height ? node : lower,
    );
    notes.push({
      text: note,
      x: lowest.x + lowest.width / 2,
      y: lowest.y + lowest.height + NOTE_GAP,
    });
  }
  const nodeMaxX = Math.max(...nodes.map((node) => node.x + node.width));
  const nodeMaxY = Math.max(...nodes.map((node) => node.y + node.height));
  const noteMaxX = notes.reduce(
    (max, item) => Math.max(max, item.x + 180),
    0,
  );
  const noteMaxY = notes.reduce(
    (max, item) => Math.max(max, item.y + NOTE_HEIGHT),
    0,
  );
  const contentMaxX = Math.max(
    nodeMaxX,
    noteMaxX,
    ...frames.map((frame) => frame.x + frame.width),
  );
  const contentMaxY = Math.max(
    nodeMaxY,
    noteMaxY,
    ...frames.map((frame) => frame.y + frame.height),
  );
  return {
    nodes,
    edges,
    labels,
    notes,
    frames,
    offset,
    width: contentMaxX + offset.x,
    height: contentMaxY + offset.y,
  };
}

/** One level above the subject, in the same box grammar as the constitution. */
async function buildContributionScene(
  model: ConstitutionModel,
): Promise<ConstitutionScene> {
  const subject: ConstitutionSceneNode = {
    id: "subject",
    axis: "subject",
    node: model.subject,
    x: 0,
    y: 0,
    ...NODE.subject,
  };
  const graphNodes: ConstitutionSceneNode[] = model.graph.map((node) => ({
    id: sceneNodeId(node),
    axis: "graph",
    node,
    x: 0,
    y: 0,
    ...NODE.graph,
  }));
  const relationNodes = model.relation.map((relation) =>
    relationNode(relation.node),
  );
  const bindingNodes = model.bindings.map(bindingNode);
  const workflowNodes: ConstitutionSceneNode[] = (model.workflow ?? []).map(
    (node) => ({
      id: sceneNodeId(node),
      axis: "graph",
      node,
      x: 0,
      y: 0,
      ...NODE.relation,
    }),
  );
  const nodes = [
    subject,
    ...graphNodes,
    ...relationNodes,
    ...bindingNodes,
    ...workflowNodes,
  ];
  const links = nodes
    .filter((node) => node.id !== subject.id)
    .map((node) => ({ source: subject.id, target: node.id }));
  return buildBoundaryScene(
    model,
    nodes,
    links,
    nodes.length > 1
      ? undefined
      : model.note ?? "No contribution is declared.",
    "horizontal",
  );
}

/** A workflow subject: the producing or consuming steps, one level only. */
async function buildWorkflowScene(
  model: ConstitutionModel,
): Promise<ConstitutionScene> {
  const subject: ConstitutionSceneNode = {
    id: "subject",
    axis: "subject",
    node: model.subject,
    x: 0,
    y: 0,
    ...NODE.subject,
  };
  const workflowNodes: ConstitutionSceneNode[] = (model.workflow ?? []).map(
    (node) => ({
      id: sceneNodeId(node),
      axis: "graph",
      node,
      x: 0,
      y: 0,
      ...NODE.relation,
    }),
  );
  const nodes = [subject, ...workflowNodes];
  const dependency = model.direction !== "contribution";
  const links = workflowNodes.map((node) =>
    dependency
      ? { source: node.id, target: subject.id }
      : { source: subject.id, target: node.id },
  );
  return buildBoundaryScene(
    model,
    nodes,
    links,
    workflowNodes.length ? undefined : model.note,
    "horizontal",
    false,
  );
}

/**
 * A collection boundary with no root: the collection's actual items and their
 * merged dependencies or contributions, laid out as one layered DAG. Connected
 * items take different ranks; the layered engine orders each rank and routes
 * every edge.
 */
async function buildSubjectSetScene(
  model: ConstitutionModel,
): Promise<ConstitutionScene> {
  const layers: ConstitutionSceneNode[] = (model.layers ?? []).map((node) => ({
    id: sceneNodeId(node),
    axis: layerAxis(node.frame),
    node,
    ...(node.component ? { component: node.component } : {}),
    ...(node.bindingIndex !== undefined
      ? { bindingIndex: node.bindingIndex }
      : {}),
    ...(node.stepId ? { stepId: node.stepId } : {}),
    x: 0,
    y: 0,
    ...NODE.graph,
  }));
  // The collection is one layered DAG, not fixed bands: connected items take
  // different ranks, and the layered engine orders and routes them. Items with
  // no edges share a rank, which is the only case where a row is natural.
  const links: LayeredEdge[] = (model.layerEdges ?? []).map((link) => ({
    source: link.source,
    target: link.target,
  }));
  const layered = await layeredLayout(
    layers.map((node) => ({
      id: node.id,
      width: node.width,
      height: node.height,
    })),
    links,
  );
  const positioned = layers.map((node) => ({
    ...node,
    ...(layered.positions.get(node.id) ?? { x: 0, y: 0 }),
  }));

  const edges: ConstitutionSceneEdge[] = [];
  for (const link of links) {
    const path = layered.paths.get(`${link.source}->${link.target}`);
    if (!path) continue;
    edges.push({
      id: `${link.source}->${link.target}`,
      source: link.source,
      target: link.target,
      path,
    });
  }

  // A workflow group is steps, not records: it declares no graph, relation or
  // fulfilment layer, so its DAG carries no frame.
  const frameless = model.subject.collection?.id === "workflow";
  const frameId = positioned[0]
    ? frameIdForSceneNode(positioned[0])
    : frameIdForKind(model.subject.kind);
  const frame = frameless ? undefined : frameFor(frameId, positioned);
  const frames = frame ? [frame] : [];
  const labels = frame
    ? [
        {
          text: FRAME_LABEL[frameId],
          x: frame.x + FRAME_LABEL_INSET,
          y: frame.y + FRAME_LABEL_BASELINE,
        },
      ]
    : [];
  const offset = {
    x: Math.max(0, -Math.min(0, ...frames.map((entry) => entry.x))),
    y: Math.max(0, -Math.min(0, ...frames.map((entry) => entry.y))),
  };
  const notes: ConstitutionSceneNote[] = [];
  if (model.note) {
    const lowest = positioned.reduce(
      (lower, node) =>
        node.y + node.height > lower.y + lower.height ? node : lower,
      positioned[0] ?? { y: 0, height: 0, x: 0, width: 0 },
    );
    notes.push({
      text: model.note,
      x: lowest.x + lowest.width / 2,
      y: lowest.y + lowest.height + NOTE_GAP,
    });
  }
  const nodeMaxX = Math.max(0, ...positioned.map((node) => node.x + node.width));
  const nodeMaxY = Math.max(0, ...positioned.map((node) => node.y + node.height));
  const contentMaxX = Math.max(
    nodeMaxX,
    ...notes.map((note) => note.x + 180),
    ...frames.map((entry) => entry.x + entry.width),
  );
  const contentMaxY = Math.max(
    nodeMaxY,
    ...notes.map((note) => note.y + NOTE_HEIGHT),
    ...frames.map((entry) => entry.y + entry.height),
  );
  return {
    nodes: positioned,
    edges,
    labels,
    notes,
    frames,
    offset,
    width: contentMaxX + offset.x,
    height: contentMaxY + offset.y,
  };
}

export function buildConstitutionScene(
  model: ConstitutionModel,
): Promise<ConstitutionScene> {
  return model.subjectSet
    ? buildSubjectSetScene(model)
    : model.subject.kind === "step"
      ? buildWorkflowScene(model)
      : model.direction === "contribution"
        ? buildContributionScene(model)
        : isComponentsSubject(model.subject.kind)
          ? buildComponentsScene(model)
          : buildRecordScene(model);
}
