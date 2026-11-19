"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { graphlib, layout } from "@dagrejs/dagre";
import { Control, Empty, Hint, Label, Meta, cx } from "@kbs/design";

import { ConceptMark, CONCEPTS, type ConsoleConcept } from "./concepts";
import styles from "./iteration.module.css";

type HistoryLink = {
  role: string;
  kind: "typed" | "reference";
  id: string;
  event: string;
};

type HistoryEvent = {
  id: string;
  code: string;
  type: string;
  family: string;
  title: string;
  tagline: string;
  created: string;
  summary: string;
  fields: { label: string; value: string }[];
  links: HistoryLink[];
};

type HistoryEdge = { from: string; to: string; role: string; kind: string };

type HistoryPayload = {
  project?: string;
  events?: HistoryEvent[];
  edges?: HistoryEdge[];
};

const NODE_W = 208;
const NODE_H = 104;
const FIT_PADDING = 56;
const DEFAULT_FAMILIES = ["beginning", "revision", "proposal", "finding"] as const;

const FAMILIES = [
  { id: "beginning", label: "Beginning" },
  { id: "revision", label: "Revisions" },
  { id: "proposal", label: "Proposals" },
  { id: "finding", label: "Findings" },
  { id: "evaluation", label: "Evaluations" },
] as const;

const CONCEPT_FOR_TYPE: Record<string, ConsoleConcept> = {
  "finding.created": "finding",
  "finding.withdrawal": "finding",
  "proposal.created": "proposal",
  "proposal.withdrawal": "proposal",
  "revision.created": "revision",
  "evaluation.created": "evaluation_design",
  "evaluation.run": "evaluation_run",
  "evaluation.withdrawal": "evaluation_design",
};

function conceptFor(type: string): ConsoleConcept {
  return CONCEPT_FOR_TYPE[type] ?? "revision";
}

function isWithdrawal(event: HistoryEvent): boolean {
  return event.type.endsWith(".withdrawal");
}

function when(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

type Placement = { x: number; y: number };
type Route = { points: { x: number; y: number }[] };

type Scene = {
  width: number;
  height: number;
  nodes: Map<string, Placement>;
  routes: Map<HistoryEdge, Route>;
};

function buildScene(
  events: HistoryEvent[],
  edges: HistoryEdge[],
): Scene {
  const graph = new graphlib.Graph({ multigraph: true });
  graph.setGraph({
    rankdir: "BT",
    nodesep: 22,
    ranksep: 56,
    marginx: 32,
    marginy: 32,
  });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const event of events) {
    graph.setNode(event.id, { width: NODE_W, height: NODE_H });
  }
  edges.forEach((edge, index) => {
    // The edge rests on an older event; place that event below the newer one.
    graph.setEdge(edge.to, edge.from, {}, `${index}`);
  });
  layout(graph);

  const nodes = new Map<string, Placement>();
  for (const event of events) {
    const placed = graph.node(event.id) as
      | { x: number; y: number }
      | undefined;
    if (!placed) continue;
    nodes.set(event.id, {
      x: placed.x - NODE_W / 2,
      y: placed.y - NODE_H / 2,
    });
  }

  const routes = new Map<HistoryEdge, Route>();
  edges.forEach((edge, index) => {
    const routed = graph.edge({
      v: edge.to,
      w: edge.from,
      name: `${index}`,
    }) as { points?: { x: number; y: number }[] } | undefined;
    if (!routed?.points?.length) return;
    // dagre routes from the older event to the newer one; read it forward.
    routes.set(edge, { points: routed.points.slice().reverse() });
  });

  const width = Math.max(
    0,
    ...events.map((event) => {
      const place = nodes.get(event.id);
      return place ? place.x + NODE_W : 0;
    }),
  );
  const height = Math.max(
    0,
    ...events.map((event) => {
      const place = nodes.get(event.id);
      return place ? place.y + NODE_H : 0;
    }),
  );
  return { width, height, nodes, routes };
}

function polyline(points: { x: number; y: number }[]): string {
  if (!points.length) return "";
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
}

function midpoint(points: { x: number; y: number }[]) {
  if (!points.length) return { x: 0, y: 0 };
  const withLengths = [];
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const length = Math.hypot(
      points[index].x - points[index - 1].x,
      points[index].y - points[index - 1].y,
    );
    withLengths.push(length);
    total += length;
  }
  let walked = 0;
  for (let index = 0; index < withLengths.length; index += 1) {
    if (walked + withLengths[index] >= total / 2) {
      const ratio = (total / 2 - walked) / withLengths[index];
      return {
        x: points[index].x + (points[index + 1].x - points[index].x) * ratio,
        y: points[index].y + (points[index + 1].y - points[index].y) * ratio,
      };
    }
    walked += withLengths[index];
  }
  return points.at(-1) ?? { x: 0, y: 0 };
}

type View = { x: number; y: number; k: number };

function Inspector({
  event,
  onSelect,
}: {
  event: HistoryEvent | null;
  onSelect: (id: string) => void;
}) {
  if (!event) {
    return (
      <div className={styles.inspectorBody}>
        <Empty className={styles.emptyState}>
          Select an event to read it.
        </Empty>
        <Hint>
          The newest event sits at the top; every link points at what the event
          rests on. Hover previews an event without moving the graph.
        </Hint>
      </div>
    );
  }
  const concept = conceptFor(event.type);
  return (
    <div className={styles.inspectorBody}>
      <div className={styles.inspectorIdentity}>
        <ConceptMark concept={concept} className={styles.inspectorMark} />
        <div>
          <span className={styles.inspectorCode}>{event.code}</span>
          <Meta>{when(event.created)}</Meta>
        </div>
      </div>
      <h3 className={styles.inspectorTitle}>{event.title}</h3>
      {event.summary && event.summary !== event.title ? (
        <Hint className={styles.inspectorSummary}>{event.summary}</Hint>
      ) : null}
      {event.fields.length ? (
        <dl className={styles.fields}>
          {event.fields.map((field) => (
            <div key={`${field.label}:${field.value}`} className={styles.field}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {event.links.length ? (
        <div className={styles.links}>
          <Label>Links</Label>
          {event.links.map((link) => (
            <button
              key={`${link.kind}:${link.role}:${link.id}`}
              type="button"
              className={styles.linkRow}
              onClick={() => onSelect(link.event)}
            >
              <span className={styles.linkRole}>{link.role}</span>
              <span
                className={cx(
                  styles.linkKind,
                  link.kind === "reference" && styles.reference,
                )}
              >
                {link.kind === "reference" ? "ref" : "typed"}
              </span>
              <code>{link.id}</code>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function IterationGraph() {
  const [payload, setPayload] = useState<HistoryPayload>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [families, setFamilies] = useState<Set<string>>(
    () => new Set(DEFAULT_FAMILIES),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const panRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const response = await fetch("api/history", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`history request failed: ${response.status}`);
        }
        const body = (await response.json()) as HistoryPayload;
        if (!mounted) return;
        setPayload(body);
        setLoading(false);
      } catch (reason) {
        if (!mounted) return;
        setError(reason instanceof Error ? reason.message : String(reason));
        setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const measureCanvas = useCallback((node: HTMLDivElement | null) => {
    viewportRef.current = node;
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node) return;
    const update = () =>
      setSize({ width: node.clientWidth, height: node.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    observerRef.current = observer;
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const allEvents = payload.events ?? [];
  const allEdges = payload.edges ?? [];
  const shown = useMemo(
    () => allEvents.filter((event) => families.has(event.family)),
    [allEvents, families],
  );
  const shownIds = useMemo(
    () => new Set(shown.map((event) => event.id)),
    [shown],
  );
  const edges = useMemo(
    () =>
      allEdges.filter(
        (edge) => shownIds.has(edge.from) && shownIds.has(edge.to),
      ),
    [allEdges, shownIds],
  );
  const scene = useMemo(() => buildScene(shown, edges), [shown, edges]);
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const event of allEvents) {
      result.set(event.family, (result.get(event.family) ?? 0) + 1);
    }
    return result;
  }, [allEvents]);

  const active = selected ?? hovered;
  const neighbours = useMemo(() => {
    const ids = new Set<string>();
    if (!active) return ids;
    ids.add(active);
    for (const edge of edges) {
      if (edge.from === active) ids.add(edge.to);
      if (edge.to === active) ids.add(edge.from);
    }
    return ids;
  }, [active, edges]);

  const fit = useCallback(() => {
    if (!size.width || !size.height || !scene.width || !scene.height) return;
    const k = Math.max(
      0.01,
      Math.min(
        1,
        (size.width - FIT_PADDING * 2) / scene.width,
        (size.height - FIT_PADDING * 2) / scene.height,
      ),
    );
    setView({
      k,
      x: (size.width - scene.width * k) / 2,
      y: (size.height - scene.height * k) / 2,
    });
  }, [scene, size]);

  /**
   * A scene this dense cannot be read when fitted, so the graph opens at
   * reading scale on its newest rank. Fit remains one control away.
   */
  const frame = useCallback(() => {
    if (!size.width || !size.height || !scene.nodes.size) return;
    const fitScale = Math.min(
      1,
      (size.width - FIT_PADDING * 2) / scene.width,
      (size.height - FIT_PADDING * 2) / scene.height,
    );
    if (scene.width * 0.55 <= size.width) {
      setView({
        k: fitScale,
        x: (size.width - scene.width * fitScale) / 2,
        y: (size.height - scene.height * fitScale) / 2,
      });
      return;
    }
    // A dense scene opens on its newest rank, at a scale that reads.
    const top = Math.min(...[...scene.nodes.values()].map((place) => place.y));
    const opening = [...scene.nodes.values()].filter(
      (place) => place.y <= top + 1,
    );
    const left = Math.min(...opening.map((place) => place.x));
    const right = Math.max(...opening.map((place) => place.x + NODE_W));
    const k = 0.9;
    setView({
      k,
      x: size.width / 2 - ((left + right) / 2) * k,
      y: FIT_PADDING - top * k,
    });
  }, [scene, size]);

  // The graph opens on its newest rank and reframes when its document changes.
  useEffect(() => {
    frame();
  }, [frame]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const target = element;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      setView((current) => {
        if (!current) return current;
        const rect = target.getBoundingClientRect();
        const px = event.clientX - rect.left;
        const py = event.clientY - rect.top;
        const next = Math.min(
          2.5,
          Math.max(0.35, current.k * Math.exp(-event.deltaY * 0.0015)),
        );
        const ratio = next / current.k;
        return {
          k: next,
          x: px - (px - current.x) * ratio,
          y: py - (py - current.y) * ratio,
        };
      });
    }
    target.addEventListener("wheel", onWheel, { passive: false });
    return () => target.removeEventListener("wheel", onWheel);
  }, [loading]);

  function zoom(factor: number) {
    setView((current) => {
      if (!current) return current;
      const k = Math.min(2.5, Math.max(0.35, current.k * factor));
      const cx = size.width / 2;
      const cy = size.height / 2;
      const ratio = k / current.k;
      return {
        k,
        x: cx - (cx - current.x) * ratio,
        y: cy - (cy - current.y) * ratio,
      };
    });
  }

  function startPan(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    panRef.current = { x: event.clientX, y: event.clientY, moved: false };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer has no capture; dragging still works.
    }
  }

  function movePan(event: React.PointerEvent<HTMLDivElement>) {
    const pan = panRef.current;
    if (!pan) return;
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) pan.moved = true;
    pan.x = event.clientX;
    pan.y = event.clientY;
    setView((current) =>
      current ? { ...current, x: current.x + dx, y: current.y + dy } : current,
    );
  }

  function endPan(event: React.PointerEvent<HTMLDivElement>) {
    const pan = panRef.current;
    panRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (pan && !pan.moved) setSelected(null);
  }

  function toggleFamily(id: string) {
    setFamilies((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (!next.size) next.add(id);
      return next;
    });
  }

  if (loading) {
    return <Empty className={styles.emptyState}>Loading the ledger…</Empty>;
  }
  if (error) {
    return (
      <Empty className={styles.emptyState}>
        The history API is unavailable: {error}
      </Empty>
    );
  }

  const activeEvent =
    allEvents.find((event) => event.id === active) ?? null;

  return (
    <div className={styles.pane}>
      <div className={styles.canvas} ref={measureCanvas}>
        <div className={styles.toolbar} role="toolbar" aria-label="History filters">
          <div className={styles.familyGroup} role="group" aria-label="Families shown">
            {FAMILIES.map((family) => (
              <button
                key={family.id}
                type="button"
                className={styles.family}
                aria-pressed={families.has(family.id)}
                onClick={() => toggleFamily(family.id)}
              >
                {family.label}
                <span className={styles.familyCount}>
                  {counts.get(family.id) ?? 0}
                </span>
              </button>
            ))}
          </div>
          <div className={styles.zoomGroup} role="group" aria-label="Zoom">
            <Control
              type="button"
              onClick={() => zoom(1 / 1.2)}
              aria-label="Zoom out"
            >
              −
            </Control>
            <Meta>{view ? `${Math.round(view.k * 100)}%` : "—"}</Meta>
            <Control
              type="button"
              onClick={() => zoom(1.2)}
              aria-label="Zoom in"
            >
              +
            </Control>
            <Control type="button" onClick={fit}>
              Fit
            </Control>
          </div>
        </div>
        <p className={styles.caption}>
          {shown.length} events · {edges.length} links · newest at the top
        </p>
        <div
          className={styles.viewport}
          onPointerDown={startPan}
          onPointerMove={movePan}
          onPointerUp={endPan}
          onPointerCancel={endPan}
          role="presentation"
        >
          {view ? (
            <div
              className={styles.scene}
              style={{
                width: scene.width,
                height: scene.height,
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
              }}
            >
              <svg
                className={styles.edges}
                width={scene.width}
                height={scene.height}
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="history-arrow"
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 8 4 L 0 8 z" className={styles.arrow} />
                  </marker>
                  <marker
                    id="history-arrow-active"
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 8 4 L 0 8 z" className={styles.arrowActive} />
                  </marker>
                </defs>
                {edges.map((edge, index) => {
                  const route = scene.routes.get(edge);
                  if (!route) return null;
                  const incident =
                    !active || edge.from === active || edge.to === active;
                  const middle = midpoint(route.points);
                  return (
                    <g
                      key={`${edge.from}:${edge.to}:${edge.role}:${index}`}
                      className={cx(
                        styles.edge,
                        edge.kind === "reference" && styles.reference,
                        !incident && styles.dim,
                        incident && active && styles.highlight,
                      )}
                    >
                      <path
                        d={polyline(route.points)}
                        markerEnd={`url(#${
                          incident && active
                            ? "history-arrow-active"
                            : "history-arrow"
                        })`}
                      />
                      {edge.kind === "typed" ? (
                        <text x={middle.x} y={middle.y - 4}>
                          {edge.role}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>
              {shown.map((event) => {
                const place = scene.nodes.get(event.id);
                if (!place) return null;
                const concept = conceptFor(event.type);
                const dim = Boolean(active) && !neighbours.has(event.id);
                return (
                  <button
                    key={event.id}
                    type="button"
                    className={cx(
                      styles.node,
                      isWithdrawal(event) && styles.withdrawal,
                      event.id === selected && styles.selected,
                      dim && styles.dim,
                    )}
                    style={{
                      left: place.x,
                      top: place.y,
                      width: NODE_W,
                      height: NODE_H,
                      ["--concept-color" as string]: CONCEPTS[concept].color,
                    }}
                    onPointerDown={(event_) => event_.stopPropagation()}
                    onClick={() => setSelected(event.id)}
                    onMouseEnter={() => setHovered(event.id)}
                    onMouseLeave={() =>
                      setHovered((current) =>
                        current === event.id ? null : current,
                      )
                    }
                    onFocus={() => setHovered(event.id)}
                    onBlur={() =>
                      setHovered((current) =>
                        current === event.id ? null : current,
                      )
                    }
                    aria-pressed={event.id === selected}
                  >
                    <span className={styles.nodeHead}>
                      <ConceptMark concept={concept} className={styles.nodeMark} />
                      <code className={styles.nodeCode}>{event.code}</code>
                      <span className={styles.nodeWhen}>
                        {when(event.created)}
                      </span>
                    </span>
                    <span className={styles.nodeTitle}>{event.title}</span>
                    {event.tagline && event.tagline !== event.title ? (
                      <span className={styles.nodeTag}>{event.tagline}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

      </div>
      <aside className={styles.inspector} aria-label="Event detail">
        <Inspector event={activeEvent} onSelect={setSelected} />
      </aside>
    </div>
  );
}
