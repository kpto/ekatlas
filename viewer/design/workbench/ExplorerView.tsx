"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";

import { ArgumentExplorer, EvidenceExplorer } from "@/detail/DetailFeature";
import { cx } from "@ekatlas/design";
import { Splitter } from "./Splitter";
import { useWorkbench } from "./store";
import { MAX_EXPLORER_SPLIT, MIN_EXPLORER_SPLIT } from "./types";
import styles from "./sideBar.module.css";

function count(value: number, noun: string): string {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

/**
 * The explorer view: the Argument and Evidence panes, each a foldable card,
 * with a draggable divider between them while both are open. The divider is the
 * only separation between the two cards.
 */
export function ExplorerView() {
  const { state, actions } = useWorkbench();
  const { index } = state;
  const stats = index.stats;
  const container = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [argumentOpen, setArgumentOpen] = useState(true);
  const [evidenceOpen, setEvidenceOpen] = useState(true);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setHeight(element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bothOpen = argumentOpen && evidenceOpen;
  const argumentHeight = Math.round(state.layout.explorerSplit * height);

  return (
    <div
      className={styles.explorerView}
      data-testid="explorer-view"
      ref={container}
    >
      {height > 0 ? (
        <>
          <section
            className={cx(
              styles.pane,
              argumentOpen && !evidenceOpen && styles.paneGrow,
            )}
            style={bothOpen ? { height: argumentHeight } : undefined}
            data-open={argumentOpen ? "true" : undefined}
            data-testid="explorer-pane-argument"
          >
            <button
              type="button"
              className={styles.paneHeader}
              aria-expanded={argumentOpen}
              onClick={() => setArgumentOpen((current) => !current)}
              data-testid="explorer-pane-argument-toggle"
            >
              <ChevronRight
                aria-hidden
                className={cx(
                  "size-3 transition-transform",
                  argumentOpen && "rotate-90",
                )}
              />
              <span className={styles.paneTitle}>Argument</span>
              <span className={styles.paneMeta}>
                {count(stats.topologyNodes, "node")} ·{" "}
                {count(stats.topologyEdges, "edge")}
              </span>
            </button>
            {argumentOpen ? (
              <div className={styles.paneBody}>
                <ArgumentExplorer state={state} actions={actions} />
              </div>
            ) : null}
          </section>

          {bothOpen ? (
            <Splitter
              orientation="horizontal"
              value={argumentHeight}
              min={Math.round(MIN_EXPLORER_SPLIT * height)}
              max={Math.round(MAX_EXPLORER_SPLIT * height)}
              label="Resize the Argument and Evidence panes"
              onChange={(value) =>
                actions.setLayout({ explorerSplit: value / height })
              }
            />
          ) : null}

          <section
            className={cx(styles.pane, evidenceOpen && styles.paneGrow)}
            data-open={evidenceOpen ? "true" : undefined}
            data-testid="explorer-pane-evidence"
          >
            <button
              type="button"
              className={styles.paneHeader}
              aria-expanded={evidenceOpen}
              onClick={() => setEvidenceOpen((current) => !current)}
              data-testid="explorer-pane-evidence-toggle"
            >
              <ChevronRight
                aria-hidden
                className={cx(
                  "size-3 transition-transform",
                  evidenceOpen && "rotate-90",
                )}
              />
              <span className={styles.paneTitle}>Evidence</span>
              <span className={styles.paneMeta}>
                {count(stats.assets, "asset")} ·{" "}
                {count(stats.bindings, "binding")}
              </span>
            </button>
            {evidenceOpen ? (
              <div className={styles.paneBody}>
                <EvidenceExplorer state={state} actions={actions} />
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
