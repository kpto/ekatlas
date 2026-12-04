"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";

import type { ConceptKind } from "@/lib/concepts";
import { concepts } from "@/shared/ui/concepts";
import { GraphCanvas } from "@/shared/ui/GraphCanvas";
import {
  ConceptPill,
  conceptTargetFor,
  type ConceptPillProps,
} from "./ConceptPill";
import { useConceptPreview } from "@/shared/ui/ConceptPreview";
import { cx } from "@ekatlas/design";
import type { ConstitutionModel, ConstitutionNode } from "../model/constitution";
import {
  buildConstitutionScene,
  type ConstitutionScene,
} from "./constitutionScene";
import styles from "./constitution.module.css";

export interface ConstitutionProps {
  model: ConstitutionModel;
  /** The direction this DAG reads; used for the accessible name. */
  label?: string;
}

/** A constitution level names the same layers with one relation spelling. */
function pillConcept(kind: ConstitutionNode["kind"]): ConceptKind {
  if (kind === "relation") return "table";
  if (kind === "abstract") return "abstractNode";
  return kind;
}

function Box({
  node,
  root = false,
  binding = false,
  text,
  component,
  bindingIndex,
  stepId,
}: {
  node: ConstitutionNode;
  root?: boolean;
  binding?: boolean;
  text?: string;
  component?: string;
  bindingIndex?: number;
  stepId?: [string, string];
}) {
  const meaningPurpose = node.meaning.purpose;
  const body =
    node.text ?? text ?? meaningPurpose ?? "No purpose is stated.";
  const concept = node.abstract
    ? node.kind === "edge"
      ? "abstractEdge"
      : "abstractNode"
    : pillConcept(node.kind);
  const boxRef = useRef<HTMLDivElement>(null);
  const pillProps: ConceptPillProps = {
    concept,
    name: node.name,
    ...(node.collection ? { collection: node.collection.id } : {}),
    ...((node.component ?? component)
      ? { component: node.component ?? component }
      : {}),
    ...(node.stepId ?? stepId ? { stepId: node.stepId ?? stepId } : {}),
    ...((node.bindingIndex ?? bindingIndex) !== undefined
      ? { bindingIndex: node.bindingIndex ?? bindingIndex }
      : {}),
    size: "lg",
    active: node.current,
  };
  const preview = useConceptPreview(conceptTargetFor(pillProps));
  const openPreview = () => {
    if (boxRef.current) preview.open(boxRef.current);
  };
  const schedulePreview = () => {
    if (boxRef.current) preview.scheduleOpen(boxRef.current);
  };
  return (
    <div
      ref={boxRef}
      className={cx(
        styles.constitutionBox,
        root && styles.constitutionBoxRoot,
        binding && styles.constitutionBoxBinding,
        node.current && styles.constitutionBoxCurrent,
      )}
      style={
        {
          "--constitution-concept": concepts[concept].color,
        } as CSSProperties
      }
      data-root={root || undefined}
      data-binding={binding || undefined}
      data-current={node.current || undefined}
      onMouseEnter={schedulePreview}
      onMouseLeave={preview.scheduleClose}
      onFocus={openPreview}
      onBlur={preview.scheduleClose}
    >
      <div className={styles.constitutionMeta}>
        <ConceptPill
          {...pillProps}
          preview={false}
          describedBy={preview.describedBy}
        />
        {node.current ? (
          <span className={styles.constitutionTag} data-current>
            current
          </span>
        ) : !binding && node.detail ? (
          <span className={styles.constitutionTag}>{node.detail}</span>
        ) : null}
      </div>
      <span
        className={cx(
          styles.constitutionText,
          !meaningPurpose && !text && styles.constitutionMissing,
        )}
      >
        {body}
      </span>
      {preview.popup}
    </div>
  );
}

/**
 * One renderer for the constitution scene. The scene is a DAG: every node is a
 * declaration box, every edge points from the supply to the consumer, and a
 * shared node is drawn once.
 */
function ConstitutionSceneView({
  scene,
  selectedId,
  onSelect,
}: {
  scene: ConstitutionScene;
  selectedId?: string;
  onSelect(id: string): void;
}) {
  const incident = useMemo(() => {
    if (!selectedId) return new Set<string>();
    return new Set(
      scene.edges
        .filter(
          (edge) => edge.source === selectedId || edge.target === selectedId,
        )
        .map((edge) => edge.id),
    );
  }, [scene.edges, selectedId]);
  const markerId = `constitution-arrow-${useId().replaceAll(":", "")}`;

  return (
    <>
      <g
        transform={`translate(${scene.offset.x} ${scene.offset.y})`}
      >
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="12"
            markerHeight="12"
            orient="auto-start-reverse"
          >
            <path
              d="M 0 0 L 10 5 L 0 10 z"
              className={styles.constitutionArrow}
            />
          </marker>
        </defs>
        <g data-constitution-frames pointerEvents="none">
          {scene.frames.map((frame) => (
            <rect
              key={frame.id}
              className={styles.constitutionFrame}
              data-axis={frame.id}
              x={frame.x}
              y={frame.y}
              width={frame.width}
              height={frame.height}
              rx={6}
            />
          ))}
        </g>

        <g data-constitution-edges pointerEvents="none">
          {scene.edges.map((edge) => {
            const highlighted = incident.has(edge.id);
            const stroke = highlighted
              ? "var(--color-selection-strong)"
              : "var(--color-selection)";
            return (
              <path
                key={edge.id}
                d={edge.path}
                fill="none"
                stroke={stroke}
                strokeWidth={highlighted ? 1.6 : 1}
                data-constitution-edge={edge.id}
                data-active={highlighted || undefined}
                markerEnd={`url(#${markerId})`}
                opacity={selectedId && !highlighted ? 0.12 : 1}
              />
            );
          })}
        </g>

        <g data-constitution-nodes>
          {scene.nodes.map((node) => (
            <foreignObject
              key={node.id}
              x={node.x}
              y={node.y}
              width={node.width}
              height={node.height}
              opacity={selectedId && node.id !== selectedId ? 0.28 : 1}
            >
              <div
                className={styles.constitutionSceneNode}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(node.id);
                }}
              >
                <Box
                  node={node.node}
                  root={node.axis === "subject"}
                  binding={node.axis === "binding" && !node.node.collection}
                  text={node.text}
                  component={node.component}
                  bindingIndex={node.bindingIndex}
                  stepId={node.stepId}
                />
              </div>
            </foreignObject>
          ))}
        </g>

        <g pointerEvents="none">
          {scene.labels.map((label) => (
            <text
              key={label.text}
              className={styles.constitutionSceneLabel}
              x={label.x}
              y={label.y}
              textAnchor="start"
            >
              {label.text}
            </text>
          ))}
          {scene.notes.map((note) => (
            <text
              key={note.text}
              className={styles.constitutionSceneNote}
              x={note.x}
              y={note.y}
              textAnchor="middle"
            >
              {note.text}
            </text>
          ))}
        </g>
      </g>
    </>
  );
}

/**
 * The subject as one constitution DAG: the graph ancestry on the left, the
 * relation provenance on the right and the binding nodes between them in the
 * fulfilment frame. Every edge points up from the supply to the consumer;
 * shared declarations are one node. Selecting a node dims the rest and keeps
 * its incident edges; a node's pill carries the universal concept preview.
 */
export function Constitution({
  model,
  label = "Constitution",
}: ConstitutionProps) {
  const [selectedId, setSelectedId] = useState<string>();
  const [scene, setScene] = useState<ConstitutionScene | null>(null);

  useEffect(() => {
    let current = true;
    void buildConstitutionScene(model).then((next) => {
      if (current) setScene(next);
    });
    return () => {
      current = false;
    };
  }, [model]);

  const fitKey = scene
    ? [
        ...scene.nodes.map((node) => node.id),
        ...scene.edges.map((edge) => edge.id),
      ].join("|")
    : "";

  return (
    <div className={styles.constitution} aria-label={label}>
      {scene ? (
        <GraphCanvas
          width={scene.width}
          height={scene.height}
          className={styles.constitutionCanvas}
          testId="constitution-graph"
          ariaLabel={`${label} graph`}
          minFitScale={0.4}
          fitKey={fitKey}
          onBackgroundClick={() => setSelectedId(undefined)}
        >
          <ConstitutionSceneView
            scene={scene}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </GraphCanvas>
      ) : null}
    </div>
  );
}
