"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import type { ConceptKind, ConceptTarget } from "@/lib/concepts";
import { meaningCount, type DesignMeaningValue } from "@/shared/design/meaning";
import { DesignMeaning } from "@/shared/design/DesignMeaning";
import { ConceptGlyph } from "./ConceptMark";

import styles from "./conceptPreview.module.css";

export interface ConceptPreviewFact {
  label: string;
  value: string;
}

/**
 * One concept instance as a preview. The model is resolved from the design,
 * not from the document: a pill can preview an instance before opening it, and
 * the same card serves every concept.
 */
export interface ConceptPreviewModel {
  concept: ConceptKind;
  name: string;
  /** The concept name, for example `Abstract node` or `Source relation`. */
  kind: string;
  facts: ConceptPreviewFact[];
  meaning?: DesignMeaningValue;
  /**
   * A plain-text preview: the card shows only this text and no identity. Used
   * for a truncated line, such as the detail banner's subtitle.
   */
  text?: string;
}

export interface ConceptPreviewProviderValue {
  preview(target: ConceptTarget): ConceptPreviewModel | undefined;
}

const ConceptPreviewContext =
  createContext<ConceptPreviewProviderValue | null>(null);

export function ConceptPreviewProvider({
  value,
  children,
}: {
  value: ConceptPreviewProviderValue;
  children: ReactNode;
}) {
  return (
    <ConceptPreviewContext.Provider value={value}>
      {children}
    </ConceptPreviewContext.Provider>
  );
}

/** One preview at a time: opening a pill's preview dismisses the previous one. */
let activePreviewDismiss: (() => void) | null = null;

const CARD_WIDTH = 320;
const CARD_MAX_HEIGHT = 320;
const CARD_MARGIN = 12;
/** The gap between the pill and a card placed beside it. */
const CARD_OFFSET = 12;
/**
 * The pointer must rest on a pill this long before its card opens, so a sweep
 * across the many pills on a page does not throw up previews. Keyboard focus
 * opens at once, because the reader asked for it.
 */
const OPEN_DELAY = 350;
const CLOSE_DELAY = 140;

/**
 * The one hover/focus preview controller, behind pills and plain text alike.
 * The caller resolves the card's model from the trigger element, so the timing,
 * placement and dismissal are identical for every preview.
 */
function usePreviewCard(
  resolve: (element: HTMLElement) => ConceptPreviewModel | undefined,
) {
  const [state, setState] = useState<{
    model: ConceptPreviewModel;
    rect: DOMRect;
  } | null>(null);
  const closeTimer = useRef<number | null>(null);
  const openTimer = useRef<number | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const id = `concept-preview-${useId().replace(/:/g, "")}`;

  const cancelOpen = useCallback(() => {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    cancelOpen();
    cancelClose();
    setState(null);
  }, [cancelOpen, cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelOpen();
    cancelClose();
    closeTimer.current = window.setTimeout(() => setState(null), CLOSE_DELAY);
  }, [cancelOpen, cancelClose]);

  useEffect(() => {
    return () => {
      cancelOpen();
      cancelClose();
    };
  }, [cancelOpen, cancelClose]);

  useEffect(() => {
    if (!state) return;
    activePreviewDismiss = dismiss;
    return () => {
      if (activePreviewDismiss === dismiss) activePreviewDismiss = null;
    };
  }, [dismiss, state]);

  useEffect(() => {
    if (!state) return;
    // A scroll inside the card is the reader reading the preview. Only a
    // scroll outside it dismisses the card.
    const outside = (event: Event) => {
      if (cardRef.current?.contains(event.target as Node)) return;
      dismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("scroll", outside, true);
    window.addEventListener("resize", dismiss);
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
    };
  }, [dismiss, state]);

  const open = (element: HTMLElement) => {
    const model = resolve(element);
    if (!model) return;
    cancelOpen();
    cancelClose();
    activePreviewDismiss?.();
    setState({ model, rect: element.getBoundingClientRect() });
  };

  /** Open once the pointer has rested on the trigger; a leave before then cancels. */
  const scheduleOpen = (element: HTMLElement) => {
    cancelOpen();
    cancelClose();
    openTimer.current = window.setTimeout(() => open(element), OPEN_DELAY);
  };

  const popup =
    state && typeof window !== "undefined" ? (
      <ConceptPreviewCard
        id={id}
        model={state.model}
        rect={state.rect}
        cardRef={cardRef}
        onEnter={cancelClose}
        onLeave={scheduleClose}
      />
    ) : null;

  return {
    open,
    scheduleOpen,
    cancelClose,
    scheduleClose,
    dismiss,
    describedBy: state ? id : undefined,
    popup,
  };
}

/**
 * The one hover/focus preview used by pills.
 *
 * The card answers one question — what is this instance? — before the reader
 * commits to opening it. It is grouped into identity, facts and meaning so the
 * preview can be scanned rather than read as a wall of text.
 */
export function useConceptPreview(target: ConceptTarget) {
  const provider = useContext(ConceptPreviewContext);
  return usePreviewCard(() => provider?.preview(target));
}

/**
 * The full text of a line that truncates with an ellipsis, shown on hover the
 * same way a pill previews its concept. The card opens only when the line
 * actually overflows, so a value that already fits shows no popup.
 */
export function useTextPreview(text: string | undefined) {
  return usePreviewCard((element) =>
    text && element.scrollWidth > element.clientWidth
      ? { concept: "semantics", name: text, kind: "", facts: [], text }
      : undefined,
  );
}

function ConceptPreviewCard({
  id,
  model,
  rect,
  cardRef,
  onEnter,
  onLeave,
}: {
  id: string;
  model: ConceptPreviewModel;
  rect: DOMRect;
  cardRef: RefObject<HTMLElement | null>;
  onEnter(): void;
  onLeave(): void;
}) {
  const width = Math.min(CARD_WIDTH, window.innerWidth - CARD_MARGIN * 2);
  // Place the card from its measured height, not its maximum height, so a
  // short preview sits beside its pill instead of jumping to the viewport edge.
  const [position, setPosition] = useState<{ left: number; top: number } | null>(
    null,
  );

  useLayoutEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    const height = element.offsetHeight;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const clampTop = (value: number) =>
      Math.min(
        Math.max(CARD_MARGIN, value),
        Math.max(CARD_MARGIN, viewportHeight - height - CARD_MARGIN),
      );
    // A card beside its pill never covers the pill, its row or its neighbours.
    // Prefer the right, then the left, and fall back to below or above only
    // when neither side has room.
    if (rect.right + CARD_OFFSET + width + CARD_MARGIN <= viewportWidth) {
      setPosition({
        left: rect.right + CARD_OFFSET,
        top: clampTop(rect.top + rect.height / 2 - height / 2),
      });
      return;
    }
    if (rect.left - CARD_OFFSET - width - CARD_MARGIN >= 0) {
      setPosition({
        left: rect.left - width - CARD_OFFSET,
        top: clampTop(rect.top + rect.height / 2 - height / 2),
      });
      return;
    }
    const left = Math.min(
      Math.max(CARD_MARGIN, rect.left),
      Math.max(CARD_MARGIN, viewportWidth - width - CARD_MARGIN),
    );
    const fitsBelow =
      rect.bottom + 8 + height <= viewportHeight - CARD_MARGIN;
    setPosition({
      left,
      top: fitsBelow
        ? rect.bottom + 8
        : Math.max(CARD_MARGIN, rect.top - height - 8),
    });
  }, [cardRef, model, rect, width]);

  return createPortal(
    <aside
      ref={cardRef}
      id={id}
      role="tooltip"
      aria-label={model.text ? "Full text" : `${model.kind} ${model.name} preview`}
      className={styles.card}
      style={{
        left: position?.left ?? CARD_MARGIN,
        top: position?.top ?? CARD_MARGIN,
        width,
        visibility: position === null ? "hidden" : undefined,
      }}
      data-testid="concept-preview"
      data-concept={model.concept}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      {model.text ? (
        <p className={styles.text}>{model.text}</p>
      ) : (
        <>
          <header className={styles.identity}>
            <ConceptGlyph concept={model.concept} className={styles.mark} />
            <p className={styles.name}>{model.name}</p>
          </header>
          <p className={styles.subtitle}>{model.kind}</p>

          {model.facts.length ? (
            <dl className={styles.facts}>
              {model.facts.map((fact) => (
                <div className={styles.fact} key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd title={fact.value}>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {model.meaning && meaningCount(model.meaning) > 0 ? (
            <div className={styles.meaning}>
              <DesignMeaning
                compact
                claims={model.meaning.claims}
                limitations={model.meaning.limitations}
                purpose={model.meaning.purpose}
                frames={model.meaning.frames}
              />
            </div>
          ) : null}
        </>
      )}
    </aside>,
    document.body,
  );
}
