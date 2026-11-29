"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CircleDot, FileText, Search, X } from "lucide-react";

import { searchIndex } from "@/lib/search";
import { Kbd } from "@ekatlas/design";
import { subjectKindLabel } from "@/lib/summary";
import { cx } from "@ekatlas/design";
import {
  SEARCH_SUBJECT_KINDS,
  selectionForSearchRecord,
} from "./conceptTarget";
import { useWorkbench } from "./store";
import type { SubjectSelection } from "./types";
import styles from "./commandPalette.module.css";

export interface CommandPaletteProps {
  onClose(): void;
}

interface PaletteItem {
  id: string;
  group: "subject";
  label: string;
  detail: string;
  selection: SubjectSelection;
}

export function CommandPalette({ onClose }: CommandPaletteProps) {
  const { state, actions } = useWorkbench();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const subjectItems = useMemo<PaletteItem[]>(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    return searchIndex(state.index.searchRecords, trimmed, { limit: 18 })
      .filter((record) => SEARCH_SUBJECT_KINDS.has(record.kind))
      .flatMap((record) => {
        const selection = selectionForSearchRecord(record, state.index.steps);
        if (!selection) return [];
        return [
          {
            id: `subject:${record.kind}:${record.id}`,
            group: "subject" as const,
            label: record.label || record.name,
            detail: `${subjectKindLabel(record.kind)} · ${record.detail}`,
            selection,
          },
        ];
      });
  }, [query, state.index]);

  const items = subjectItems;
  const boundedActive = items.length === 0 ? 0 : Math.min(active, items.length - 1);

  const choose = (item: PaletteItem | undefined) => {
    if (!item) return;
    actions.openTab({ selection: item.selection });
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => (items.length ? (current + 1) % items.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) =>
        items.length ? (current - 1 + items.length) % items.length : 0,
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(items[boundedActive]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  const renderItem = (item: PaletteItem, index: number) => {
    const Icon = CircleDot;
    const isActive = index === boundedActive;
    return (
      <button
        key={item.id}
        type="button"
        role="option"
        aria-selected={isActive}
        className={styles.paletteResult}
        data-active={isActive ? "true" : undefined}
        onMouseEnter={() => setActive(index)}
        onClick={() => choose(item)}
      >
        <span className={styles.paletteResultIcon}>
          <Icon aria-hidden className="size-4" />
        </span>
        <span className={styles.paletteResultCopy}>
          <span className={styles.paletteResultLabel}>{item.label}</span>
          <span className={styles.paletteResultDetail}>{item.detail}</span>
        </span>
        <span className={styles.paletteResultKind}>
          {subjectKindLabel(item.selection.kind)}
        </span>
      </button>
    );
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={onKeyDown}
        data-testid="command-palette"
      >
        <div className={styles.paletteSearch}>
          <Search aria-hidden className="size-4" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder="Search subjects"
            aria-label="Search subjects"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Close command palette"
            title="Close command palette"
            onClick={onClose}
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </div>

        <div className={cx(styles.paletteResults, "thin-scrollbar")} role="listbox" aria-label="Results">
          {subjectItems.length > 0 ? (
            <div className={styles.paletteGroup}>
              <p className={styles.paletteGroupLabel}>Subjects</p>
              {subjectItems.map((item, index) => renderItem(item, index))}
            </div>
          ) : null}
          {items.length === 0 ? (
            <div className={styles.paletteEmpty}>
              <FileText aria-hidden className="size-5" />
              <p>
                {query.trim()
                  ? `No subject matches “${query.trim()}”.`
                  : "Type a subject to open its document."}
              </p>
            </div>
          ) : null}
        </div>

        <footer className={styles.paletteFooter}>
          <span>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> navigate
          </span>
          <span>
            <Kbd>Enter</Kbd> open
          </span>
          <span>
            <Kbd>Esc</Kbd> close
          </span>
          <span className={styles.paletteCount}>{items.length} results</span>
        </footer>
      </div>
    </div>
  );
}
