---
title: OpenCode plugin
summary: Install and configure the OpenCode plugin, start a graph in stages, or ask the agent to finish a task and leave the revision for you.
section: reference
perspective: reference
order: 182
status: normative
verified: 2026-11-26
sources:
  - plugin/src/index.ts
  - plugin/package.json
  - plugin/skills/kg-design/SKILL.md
  - kg_build_system/cli/service/_private/manifest_command.py
  - kg_build_system/cli/service/_private/view.py
---

## Surface

`opencode-kbs` adds two commands to OpenCode. The commands send instructions to
the current session; the agent carries them out using the [kbs CLI](/appendix/reference/cli)
and the project's tools and permissions.

| Command | What it asks the agent to do |
| --- | --- |
| `/kbs_init` | Read the workspace and propose the graph's question, audience, scope and limitations. Work in stages and pause for correction. |
| `/kbs_init <purpose>` | Start from the purpose you supplied and begin the first layer in the same turn. Ask only if a missing fact blocks progress. |
| `/kbs_auto <task>` | Start or continue the named task without stopping for approval between layers. |
| `/kbs_auto on` or `/kbs_auto` | Continue the current task in autonomous mode. |
| `/kbs_auto off` | Remove the autonomous-mode instructions for the current session. |

### Installation

Add the checkout's `plugin/` directory to `plugins` in your
[OpenCode 2 configuration](https://opencode.ai/docs/plugins), for example
`~/.config/opencode/opencode.jsonc`. Keep your existing settings and replace the
example paths with your own:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "/path/to/kg-build-system/plugin",
      "options": {
        "frameworkUrl": "/path/to/kg-build-system"
      }
    }
  ]
}
```

| Option | Default | Effect |
| --- | --- | --- |
| `frameworkUrl` | `https://github.com/your-org/kg-build-system` (placeholder) | Set this to an existing local checkout or a Git URL. The setup instructions tell the agent to copy a local directory or clone a Git repository. |
| `frameworkDirectory` | `kg-build-system` | Where `/kbs_init` asks the agent to put the framework checkout inside the workspace. |
| `projectDirectory` | `graph` | Where `/kbs_init` scaffolds the project, including `project/`, `journal/` and `tests/`. |

Use the default `projectDirectory` if you want `/kbs_auto` and the project hooks
to discover the scaffold from the same workspace. They look first in `graph/`
and then in the OpenCode working directory, regardless of `projectDirectory`.
To use them with a custom project directory, open that directory as the OpenCode
workspace. Discovery requires `journal/events/` and an immediate child with
`manifest.py`; it prefers a child named `project`.

## Details

### Starting a project

- Run `/kbs_init` from the workspace root. Existing input files can stay in
  place. The command refuses to start if the configured project path already
  exists, if there is a workspace-root `.kbs`, or if the root `pyproject.toml`
  contains `kg-build-system`. Setup requires `uv` on `PATH` and Git if cloning.
- The agent is instructed to inspect the workspace and named sources, state
  assumptions, and ask at most one question. If you give neither data nor a
  purpose, it asks what you want to find out and where the data is. If you give
  a purpose but there is no data in the workspace and you name no source, it
  proposes public sources with their coverage and licences and waits for your
  agreement before fetching.
- The setup prompt directs the agent to copy or clone the framework, run
  `uv run --project kg-build-system kbs init graph` with the configured paths,
  add workspace edit-deny rules for the project's `build/*` and `exports/*`,
  and run `uv sync` from the scaffold. Edit protection comes from the OpenCode
  permissions the agent configures.
- The agent is asked to run `uv run kbs check --project project`, compile the
  workflow and run `uv run pytest -q`. The fresh scaffold's tests expect
  `START-HERE.md` and the graph declaration to be answered. Record the purpose
  and its limitations there and use the [iteration ledger](/appendix/reference/iteration)
  to record findings and proposals. A supplied purpose is treated as your
  decision; a purpose inferred from the data is a proposal for your review.
- Add a target only when the purpose names a consumer. When a target exists,
  `uv run kbs run --project project` executes the plan and produces the target
  artifact. Fix the declarations when checks fail; leave tests and generated
  artifacts intact.

### Reviewing during setup

The setup prompt asks the agent to start two background processes from the
project directory, leave them running for the session, and share the URLs:

| Surface | Command | Starting URL | Log |
| --- | --- | --- | --- |
| Decision console | `kbs console --project .` | `http://127.0.0.1:8787/console/` | `.kbs/console.log` |
| Design viewer | `kbs view --snapshot build/workflow_plan.json` | `http://127.0.0.1:8786/` | `.kbs/view.log` |

These ports are the setup prompt's choices. It requests `--no-open`, binds to
loopback by default, and asks the agent to choose and report a free port on
conflict. Use the [iteration console](/appendix/reference/iteration-console) to
review events and the [design viewer](/appendix/reference/design-viewer) to
inspect the graph and workflow. See [Serving the viewers](/appendix/reference/serving-viewers)
for running both on one host yourself.

The viewer needs an actual plan file: `kbs workflow` prints to stdout by
default. From the scaffold directory, use
`uv run kbs workflow --project project --output build/workflow_plan.json` to
write the snapshot. After a design change, regenerate the file and restart the
standalone viewer, which reads its snapshot at startup.

### Continuing in autonomous mode

`/kbs_auto` requires a discoverable project. It sets instructions for the
current session and prompts the agent to continue. The instructions ask the
agent to work through the declarations, run `kbs check`, compile and execute
the workflow, and run the project tests. The agent may ask for a missing fact
that blocks progress. It is instructed to record findings and proposals and
leave the revision for you to record. The mode changes session instructions;
OpenCode permissions still govern tool calls.

### Session checks

In a discovered project, the plugin adds project instructions to the session
context and requests the bundled `kg-design` skill on the first prompt and on
design-related prompts. When a top-level session goes idle and the working tree
has changes, the plugin runs `uv run kbs check --project <package>` and, if that
succeeds, `uv run pytest -q`. If Git status cannot be read, it attempts the checks
anyway. Attempts are limited to once per session per 30 seconds. A failure
adds a short excerpt to the session instructions; a successful run clears it.
