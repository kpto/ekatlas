# opencode-ekatlas

The OpenCode plugin for Easpel Knowledge Atlas (`https://github.com/kpto/ekatlas`) turns a general AI coding agent into an argument-structured knowledge graph author. It guides the session starting from `Purpose` and `Limitations`, authoring typed declarations layer-by-layer (or autonomously via `/ekatlas_auto`), keeping the Design Viewer and Iteration Console running, and recording every finding, proposal, and revision in `journal/events/` so humans steer by reviewable revisions rather than reading ETL code.

## Slash Commands
- `/ekatlas_init` — inspect the workspace, obtain approval before scaffolding (or continue directly from an `ekatlas onboard --apply` scaffold), and start authoring from `Purpose` and `Limitations`
- `/ekatlas_auto` — finish layers autonomously without stopping between layers, leaving revisions for human approval

## Local-Only Registration (Recommended, Zero Global Config)

`opencode-ekatlas` is designed to be activated per workspace without modifying your global OpenCode configuration.

### 1. In any data folder via `uvx`

Run the approval-gated onboarding command in any folder of raw files (or ask OpenCode to run it for you):

```console
uvx --from git+https://github.com/kpto/ekatlas.git ekatlas onboard
```

Without `--apply`, `ekatlas onboard` only inspects the workspace and prints the approval plan (nothing is modified). Once approved, `ekatlas onboard --apply` scaffolds `./graph/`, creates `./graph/.venv` with the bundled plugin, and writes a local `./opencode.json` so OpenCode reactively loads `opencode-ekatlas` for that workspace alone. Running `/ekatlas_init` immediately after detects the fresh unanswered scaffold and skips redundant installation steps to go straight into authoring.

If `/ekatlas_init` is invoked in an un-onboarded workspace (such as `demo/`), it also pauses for one approval before creating directories, running `uv sync`, writing local permissions, or starting the loopback console/viewer.

### 2. In the bundled `demo/` folder

Clone the repository and open `demo/` as your OpenCode 2 workspace:

```console
git clone https://github.com/kpto/ekatlas.git
cd ekatlas/demo
```

`demo/opencode.json` pre-registers `../plugin`. When loaded from a local checkout, the plugin automatically detects the enclosing repository as `frameworkUrl` with no manual configuration needed—run `/ekatlas_init read PURPOSE.md for what I want` right away.

### Reference: Manual Local `./opencode.json`

If you wire a workspace manually instead of using `ekatlas onboard --apply`, add a local `opencode.json` in that workspace root:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "/path/to/ekatlas/plugin"
    }
  ]
}
```

When omitted, `frameworkUrl` defaults to the enclosing checkout (or `https://github.com/kpto/ekatlas.git` if installed outside a checkout). See the [OpenCode plugin reference](../docs/content/appendix/reference/opencode-plugin.md) for configuration options and command details.
