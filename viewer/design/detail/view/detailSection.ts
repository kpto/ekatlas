/**
 * The section a reader is looking at when they navigate away.
 *
 * Opening a detail document from another detail document carries the section
 * the reader is on — their place in the argument — so the target opens on its
 * equivalent card when it has one, and on its first card otherwise. The section
 * is a plain string (a section kind such as `constitution` or `meaning`) so the
 * shared navigation contract needs no dependency on the detail package.
 */

let pending: string | null = null;

/** The cards of a deck, outermost first, in the order the DOM holds them. */
export function deckBands(deck: HTMLElement): HTMLElement[] {
  return Array.from(
    deck.querySelectorAll<HTMLElement>("[data-detail-band]"),
  ).filter((band) => !band.parentElement?.closest("[data-detail-band]"));
}

/**
 * The card at the deck's leading edge. The deck lays its cards out in the
 * canonical section order, so the leading card is the one whose left edge is
 * nearest the deck's left, not the first one in the DOM.
 */
export function leadingBand(deck: HTMLElement): HTMLElement | undefined {
  const deckLeft = deck.getBoundingClientRect().left;
  const bands = deckBands(deck);
  let current: HTMLElement | undefined;
  let bestLeft = -Infinity;
  for (const band of bands) {
    const left = band.getBoundingClientRect().left;
    if (left <= deckLeft + 1 && left > bestLeft) {
      bestLeft = left;
      current = band;
    }
  }
  if (current) return current;
  // Scrolled before the first card: the leftmost one.
  return bands.reduce<HTMLElement | undefined>(
    (best, band) =>
      !best ||
      band.getBoundingClientRect().left < best.getBoundingClientRect().left
        ? band
        : best,
    undefined,
  );
}

/**
 * The section nearest the deck's leading edge in a detail document. `from` is
 * any element inside the document (the clicked pill); the active pane is found
 * when there is none.
 */
export function currentDetailSection(from: Element | null): string | null {
  const pane =
    from?.closest('[data-testid="editor-pane"]') ??
    (typeof document === "undefined"
      ? null
      : document.querySelector('[data-testid="editor-pane"][data-active="true"]'));
  const deck = pane?.querySelector<HTMLElement>("[data-detail-deck]");
  if (!deck) return null;
  return leadingBand(deck)?.dataset.detailSection ?? null;
}

/** Carry one section to the next detail document the workbench opens. */
export function requestDetailSection(section: string | null | undefined): void {
  pending = section ?? null;
}

/** Take the pending section once, for the document that opens with it. */
export function consumeDetailSection(): string | null {
  const value = pending;
  pending = null;
  return value;
}
