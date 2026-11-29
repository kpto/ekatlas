"use client";

import { useMemo } from "react";

import type { ConceptKind } from "@/lib/concepts";
import { searchIndex } from "@/lib/search";
import { subjectKindLabel } from "@/lib/summary";
import type { SearchKind, SearchResult } from "@/lib/types";
import { ConceptGlyph } from "@/shared/ui/ConceptMark";
import { cx } from "@ekatlas/design";
import {
  SEARCH_SUBJECT_KINDS,
  selectionForSearchRecord,
} from "./conceptTarget";
import { useWorkbench } from "./store";
import styles from "./sideBar.module.css";

const CONCEPT_BY_KIND: Record<SearchKind, ConceptKind> = {
  "topology-node": "node",
  "topology-edge": "edge",
  property: "property",
  relation: "table",
  projection: "projection",
  struct: "table",
  field: "field",
  asset: "asset",
  binding: "binding",
  step: "step",
  instruction: "step",
  "workflow-component": "workflow",
};

const RESULT_LIMIT = 40;

/**
 * The search result view. It replaces the explorer view while the search bar is
 * focused; an empty term leaves it empty.
 */
export function SearchResults({ query }: { query: string }) {
  const { state, actions } = useWorkbench();
  const { index } = state;
  const trimmed = query.trim();

  const results = useMemo(() => {
    if (!trimmed) return [];
    return searchIndex(index.searchRecords, trimmed, { limit: RESULT_LIMIT }).filter(
      (record) => SEARCH_SUBJECT_KINDS.has(record.kind),
    );
  }, [index, trimmed]);

  const open = (record: SearchResult, preview: boolean) => {
    const selection = selectionForSearchRecord(record, index.steps);
    if (!selection) return;
    actions.openTab({ selection, preview });
  };

  return (
    <div
      className={cx(styles.results, "thin-scrollbar")}
      data-testid="explorer-search-results"
      aria-label="Search results"
    >
      {trimmed && results.length ? (
        results.map((record) => (
          <button
            key={record.id}
            type="button"
            className={styles.result}
            title={record.label || record.name}
            onClick={() => open(record, true)}
            onDoubleClick={() => open(record, false)}
          >
            <ConceptGlyph
              concept={CONCEPT_BY_KIND[record.kind]}
              className={styles.resultIcon}
            />
            <span className={styles.resultLabel}>
              {record.label || record.name}
            </span>
            <span className={styles.resultMeta}>
              {subjectKindLabel(record.kind)}
            </span>
          </button>
        ))
      ) : trimmed ? (
        <p className={styles.resultEmpty}>No match for “{trimmed}”.</p>
      ) : null}
    </div>
  );
}
