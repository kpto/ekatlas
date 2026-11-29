# opencode-ekatlas

The OpenCode plugin for Easpel Knowledge Atlas turns a general AI coding agent into an argument-structured knowledge graph author. It guides the session starting from `Purpose` and `Limitations`, authoring typed declarations layer-by-layer (or autonomously via `/ekatlas_auto`), keeping the Design Viewer and Iteration Console running, and recording every finding, proposal, and revision in `journal/events/` so humans steer by reviewable revisions rather than reading ETL code.

## Slash Commands
- `/ekatlas_init` — initialize a project or fixture
- `/ekatlas_auto` — run tasks autonomously

See the [OpenCode plugin reference](../docs/content/appendix/reference/opencode-plugin.md) for local installation, configuration, and command usage.
