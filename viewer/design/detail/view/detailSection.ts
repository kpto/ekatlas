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
  const deckLeft = deck.getBoundingClientRect().left;
  const bands = Array.from(
    deck.querySelectorAll<HTMLElement>("[data-detail-band]"),
  ).filter((band) => !band.parentElement?.closest("[data-detail-band]"));
  // Bands run left to right; the current one is the last whose left edge has
  // reached the deck's left edge.
  let current: HTMLElement | undefined;
  for (const band of bands) {
    if (band.getBoundingClientRect().left <= deckLeft + 1) current = band;
    else break;
  }
  return (current ?? bands[0])?.dataset.detailSection ?? null;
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
