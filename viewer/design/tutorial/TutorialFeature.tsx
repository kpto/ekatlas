"use client";

/**
 * The first workbench document: a short tutorial.
 *
 * The steps read the design from the whole argument to one record and the
 * build that produces it. Each step uses a real viewer screenshot as its
 * evidence, so the tutorial teaches the interface it describes.
 */

import { ArrowRight } from "lucide-react";

import { TabBanner } from "@/shared/ui/TabBanner";
import { cx } from "@kbs/design";
import type { WorkspaceProps } from "@/workbench/types";
import styles from "./tutorial.module.css";

export function TutorialEditor(props: WorkspaceProps) {
  return (
    <article
      className={styles.root}
      data-testid="tutorial-editor"
      data-concept="tutorial"
    >
      <TabBanner
        className={styles.banner}
        concept="tutorial"
        kicker="Start here"
        title="Tutorial"
        subtitle="Read the design, then open it."
        facts={[
          { label: "Steps", value: "4" },
          { label: "Axes", value: "2" },
        ]}
      />

      <div className={cx(styles.body, "thin-scrollbar")}>
        <div className={styles.content}>
          <ol className={styles.steps} aria-label="How to read the viewer">
            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>01</p>
                  <h2 className={styles.stepTitle}>Explore the whole design</h2>
                  <p className={styles.stepText}>
                    The Explorer lists every layer of the design, and every open
                    tab is one document. Single-click a row to preview it;
                    double-click to keep it open. The Graph document draws the
                    topology in its Visualiser, states the argument in Meaning —
                    purpose, claims and limitations — and names its assets and
                    licence in Coverage. Click a node in the graph to inspect it
                    without opening a document.
                  </p>
                </div>
                <figure className={styles.figure}>
                  <img
                    className={styles.shot}
                    src="/tutorial/workbench.png"
                    alt="The workbench. The Explorer lists assets, relations, records and the workflow; several documents are open in the tab strip; the graph shows its topology; the Inspector's Meaning tab states the graph's purpose and claims."
                    width={1440}
                    height={900}
                    decoding="async"
                    data-testid="tutorial-shot-workbench"
                  />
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
                  <h2 className={styles.stepTitle}>Follow the two axes</h2>
                  <p className={styles.stepText}>
                    Records are what the graph asserts: purpose, claims and
                    limitations. Relations are what the domain contains: an
                    asset, its source relations and the derived relations built
                    from them. A binding is the fulfilment — how a relation
                    answers one record's use, at which grain and identity, and
                    where it falls short. The banner names the binding's record;
                    the Constitution names the fulfilment and the relation.
                  </p>
                </div>
                <figure className={styles.figure}>
                  <img
                    className={styles.shot}
                    src="/tutorial/binding-constitution.png"
                    alt="A binding document. The banner names its record. The Constitution shows the binding in the FULFILMENT frame, and its relation and asset below in the RELATION frame."
                    width={1137}
                    height={866}
                    decoding="async"
                    data-testid="tutorial-shot-binding"
                  />
                  <figcaption className={styles.caption}>
                    A binding: RECORD in the banner, FULFILMENT and RELATION in
                    the Constitution.
                  </figcaption>
                </figure>
              </section>
            </li>

            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>03</p>
                  <h2 className={styles.stepTitle}>
                    Read a record's constitution
                  </h2>
                  <p className={styles.stepText}>
                    Open a node or edge and its Constitution traces the chain
                    that produces it. Contribution shows what it adds to the
                    record above. Meaning states the record's contract;
                    Properties, Connections and Bindings carry its members and
                    edges. Involved steps narrows the workflow to the steps that
                    build it.
                  </p>
                </div>
                <figure className={styles.figure}>
                  <img
                    className={styles.shot}
                    src="/tutorial/node-constitution.png"
                    alt="A node document. The Constitution card shows graph ancestry in the GRAPH frame, the binding in the FULFILMENT frame, and the relation and asset in the RELATION frame."
                    width={1137}
                    height={866}
                    decoding="async"
                    data-testid="tutorial-shot-node"
                  />
                  <figcaption className={styles.caption}>
                    A node: constitution, contribution, meaning, members,
                    connections, bindings and involved steps.
                  </figcaption>
                </figure>
              </section>
            </li>

            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>04</p>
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
                  <img
                    className={styles.shot}
                    src="/tutorial/workflow.png"
                    alt="A Workflow collection. Its Visualiser shows component boxes connected by artifact edges, from duckdb and core through deduplication and merging to meta_graph, neo4j and catalogue."
                    width={1137}
                    height={866}
                    decoding="async"
                    data-testid="tutorial-shot-workflow"
                  />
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
