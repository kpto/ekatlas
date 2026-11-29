"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, PanelLeftClose, Search } from "lucide-react";

import { ExplorerView } from "./ExplorerView";
import { SearchResults } from "./SearchResults";
import { useWorkbench } from "./store";
import styles from "./sideBar.module.css";

/**
 * The side bar is navigation only. A search row sits above a view: the explorer
 * view (Argument and Evidence) normally, and the search result view while the
 * search bar is focused. A visualisation's controls live on the visualisation.
 */
export function SideBar({ onHideSidebar }: { onHideSidebar(): void }) {
  const { state } = useWorkbench();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const leaveSearch = () => {
    setSearching(false);
    setQuery("");
    input.current?.blur();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    leaveSearch();
  };

  return (
    <aside
      className={styles.sidebar}
      style={{ width: state.layout.sidebarWidth }}
      aria-label="Workbench side bar"
      data-testid="sidebar"
    >
      <div className={styles.searchRow} data-testid="explorer-search">
        <button
          type="button"
          className={styles.searchToggle}
          aria-label={searching ? "Back to explorer" : "Search the design"}
          title={searching ? "Back to explorer" : "Search the design"}
          data-testid="explorer-search-toggle"
          onClick={() => (searching ? leaveSearch() : input.current?.focus())}
        >
          {searching ? (
            <ArrowLeft aria-hidden className="size-3.5" />
          ) : (
            <Search aria-hidden className="size-3.5" />
          )}
        </button>
        <div className={styles.searchBox}>
          <input
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setSearching(true)}
            onKeyDown={onKeyDown}
            placeholder="Search the design"
            aria-label="Search the design"
            spellCheck={false}
            data-testid="explorer-search-input"
          />
        </div>
        <button
          type="button"
          className={styles.searchToggle}
          onClick={onHideSidebar}
          aria-label="Hide side bar"
          aria-pressed={true}
          title="Hide side bar (Ctrl/Cmd+B)"
          data-testid="toggle-sidebar"
        >
          <PanelLeftClose aria-hidden className="size-3.5" />
        </button>
      </div>

      {searching ? <SearchResults query={query} /> : <ExplorerView />}
    </aside>
  );
}
