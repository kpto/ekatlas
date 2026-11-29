"use client";

/**
 * The first workbench document: a short tutorial.
 *
 * The steps read the design from the whole argument to one record and the
 * build that produces it. Each screenshot carries numbered comments that name
 * the interface it shows, so the reader learns the parts before using them.
 */

import { ArrowRight } from "lucide-react";

import { cx } from "@ekatlas/design";
import type { WorkspaceProps } from "@/workbench/types";
import styles from "./tutorial.module.css";

interface ShotNote {
  /** Position as a percentage of the screenshot. */
  x: number;
  y: number;
  title: string;
  text: string;
}

interface Shot {
  src: string;
  alt: string;
  width: number;
  height: number;
  testId: string;
  notes: ShotNote[];
}

const WORKBENCH: Shot = {
  src: "/tutorial/workbench.png",
  alt: "The workbench. The side bar carries a search bar above the explorer view, whose Argument and Evidence panes are split by a draggable divider; several documents are open in the tab strip; the graph shows its topology; the Inspector states the graph's purpose and claims.",
  width: 1440,
  height: 900,
  testId: "tutorial-shot-workbench",
  notes: [
    {
      x: 10,
      y: 18,
      title: "Explorer view.",
      text: "A search bar above two foldable panes: Argument holds the graph and its topology, Evidence holds assets, relations, bindings and workflow. Fold a pane from its header; drag the divider between them to resize.",
    },
    {
      x: 40,
      y: 4.5,
      title: "Open documents.",
      text: "Each tab is one document. Single-click previews in one reusable tab; double-click keeps it open.",
    },
    {
      x: 33,
      y: 14,
      title: "Deck index.",
      text: "Visualiser, Meaning, Coverage and Involved steps: the pages of the graph document.",
    },
    {
      x: 53,
      y: 48,
      title: "Graph.",
      text: "The declared topology. Click a node to inspect it without opening a document.",
    },
    {
      x: 88,
      y: 24,
      title: "Inspector.",
      text: "The selected entity's facts. Here the graph's purpose and claims, read without opening a document.",
    },
  ],
};

const NODE: Shot = {
  src: "/tutorial/node-constitution.png",
  alt: "A node document. The Constitution card shows graph ancestry in the GRAPH frame, the binding in the FULFILMENT frame, and the relation and asset in the RELATION frame.",
  width: 1137,
  height: 866,
  testId: "tutorial-shot-node",
  notes: [
    {
      x: 18,
      y: 6,
      title: "Record identity.",
      text: "The node this document is about, with its labels, identity and licence.",
    },
    {
      x: 41,
      y: 15,
      title: "Deck index.",
      text: "Constitution, Meaning, Contribution, Properties, Connections, Bindings and Involved steps.",
    },
    {
      x: 37,
      y: 38,
      title: "GRAPH.",
      text: "What the graph asserts: this record and the parent records it belongs to.",
    },
    {
      x: 72,
      y: 54,
      title: "FULFILMENT.",
      text: "The binding that answers the record's use; its purpose states how it does so.",
    },
    {
      x: 72,
      y: 64,
      title: "RELATION.",
      text: "The relation and asset that supply the record: definition, grain and identity.",
    },
  ],
};

const WORKFLOW: Shot = {
  src: "/tutorial/workflow.png",
  alt: "A Workflow collection. Its Visualiser shows component boxes connected by artifact edges, from duckdb and core through deduplication and merging to meta_graph, neo4j and catalogue.",
  width: 1137,
  height: 866,
  testId: "tutorial-shot-workflow",
  notes: [
    {
      x: 22,
      y: 6,
      title: "Production account.",
      text: "The Workflow collection, with its item, meaning and produced/consumed counts.",
    },
    {
      x: 31,
      y: 15,
      title: "Deck index.",
      text: "Visualiser, Constitution, Contribution, Items, Coverage and Involved steps.",
    },
    {
      x: 18,
      y: 19.5,
      title: "Filters.",
      text: "Narrow the steps by query, component or instruction.",
    },
    {
      x: 62,
      y: 60,
      title: "Visualiser.",
      text: "Components and the artifacts they hand on; each edge is an artifact connection.",
    },
  ],
};

function AnnotatedShot({ shot }: { shot: Shot }) {
  return (
    <div className={styles.annotated}>
      <div className={styles.shotWrap}>
        <img
          className={styles.shot}
          src={shot.src}
          alt={shot.alt}
          width={shot.width}
          height={shot.height}
          decoding="async"
          data-testid={shot.testId}
        />
        {shot.notes.map((note, index) => (
          <span
            aria-hidden
            className={styles.pin}
            key={note.title}
            style={{ left: `${note.x}%`, top: `${note.y}%` }}
            data-testid={`${shot.testId}-pin-${index + 1}`}
          >
            {index + 1}
          </span>
        ))}
      </div>
      <ol className={styles.notes} aria-label="Comments on this screenshot">
        {shot.notes.map((note, index) => (
          <li className={styles.note} key={note.title}>
            <span className={styles.noteNumber} aria-hidden>
              {index + 1}
            </span>
            <span className={styles.noteText}>
              <strong className={styles.noteTitle}>{note.title}</strong>{" "}
              {note.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TutorialEditor(props: WorkspaceProps) {
  return (
    <article
      className={styles.root}
      data-testid="tutorial-editor"
      data-concept="tutorial"
    >
      <div className={cx(styles.body, "thin-scrollbar")}>
        <div className={styles.content}>
          <ol className={styles.steps} aria-label="How to read the viewer">
            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>01</p>
                  <h2 className={styles.stepTitle}>Explore the whole design</h2>
                  <p className={styles.stepText}>
                    The side bar carries a search bar above the explorer view.
                    The explorer view holds two panes: Argument for the graph and
                    its topology, and Evidence for the assets, relations,
                    bindings and workflow behind it; drag the divider between
                    them to resize. Type in the search bar to rank the documents
                    that match. Every open tab is one document. Single-click a row
                    to preview it; double-click to keep it open. The Graph
                    document draws the topology in its Visualiser, states the
                    argument in Meaning — purpose, claims and limitations — and
                    names its assets and licence in Coverage. Click a node in the
                    graph to inspect it without opening a document.
                  </p>
                </div>
                <figure className={styles.figure}>
                  <AnnotatedShot shot={WORKBENCH} />
                  <figcaption className={styles.caption}>
                    The whole design: layers, open documents, the graph and the
                    Inspector's meaning.
                  </figcaption>
                </figure>
              </section>
            </li>

            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>02</p>
                  <h2 className={styles.stepTitle}>
                    Read a record's constitution
                  </h2>
                  <p className={styles.stepText}>
                    A node's Constitution is the two-axis model in one card.
                    Records are what the graph asserts: purpose, claims and
                    limitations. Relations are what the domain contains: an
                    asset, its source relations and the derived relations built
                    from them. A binding is the fulfilment — how a relation
                    answers one record's use, at which grain and identity, and
                    where it falls short.
                  </p>
                  <p className={styles.stepText}>
                    The rest of the deck adds Contribution, Meaning, Properties,
                    Connections and Bindings. Involved steps narrows the
                    workflow to the steps that build it.
                  </p>
                </div>
                <figure className={styles.figure}>
                  <AnnotatedShot shot={NODE} />
                  <figcaption className={styles.caption}>
                    A node: GRAPH, FULFILMENT and RELATION in one Constitution,
                    then contribution, meaning, members, connections, bindings
                    and involved steps.
                  </figcaption>
                </figure>
              </section>
            </li>

            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>03</p>
                  <h2 className={styles.stepTitle}>See how it is built</h2>
                  <p className={styles.stepText}>
                    The Workflow document is the production account: components,
                    steps and the artifacts they hand on. Its Visualiser draws
                    the component DAG; Items lists the components and steps;
                    Coverage measures how complete the layer is; Involved steps
                    narrows the workflow to the steps one subject needs.
                  </p>
                </div>
                <figure className={styles.figure}>
                  <AnnotatedShot shot={WORKFLOW} />
                  <figcaption className={styles.caption}>
                    The Workflow: components, artifact connections and their
                    steps.
                  </figcaption>
                </figure>
              </section>
            </li>
          </ol>
        </div>
      </div>

      <div className={styles.action}>
        <div className={styles.actionInner}>
          <button
            type="button"
            className={styles.cta}
            onClick={() => props.actions.showGraph()}
            data-testid="tutorial-open-graph"
          >
            Open Graph
            <ArrowRight aria-hidden className={styles.ctaIcon} />
          </button>
          <p className={styles.actionHint}>
            Opens the graph document; this tutorial stays open beside it.
          </p>
        </div>
      </div>
    </article>
  );
}
