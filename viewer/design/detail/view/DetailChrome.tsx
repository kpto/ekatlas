"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import type { ConceptKind } from "@/lib/concepts";
import { concepts } from "@/shared/ui/concepts";
import {
  DetailMark,
  sectionForTitle,
  sectionRank,
  type DetailSectionKind,
} from "./detailMarks";
import { TabBanner } from "@/shared/ui/TabBanner";
import { useTextPreview } from "@/shared/ui/ConceptPreview";
import { Panel } from "@ekatlas/design";
import { cx } from "@ekatlas/design";
import { consumeDetailSection, deckBands, leadingBand } from "./detailSection";
import styles from "../detail.module.css";

/** The page header's concept, so every section mark takes its colour. */
const DetailPageConceptContext = createContext<ConceptKind>("graph");

/** One constant duration for every card-to-card scroll, near or far. */
const CARD_SCROLL_DURATION = 180;

function scrollCardTo(
  deck: HTMLElement,
  id: string,
  title: string,
  frame: RefObject<number | null>,
  restore: RefObject<(() => void) | null>,
): void {
  if (frame.current !== null) cancelAnimationFrame(frame.current);
  restore.current?.();
  const target =
    document.getElementById(id) ??
    Array.from(
      deck.querySelectorAll<HTMLElement>("[data-detail-band]"),
    ).find((band) => band.dataset.detailTitle === title);
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const previousSnap = deck.style.scrollSnapType;
  const previousBehavior = deck.style.scrollBehavior;
  const restoreStyles = () => {
    deck.style.scrollSnapType = previousSnap;
    deck.style.scrollBehavior = previousBehavior;
    restore.current = null;
  };
  restore.current = restoreStyles;
  // Disable snap while the card moves; snap is restored on the exact target.
  deck.style.scrollSnapType = "none";
  deck.style.scrollBehavior = "auto";
  const from = deck.scrollLeft;
  const deckRect = deck.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const max = Math.max(0, deck.scrollWidth - deck.clientWidth);
  const to = Math.max(
    0,
    Math.min(max, from + targetRect.left - deckRect.left),
  );
  if (reduce || Math.abs(to - from) < 1) {
    deck.scrollLeft = to;
    frame.current = null;
    restoreStyles();
    return;
  }
  const start = performance.now();
  const distance = to - from;
  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / CARD_SCROLL_DURATION);
    const eased = 1 - Math.pow(1 - progress, 3);
    deck.scrollLeft = from + distance * eased;
    if (progress < 1) {
      frame.current = requestAnimationFrame(step);
    } else {
      deck.scrollLeft = to;
      frame.current = null;
      restoreStyles();
    }
  };
  frame.current = requestAnimationFrame(step);
}

interface DetailIndexSection {
  id: string;
  title: string;
  section: DetailSectionKind;
}

/**
 * The index reads the rendered cards, not a second section list. A band is a
 * card, so the index cannot drift from the document: nested bands are skipped
 * and a card added by any kind appears without touching the index.
 */
function useDetailSections(bodyRef: RefObject<HTMLDivElement | null>) {
  const [sections, setSections] = useState<DetailIndexSection[]>([]);

  // Read the rendered cards before paint: a passive effect would let the first
  // paint show the document without its index rail, then insert the rail and
  // shift the layout.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const collect = () => {
      const bands = Array.from(
        body.querySelectorAll<HTMLElement>("[data-detail-band]"),
      ).filter((band) => !band.parentElement?.closest("[data-detail-band]"));
      const next = bands
        .map((band) => ({
          id: band.id,
          title: band.dataset.detailTitle ?? "",
          section:
            (band.dataset.detailSection as DetailSectionKind | undefined) ??
            "items",
        }))
        // The rail lists the cards in the canonical order, matching the deck.
        .sort((a, b) => sectionRank(a.section) - sectionRank(b.section));
      setSections((current) =>
        current.length === next.length &&
        current.every(
          (section, index) =>
            section.id === next[index].id &&
            section.title === next[index].title &&
            section.section === next[index].section,
        )
          ? current
          : next,
      );
    };
    collect();
    const observer = new MutationObserver(collect);
    observer.observe(body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["id", "data-detail-title", "data-detail-section"],
    });
    return () => observer.disconnect();
  }, [bodyRef]);

  return sections;
}

function DetailIndex({
  sections,
  deckRef,
}: {
  sections: DetailIndexSection[];
  deckRef: RefObject<HTMLDivElement | null>;
}) {
  const scrollFrame = useRef<number | null>(null);
  const scrollRestore = useRef<(() => void) | null>(null);

  useEffect(() => {
    const deck = deckRef.current;
    if (!deck) return;
    const cancel = () => {
      if (scrollFrame.current !== null) {
        cancelAnimationFrame(scrollFrame.current);
        scrollFrame.current = null;
      }
      scrollRestore.current?.();
    };
    deck.addEventListener("wheel", cancel, { passive: true });
    deck.addEventListener("pointerdown", cancel);
    return () => {
      cancel();
      deck.removeEventListener("wheel", cancel);
      deck.removeEventListener("pointerdown", cancel);
    };
  }, [deckRef]);

  // The reader's place in the rail: the card at the deck's leading edge is the
  // current section, so its item keeps a highlight, like a hovered tab.
  const [currentId, setCurrentId] = useState<string | null>(null);
  useEffect(() => {
    const deck = deckRef.current;
    if (!deck) return;
    let frame: number | null = null;
    const update = () => {
      frame = null;
      const next = leadingBand(deck)?.id ?? null;
      setCurrentId((previous) => (previous === next ? previous : next));
    };
    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };
    update();
    deck.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      deck.removeEventListener("scroll", onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [deckRef, sections]);

  if (sections.length < 2) return null;
  return (
    <nav
      className={cx(styles.index, styles.indexTop)}
      aria-label="Sections in this document"
      data-testid="detail-index"
    >
      <ol className={cx(styles.indexList, styles.indexListTop)}>
        {sections.map((section) => (
          <li key={section.id}>
            <a
              className={cx(styles.indexLink, styles.indexLinkTop)}
              href={`#${section.id}`}
              aria-current={currentId === section.id ? "true" : undefined}
              onClick={(event) => {
                event.preventDefault();
                const deck = deckRef.current;
                if (deck) {
                  scrollCardTo(
                    deck,
                    section.id,
                    section.title,
                    scrollFrame,
                    scrollRestore,
                  );
                }
              }}
            >
              <DetailMark
                kind={section.section}
                color="currentColor"
                className={styles.indexMark}
              />
              <span className={styles.indexTitle}>{section.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export interface DetailDocumentProps {
  concept: ConceptKind;
  kicker: string;
  title: string;
  subtitle?: ReactNode;
  testId?: string;
  children: ReactNode;
}

/**
 * The shared chrome of a detail document: one tab banner and one body of
 * static cards with an index rail. Every kind uses this surface; a kind adds
 * cards, not chrome.
 */
export function DetailDocument({
  concept,
  kicker,
  title,
  subtitle,
  testId,
  children,
}: DetailDocumentProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const sections = useDetailSections(bodyRef);

  // Land on the section carried from the previous document, once this pane is
  // the active one, positioned before the first paint so the document never
  // shows its first card and then scrolls. Watching the pane's active flag also
  // covers returning to an already-open document, which does not remount. This
  // runs once: a cleanup between renders would otherwise undo the jump after it
  // had already taken the pending section.
  useLayoutEffect(() => {
    const pane = rootRef.current?.closest<HTMLElement>(
      '[data-testid="editor-pane"]',
    );
    const deck = bodyRef.current;
    if (!pane || !deck) return;
    const apply = () => {
      if (pane.getAttribute("data-active") !== "true") return;
      const bands = deckBands(deck);
      if (!bands.length) return;
      const requested = consumeDetailSection();
      if (requested === null) return;
      // The equivalent card when the target has one; otherwise the document's
      // first card in the canonical order.
      const rank = (band: HTMLElement) =>
        sectionRank(
          (band.dataset.detailSection as DetailSectionKind | undefined) ??
            "items",
        );
      const match =
        bands.find((band) => band.dataset.detailSection === requested) ??
        bands.reduce((best, band) => (rank(band) < rank(best) ? band : best));
      if (!match) return;
      // Jump, do not animate: the index rail still eases through scrollCardTo.
      const deckRect = deck.getBoundingClientRect();
      const targetRect = match.getBoundingClientRect();
      const max = Math.max(0, deck.scrollWidth - deck.clientWidth);
      deck.scrollLeft = Math.max(
        0,
        Math.min(max, deck.scrollLeft + targetRect.left - deckRect.left),
      );
    };
    apply();
    const onActive = new MutationObserver(apply);
    onActive.observe(pane, {
      attributes: true,
      attributeFilter: ["data-active"],
    });
    const onBands = new MutationObserver(apply);
    onBands.observe(deck, { childList: true, subtree: true });
    return () => {
      onActive.disconnect();
      onBands.disconnect();
    };
  }, []);

  return (
    <DetailPageConceptContext.Provider value={concept}>
      <div
        ref={rootRef}
        className={styles.root}
        data-testid={testId}
        data-concept={concept}
        data-detail-document
      >
        <TabBanner
          concept={concept}
          kicker={kicker}
          title={title}
          subtitle={subtitle}
        />
        <div className={styles.body}>
          <DetailIndex sections={sections} deckRef={bodyRef} />
          <div className={styles.deck} ref={bodyRef} data-detail-deck>
            {children}
          </div>
        </div>
      </div>
    </DetailPageConceptContext.Provider>
  );
}

export interface DetailBandProps {
  /** Short structural title, for example `Meaning`. */
  title: string;
  /** The question the card answers, in the reader's language. */
  question?: string;
  /** Set only when the title is not one of the structural section titles. */
  section?: DetailSectionKind;
  className?: string;
  flush?: boolean;
  /** A body that owns its height, such as a fitted graph viewport. */
  fill?: boolean;
  /** Omit the card header; the page index names the card. */
  header?: boolean;
  /** Fill the tab body without the card's page margin. */
  fullBleed?: boolean;
  testId?: string;
  children: ReactNode;
}

/**
 * One card of a detail document.
 *
 * The cards are static: the body is always visible, and the index rail is the
 * only navigation. The header is structural and shared by every kind, so the
 * card outline, surface and header cannot drift between node, edge, source
 * relation, derived relation or step documents. The body holds content only.
 */
export function DetailBand({
  title,
  question,
  section,
  className,
  flush = false,
  fill = false,
  header = true,
  fullBleed = false,
  testId,
  children,
}: DetailBandProps) {
  const uid = useId().replace(/:/g, "");
  const id = `detail-section-${uid}`;
  const pageConcept = useContext(DetailPageConceptContext);
  const mark = section ?? sectionForTitle(title);
  return (
    <Panel
      as="section"
      id={id}
      className={cx(styles.band, fullBleed && styles.bandFullBleed, className)}
      aria-label={question ? `${title}: ${question}` : title}
      style={{ order: sectionRank(mark) }}
      data-flat
      data-detail-band
      data-detail-title={title}
      data-detail-section={mark}
      data-testid={testId}
    >
      {header ? (
        <header className={styles.bandHead}>
          <DetailMark
            kind={mark}
            color={concepts[pageConcept].color}
            className={styles.bandGlyph}
          />
          <h2 className={styles.bandTitle}>{title}</h2>
        </header>
      ) : null}
      <div
        className={cx(
          flush ? styles.bandBodyFlush : styles.bandBody,
          fill && styles.bandBodyFill,
          fullBleed && styles.bandBodyFull,
        )}
      >
        {children}
      </div>
    </Panel>
  );
}

export function DetailEmptyState({ children }: { children: ReactNode }) {
  return <p className={styles.inlineEmpty}>{children}</p>;
}

export interface DetailFact {
  label: string;
  value: ReactNode;
  title?: string;
  mono?: boolean;
  /** State that a value is absent instead of dressing it as a value. */
  absent?: boolean;
  /** Allow a long definition or identity to wrap instead of truncating. */
  wrap?: boolean;
  onOpen?(): void;
}

/** One fact grid for every identity strip. */
export function DetailFacts({ facts }: { facts: DetailFact[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map((fact) => (
        <div className={styles.fact} key={fact.label}>
          <dt className={styles.factLabel}>{fact.label}</dt>
          <FactValue fact={fact} />
        </div>
      ))}
    </dl>
  );
}

/**
 * One property value. A string that truncates with an ellipsis previews its
 * full text on hover, the same card a pill uses; a value the source states as
 * an element, such as a pill, previews itself.
 */
function FactValue({ fact }: { fact: DetailFact }) {
  const text = typeof fact.value === "string" ? fact.value : undefined;
  const preview = useTextPreview(text);
  return (
    <dd
      className={styles.factValue}
      title={fact.title}
      data-honest={fact.absent ? "absent" : undefined}
      data-wrap={fact.wrap ? "true" : undefined}
      tabIndex={text ? 0 : undefined}
      aria-describedby={preview.describedBy}
      onMouseEnter={
        text ? (event) => preview.scheduleOpen(event.currentTarget) : undefined
      }
      onMouseLeave={text ? preview.scheduleClose : undefined}
      onFocus={text ? (event) => preview.open(event.currentTarget) : undefined}
      onBlur={text ? preview.scheduleClose : undefined}
    >
      {fact.value}
      {preview.popup}
    </dd>
  );
}

/**
 * The Overview card: what a subject is and what it argues. It carries the
 * identity properties the header once held, then the meaning.
 */
export function OverviewBand({
  facts,
  children,
}: {
  facts: DetailFact[];
  children?: ReactNode;
}) {
  return (
    <DetailBand
      title="Overview"
      question="What is this, what is it for, and what does it exclude?"
    >
      {facts.length ? <DetailFacts facts={facts} /> : null}
      {children}
    </DetailBand>
  );
}

export interface MemberRow {
  key: string;
  cells: ReactNode[];
  title?: string;
  /** Preserve the stable test id a row had before the unified table. */
  testId?: string;
}

/** One table grammar for properties, columns, fields and openings. */
export function MemberTable({
  columns,
  rows,
  empty,
  template,
  testId,
}: {
  columns: string[];
  rows: MemberRow[];
  empty: string;
  /** CSS grid-template-columns shared by the head and every row. */
  template: string;
  testId?: string;
}) {
  if (!rows.length) {
    return <p className={styles.inlineEmpty}>{empty}</p>;
  }
  return (
    <div className={styles.memberTable} data-testid={testId}>
      <div
        className={styles.memberHead}
        style={{ gridTemplateColumns: template }}
        aria-hidden
      >
        {columns.map((column) => (
          <span key={column}>{column}</span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.key}
          className={styles.memberRow}
          style={{ gridTemplateColumns: template }}
          title={row.title}
          data-testid={row.testId}
        >
          {row.cells.map((cell, index) => (
            <span
              key={index}
              className={styles.memberCell}
              data-mono={index === 0 || undefined}
              data-muted={index > 0 || undefined}
            >
              {cell}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
