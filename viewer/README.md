# Viewer Workspace

This workspace hosts the visual co-review surfaces for Easpel Knowledge Atlas projects:

- **`design/` (Design Viewer):** Renders the compiled argument—Graph topology, Constitution & Contribution lineage, `Purpose`/`Claim`/`Limitation` cards, and the Fulfilment seam between `graph/` and `relation/`—so reviewers inspect the argument without reading Python or SQL.
- **`console/` (Iteration Console):** Reads the append-only scientific ledger (`journal/events/`) to render revision lineage, proposals, findings, withdrawals, and evaluation runs.
- **`shared/`:** Shared UI tokens and primitives.

See [Serving and developing the viewers](../docs/content/appendix/reference/serving-viewers.md) and [Design Language](design/DESIGN_LANGUAGE.md) for complete details.
