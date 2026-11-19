"use client";

/**
 * The first workbench document: a short tutorial.
 *
 * Three steps answer the questions a new reader has — where things are, what a
 * node is made of, and how the design is argued — then one primary action
 * opens the Graph. The tutorial is a document like any other, so it stays open
 * beside the graph it opens.
 */

import { ArrowRight } from "lucide-react";

import type { ConceptKind } from "@/lib/concepts";
import { ConceptGlyph } from "@/shared/ui/ConceptMark";
import { TabBanner } from "@/shared/ui/TabBanner";
import { cx } from "@kbs/design";
import type { WorkspaceProps } from "@/workbench/types";
import styles from "./tutorial.module.css";

const CONSTITUTION_CHAIN: Array<{ concept: ConceptKind; label: string }> = [
  { concept: "asset", label: "Asset" },
  { concept: "table", label: "Source relation" },
  { concept: "projection", label: "Derived relation" },
  { concept: "binding", label: "Binding" },
  { concept: "node", label: "Node" },
];

const GESTURES: Array<{ input: string; result: string }> = [
  { input: "Single click", result: "Preview a document" },
  { input: "Double click", result: "Keep it open" },
  { input: "Click a node", result: "Inspect it" },
];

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
          { label: "Steps", value: "3" },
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
                  <h2 className={styles.stepTitle}>Find your way</h2>
                  <p className={styles.stepText}>
                    The Explorer lists the whole design, and every open tab is
                    one document. Single-click a row to preview it in one
                    reusable tab, or double-click to keep it open. In the graph,
                    click a node to inspect it without opening a document.
                  </p>
                </div>
                <dl className={styles.gestures}>
                  {GESTURES.map((gesture) => (
                    <div className={styles.gesture} key={gesture.input}>
                      <dt>{gesture.input}</dt>
                      <dd>{gesture.result}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </li>

            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>02</p>
                  <h2 className={styles.stepTitle}>Read a node constitution</h2>
                  <p className={styles.stepText}>
                    Double-click a node in the Explorer, or click it in the
                    graph and choose Detail in the Inspector. Its first card,
                    Constitution, traces the chain that produces it. The rest of
                    the deck states its meaning, properties, connections and
                    the bindings that compute it.
                  </p>
                </div>
                <ol
                  className={styles.chain}
                  aria-label="A node constitution, from the asset to the node"
                >
                  {CONSTITUTION_CHAIN.map((item, index) => (
                    <li className={styles.chainStep} key={item.concept}>
                      {index > 0 ? (
                        <span className={styles.chainArrow} aria-hidden>
                          ↓
                        </span>
                      ) : null}
                      <span className={styles.chainChip}>
                        <ConceptGlyph
                          concept={item.concept}
                          className={styles.chainGlyph}
                        />
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            </li>

            <li>
              <section className={styles.step}>
                <div className={styles.stepCopy}>
                  <p className={styles.stepNumber}>03</p>
                  <h2 className={styles.stepTitle}>See the two axes</h2>
                  <p className={styles.stepText}>
                    Records are what the graph asserts: purpose, claims and
                    limitations. Relations are what the domain contains: an
                    asset, its source relations and the derived relations built
                    from them. A binding is the fulfilment — how a relation
                    answers one record's use, at which grain and identity, and
                    where it falls short.
                  </p>
                </div>
                <div
                  className={styles.axis}
                  role="group"
                  aria-label="Records and relations, joined by a binding"
                >
                  <div className={styles.axisSide}>
                    <span className={styles.axisCaption}>Records</span>
                    <span className={styles.axisTitle}>
                      What the graph asserts
                    </span>
                    <span className={styles.axisDetail}>
                      purpose, claims, limitations
                    </span>
                  </div>
                  <div className={styles.axisSide}>
                    <span className={styles.axisCaption}>Relations</span>
                    <span className={styles.axisTitle}>
                      What the domain contains
                    </span>
                    <span className={styles.axisDetail}>
                      asset → source → derived
                    </span>
                  </div>
                  <span className={styles.axisArrow} aria-hidden>
                    ↑
                  </span>
                  <span className={styles.axisArrow} aria-hidden>
                    ↑
                  </span>
                  <div className={styles.axisBinding}>
                    <ConceptGlyph
                      concept="binding"
                      className={styles.chainGlyph}
                    />
                    <span>
                      <strong>Binding</strong> · the fulfilment that answers a
                      record's use
                    </span>
                  </div>
                </div>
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
