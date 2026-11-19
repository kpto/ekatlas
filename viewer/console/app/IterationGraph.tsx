"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import ELK, { type ElkNode } from "elkjs/lib/elk.bundled.js";
import { Control, Empty, Hint, Label, Meta, cx } from "@kbs/design";

import styles from "./iteration.module.css";

type CountLine = { noun: string; text: string };

type LineageNode = {
  id: string;
  code: string;
  type: string;
  kind?: "beginning" | "latest" | "dangling" | "revision";
  group?: string;
  when: string;
  title: string;
  title_lines: string[];
  counts?: CountLine[];
  evaluations?: string[];
  h: number;
  detail?: string;
};

type LineageEdge = {
  from: string;
  to: string;
  label: string;
  kind: "typed" | "reference" | "outcome" | "external";
  detail?: string;
  count?: number;
};

type JsonTree =
  | { kind: "object"; entries: [string, JsonTree][] }
  | { kind: "array"; items: JsonTree[] }
  | { kind: "scalar"; text: string; tone?: string };

type Detail = {
  id: string;
  code: string;
  type: string;
  when: string;
  title: string;
  rows: [string, JsonTree][];
};

type Lineage = {
  project?: string;
  summary?: string;
  nodes?: LineageNode[];
  edges?: LineageEdge[];
  details?: Record<string, Detail>;
  focus?: { nodes: LineageNode[]; edges: LineageEdge[] };
};

type Placed = { x: number; y: number; h: number };
type Scene = {
  width: number;
  height: number;
  nodes: Map<string, Placed>;
  edges: { points: { x: number; y: number }[]; kind: string; index: number }[];
};

const CARD_W = 200;
const TITLE_TOP = 18;
const LINE_H = 10;

async function layoutScene(
  nodes: LineageNode[],
  edges: LineageEdge[],
  direction: "UP" | "DOWN",
): Promise<Scene> {
  const main = direction === "UP";
  const padding = main ? 30 : 22;
  const layout = (await new ELK().layout({
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": direction,
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.spacing.nodeNode": main ? "30" : "26",
      "elk.layered.spacing.nodeNodeBetweenLayers": main ? "84" : "64",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.layered.crossingMinimization.semiInteractive": "true",
      "elk.padding": `[top=${padding},left=${padding},bottom=${padding},right=${padding}]`,
    },
    children: nodes.map((node) => ({
      id: node.id,
      width: CARD_W,
      height: node.h,
    })),
    edges: edges.map((edge, index) => ({
      id: `e${index}`,
      sources: [edge.from],
      targets: [edge.to],
    })),
  })) as ElkNode;

  const placed = new Map<string, Placed>();
  for (const child of layout.children ?? []) {
    placed.set(child.id, {
      x: child.x ?? 0,
      y: child.y ?? 0,
      h: child.height ?? 0,
    });
  }
  const routes: Scene["edges"] = [];
  for (const routed of layout.edges ?? []) {
    const section = routed.sections?.[0];
    if (!section) continue;
    const index = Number(routed.id.replace("e", ""));
    routes.push({
      points: [
        section.startPoint,
        ...(section.bendPoints ?? []),
        section.endPoint,
      ],
      kind: edges[index]?.kind ?? "typed",
      index,
    });
  }
  return {
    width: layout.width ?? 0,
    height: layout.height ?? 0,
    nodes: placed,
    edges: routes,
  };
}

function toneOf(node: LineageNode): string {
  return node.kind ?? node.group ?? "revision";
}

function polyline(points: { x: number; y: number }[]): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
}

function Card({
  node,
  place,
  onOpen,
}: {
  node: LineageNode;
  place: Placed;
  onOpen: (id: string) => void;
}) {
  const lines = node.title_lines?.length ? node.title_lines : [node.title];
  const counts = node.counts ?? [];
  const evaluations = node.evaluations ?? [];
  return (
    <button
      type="button"
      className={styles.card}
      data-tone={toneOf(node)}
      data-revision={node.kind && node.kind !== "beginning" ? "true" : undefined}
      style={{
        left: place.x,
        top: place.y,
        width: CARD_W,
        height: node.h,
      }}
      onPointerDown={(event) => {
        // Pressing a card is a click, not the start of a pan.
        event.stopPropagation();
      }}
      onClick={() => onOpen(node.id)}
      title={node.detail ?? `${node.type} ${node.code}\n${node.when}\n${node.title}`}
    >
      <span className={styles.banner}>
        <span className={styles.etype}>{node.type.toUpperCase()}</span>
        <span className={styles.bcode}>{node.code}</span>
        {node.when ? <span className={styles.when}>{node.when}</span> : null}
      </span>
      <span className={styles.title} style={{ top: TITLE_TOP }}>
        {lines.map((line, index) => (
          <span key={`${line}:${index}`}>{line}</span>
        ))}
      </span>
      {counts.length ? (
        <span
          className={styles.counts}
          style={{ top: TITLE_TOP + lines.length * LINE_H }}
        >
          {counts.map((line) => (
            <span key={line.noun} data-noun={line.noun}>
              {line.text}
            </span>
          ))}
        </span>
      ) : null}
      {evaluations.length ? (
        <span
          className={styles.evaluated}
          style={{
            top: TITLE_TOP + (lines.length + counts.length) * LINE_H,
          }}
        >
          evaluated {evaluations.join(", ")}
        </span>
      ) : null}
    </button>
  );
}

function GraphCanvas({
  nodes,
  edges,
  scene,
  onOpen,
  className,
}: {
  nodes: LineageNode[];
  edges: LineageEdge[];
  scene: Scene;
  onOpen: (id: string) => void;
  className?: string;
}) {
  const marker = `lineage-head-${useId().replaceAll(":", "")}`;
  return (
    <div
      className={cx(styles.scene, className)}
      style={{ width: scene.width, height: scene.height }}
    >
      <svg
        className={styles.edges}
        width={scene.width}
        height={scene.height}
        aria-hidden="true"
      >
        <defs>
          <marker
            id={marker}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className={styles.arrow} />
          </marker>
        </defs>
        {scene.edges.map((route) => {
          const edge = edges[route.index];
          return (
            <path
              key={`${route.index}:${route.points.length}`}
              d={polyline(route.points)}
              data-kind={route.kind}
              markerEnd={`url(#${marker})`}
            >
              <title>
                {edge?.detail ||
                  (edge?.count ? `${edge.count} events collapsed` : edge?.label)}
              </title>
            </path>
          );
        })}
      </svg>
      {nodes.map((node) => {
        const place = scene.nodes.get(node.id);
        if (!place) return null;
        return (
          <Card key={node.id} node={node} place={place} onOpen={onOpen} />
        );
      })}
    </div>
  );
}

function StructuredValue({ value }: { value: JsonTree }) {
  if (value.kind === "scalar") {
    return (
      <span className={styles.value} data-tone={value.tone ?? "string"}>
        {value.text}
      </span>
    );
  }
  if (value.kind === "array") {
    return (
      <ol className={styles.array}>
        {value.items.map((item, index) => (
          <li key={index}>
            <StructuredValue value={item} />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <dl className={styles.object}>
      {value.entries.map(([key, item]) => (
        <div key={key} className={styles.valueRow}>
          <dt>{key}</dt>
          <dd>
            <StructuredValue value={item} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = `lineage-dialog-${useId().replaceAll(":", "")}`;
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  return (
    <div
      className={styles.overlay}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={cx(styles.dialog, wide && styles.dialogWide)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className={styles.dialogHead}>
          <h2 id={titleId}>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            ref={closeRef}
          >
            close ×
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

function usePanZoom({
  width,
  height,
  mode,
  latestX,
  latestY,
}: {
  width: number;
  height: number;
  mode: "fit" | "latest";
  latestX?: number;
  latestY?: number;
}) {
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const panRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const padding = 60;

  const measure = useCallback((node: HTMLDivElement | null) => {
    canvasRef.current = node;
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

  const fit = useCallback(() => {
    if (!width || !height || !size.width || !size.height) return;
    const k = Math.max(
      0.01,
      Math.min(
        1,
        (size.width - padding * 2) / width,
        (size.height - padding * 2) / height,
      ),
    );
    setView({
      k,
      x: (size.width - width * k) / 2,
      y: (size.height - height * k) / 2,
    });
  }, [width, height, size]);

  const openLatest = useCallback(() => {
    if (!width || !height || !size.width || !size.height) return;
    const k = Math.min(
      1,
      (size.width - padding * 2) / width,
      (size.height - padding * 2) / height,
    );
    if (k >= 1) {
      setView({
        k: 1,
        x: (size.width - width) / 2,
        y: (size.height - height) / 2,
      });
      return;
    }
    const top = latestY ?? 0;
    setView({
      k: 1,
      x: latestX === undefined ? 0 : size.width / 2 - (latestX + CARD_W / 2),
      y: padding - top,
    });
  }, [width, height, size, latestX, latestY]);

  const frame = mode === "latest" ? openLatest : fit;
  useEffect(() => {
    frame();
  }, [frame]);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const target: HTMLDivElement = element;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      setView((current) => {
        const px = event.clientX - target.getBoundingClientRect().left;
        const py = event.clientY - target.getBoundingClientRect().top;
        const k = Math.min(
          1.8,
          Math.max(0.2, current.k * Math.exp(-event.deltaY * 0.0015)),
        );
        const ratio = k / current.k;
        return {
          k,
          x: px - (px - current.x) * ratio,
          y: py - (py - current.y) * ratio,
        };
      });
    }
    target.addEventListener("wheel", onWheel, { passive: false });
    return () => target.removeEventListener("wheel", onWheel);
  }, [width, height]);

  function zoomBy(factor: number) {
    setView((current) => {
      const k = Math.min(1.8, Math.max(0.2, current.k * factor));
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
    setView((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
  }

  function endPan(event: React.PointerEvent<HTMLDivElement>) {
    panRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return { measure, view, zoomBy, fit, openLatest, startPan, movePan, endPan };
}

function GraphViewport({
  nodes,
  edges,
  scene,
  onOpen,
  mode,
  latestId,
  topLeft,
  ariaLabel,
  showLatest = false,
}: {
  nodes: LineageNode[];
  edges: LineageEdge[];
  scene: Scene | null;
  onOpen: (id: string) => void;
  mode: "fit" | "latest";
  latestId?: string;
  topLeft?: React.ReactNode;
  ariaLabel: string;
  showLatest?: boolean;
}) {
  const latest = latestId ? scene?.nodes.get(latestId) : undefined;
  const pan = usePanZoom({
    width: scene?.width ?? 0,
    height: scene?.height ?? 0,
    mode,
    latestX: latest?.x,
    latestY: latest?.y,
  });
  return (
    <div className={styles.canvas} ref={pan.measure}>
      <div className={styles.toolbar} role="toolbar" aria-label={ariaLabel}>
        {topLeft ?? <span />}
        <div className={styles.zoomGroup} role="group" aria-label="Zoom">
          <Control
            type="button"
            onClick={() => pan.zoomBy(1 / 1.2)}
            aria-label="Zoom out"
          >
            −
          </Control>
          <Meta>{Math.round(pan.view.k * 100)}%</Meta>
          <Control
            type="button"
            onClick={() => pan.zoomBy(1.2)}
            aria-label="Zoom in"
          >
            +
          </Control>
          <Control type="button" onClick={pan.fit}>
            Fit
          </Control>
          {showLatest ? (
            <Control type="button" onClick={pan.openLatest}>
              Latest
            </Control>
          ) : null}
        </div>
      </div>
      <div
        className={styles.viewport}
        onPointerDown={pan.startPan}
        onPointerMove={pan.movePan}
        onPointerUp={pan.endPan}
        onPointerCancel={pan.endPan}
      >
        {scene ? (
          <div
            className={styles.transformed}
            style={{
              transform: `translate(${pan.view.x}px, ${pan.view.y}px) scale(${pan.view.k})`,
            }}
          >
            <GraphCanvas
              nodes={nodes}
              edges={edges}
              scene={scene}
              onOpen={onOpen}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function IterationGraph({
  focusCode,
  onFocusOpened,
}: {
  focusCode?: string | null;
  onFocusOpened?: () => void;
} = {}) {
  const [payload, setPayload] = useState<Lineage>({});
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const [scene, setScene] = useState<Scene | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{
    nodes: LineageNode[];
    edges: LineageEdge[];
    scene: Scene;
  } | null>(null);
  const [focusLoading, setFocusLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const response = await fetch("api/revisions", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`revisions request failed: ${response.status}`);
        }
        const body = (await response.json()) as Lineage;
        if (!mounted) return;
        setPayload(body);
        setDetails(body.details ?? {});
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

  useEffect(() => {
    const nodes = payload.nodes ?? [];
    const edges = payload.edges ?? [];
    if (!nodes.length) return;
    let current = true;
    void layoutScene(nodes, edges, "UP").then((laid) => {
      if (current) setScene(laid);
    });
    return () => {
      current = false;
    };
  }, [payload]);

  const openFocus = useCallback(async (id: string) => {
    setDetailId(null);
    setFocusId(id);
    setFocus(null);
    setFocusLoading(true);
    try {
      const response = await fetch(
        `api/revisions?focus=${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        throw new Error(`focus request failed: ${response.status}`);
      }
      const body = (await response.json()) as Lineage;
      setDetails((current) => ({ ...current, ...(body.details ?? {}) }));
      if (body.focus) {
        const laid = await layoutScene(
          body.focus.nodes,
          body.focus.edges,
          "DOWN",
        );
        setFocus({
          nodes: body.focus.nodes,
          edges: body.focus.edges,
          scene: laid,
        });
      }
    } catch {
      setFocus(null);
    } finally {
      setFocusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!focusCode || !payload.nodes?.length) return;
    const node = payload.nodes.find(
      (item) => item.code === focusCode && item.kind !== "beginning",
    );
    if (!node) return;
    void openFocus(node.id);
    onFocusOpened?.();
  }, [focusCode, onFocusOpened, openFocus, payload.nodes]);

  useEffect(() => {
    const locked = Boolean(detailId || focusId);
    document.body.classList.toggle(styles.bodyLocked, locked);
    return () => document.body.classList.remove(styles.bodyLocked);
  }, [detailId, focusId]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (detailId) {
        setDetailId(null);
        return;
      }
      if (focusId) setFocusId(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [detailId, focusId]);

  const detail = detailId ? details[detailId] : null;
  const canFocus =
    detail !== null &&
    (payload.nodes ?? []).some(
      (node) => node.id === detail.id && node.kind !== "beginning",
    );

  const summary = payload.summary ?? "";
  const nodes = useMemo(() => payload.nodes ?? [], [payload.nodes]);
  const edges = useMemo(() => payload.edges ?? [], [payload.edges]);

  if (loading) {
    return <Empty className={styles.emptyState}>Loading the ledger…</Empty>;
  }
  if (error) {
    return (
      <Empty className={styles.emptyState}>
        The revisions API is unavailable: {error}
      </Empty>
    );
  }
  if (!nodes.length) {
    return (
      <Empty className={styles.emptyState}>
        No revisions yet. Record a proposal and a revision to start the lineage.
      </Empty>
    );
  }

  return (
    <div className={styles.pane}>
      <GraphViewport
        nodes={nodes}
        edges={edges}
        scene={scene}
        onOpen={setDetailId}
        mode="latest"
        latestId={nodes.find((node) => node.kind === "latest")?.id}
        ariaLabel="Revision graph"
        showLatest
        topLeft={
          <div className={styles.summary}>
            <Label>Revision lineage</Label>
            <Meta>{summary}</Meta>
          </div>
        }
      />

      {focusId ? (
        <Modal
          title={
            focus
              ? `${payload.nodes?.find((node) => node.id === focusId)?.code ?? ""} — dependencies`
              : "Dependencies"
          }
          subtitle={
            payload.nodes?.find((node) => node.id === focusId)?.title ?? ""
          }
          onClose={() => setFocusId(null)}
          wide
        >
          <div className={styles.focusBody}>
            {focusLoading ? (
              <div className={styles.focusNotice}>
                <Hint>Loading the dependency diff…</Hint>
              </div>
            ) : null}
            {!focusLoading && focus ? (
              <GraphViewport
                nodes={focus.nodes}
                edges={focus.edges}
                scene={focus.scene}
                onOpen={setDetailId}
                mode="fit"
                ariaLabel="Dependency graph"
              />
            ) : null}
            {!focusLoading && !focus ? (
              <div className={styles.focusNotice}>
                <Hint>No dependency diff is available for this revision.</Hint>
              </div>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {detail ? (
        <Modal
          title={`${detail.code} · ${detail.type}`}
          subtitle={detail.when ? `${detail.when} · ${detail.id}` : detail.id}
          onClose={() => setDetailId(null)}
        >
          <div className={styles.detailBody}>
            <h3 className={styles.detailTitle}>{detail.title}</h3>
            <dl className={styles.detailRows}>
              {detail.rows.map(([label, value]) => (
                <div key={label} className={styles.detailRow}>
                  <dt>{label}</dt>
                  <dd>
                    <StructuredValue value={value} />
                  </dd>
                </div>
              ))}
            </dl>
            {canFocus ? (
              <button
                type="button"
                className={styles.focusLink}
                onClick={() => void openFocus(detail.id)}
              >
                open focused view →
              </button>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
