---
title: OpenCode plugin
summary: Install and configure the OpenCode plugin, start a graph in stages, or ask the agent to finish a task and leave the revision for you.
section: reference
perspective: reference
order: 182
status: normative
verified: 2026-11-29
sources:
  - plugin/src/index.ts
  - plugin/package.json
  - plugin/skills/ekatlas-design/SKILL.md
  - ekatlas/cli/service/_private/manifest_command.py
  - ekatlas/cli/service/_private/console.py
---

## Surface

`opencode-ekatlas` adds two commands to OpenCode. The commands send instructions to
the current session; the agent carries them out using the [ekatlas CLI](/appendix/reference/cli)
and the project's tools and permissions.

| Command | What it asks the agent to do |
| --- | --- |
| `/ekatlas_init` | Read the workspace and propose the graph's question, audience, scope and limitations. Work in stages and pause for correction. |
| `/ekatlas_init <purpose>` | Start from the purpose you supplied and begin the first layer in the same turn. Ask only if a missing fact blocks progress. |
| `/ekatlas_auto <task>` | Start or continue the named task without stopping for approval between layers. |
| `/ekatlas_auto on` or `/ekatlas_auto` | Continue the current task in autonomous mode. |
| `/ekatlas_auto off` | Remove the autonomous-mode instructions for the current session. |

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
      "package": "/path/to/ekatlas/plugin",
      "options": {
        "frameworkUrl": "/path/to/ekatlas"
      }
    }
  ]
}
```

| Option | Default | Effect |
| --- | --- | --- |
| `frameworkUrl` | `https://github.com/your-org/ekatlas` (placeholder) | Set this to an existing local checkout or a Git URL. The setup instructions tell the agent to copy a local directory or clone a Git repository. |
| `frameworkDirectory` | `ekatlas` | Where `/ekatlas_init` asks the agent to put the framework checkout inside the workspace. |
| `projectDirectory` | `graph` | Where `/ekatlas_init` scaffolds the project, including `project/`, `journal/` and `tests/`. |

Use the default `projectDirectory` if you want `/ekatlas_auto` and the project hooks
to discover the scaffold from the same workspace. They look first in `graph/`
and then in the OpenCode working directory, regardless of `projectDirectory`.
To use them with a custom project directory, open that directory as the OpenCode
workspace. Discovery requires `journal/events/` and an immediate child with
`manifest.py`; it prefers a child named `project`.

## Details

### Starting a project

- Run `/ekatlas_init` from the workspace root. Existing input files can stay in
  place. The command refuses to start if the configured project path already
  exists, if there is a workspace-root `.ekatlas`, or if the root `pyproject.toml`
  contains `ekatlas`. Setup requires `uv` on `PATH` and Git if cloning.
- The agent is instructed to inspect the workspace and named sources, state
  assumptions, and ask at most one question. If you give neither data nor a
  purpose, it asks what you want to find out and where the data is. If you give
  a purpose but there is no data in the workspace and you name no source, it
  proposes public sources with their coverage and licences and waits for your
  agreement before fetching.
- The setup prompt directs the agent to copy or clone the framework, run
  `uv run --project ekatlas ekatlas init graph` with the configured paths,
  add workspace edit-deny rules for the project's `build/*` and `exports/*`
  matching `graph/.opencode/opencode.json`, and run `uv sync` from the scaffold.
  Edit protection comes from the OpenCode permissions the agent configures.
- The agent is asked to run `uv run ekatlas check --project project`, compile
  the workflow to `build/workflow_plan.json` with
  `uv run ekatlas workflow --project project --output build/workflow_plan.json`,
  and run `uv run pytest -q`. The fresh scaffold's tests expect
  `START-HERE.md` and the graph declaration to be answered. Record the purpose
  and its limitations there and use the [iteration ledger](/appendix/reference/iteration)
  to record findings and proposals. A supplied purpose is treated as your
  decision; a purpose inferred from the data is a proposal for your review.
- Add a target only when the purpose names a consumer. When a target exists,
  `uv run ekatlas run --project project` executes the plan and produces the target
  artifact. Fix the declarations when checks fail; leave tests and generated
  artifacts intact.

### Reviewing during setup

After writing `build/workflow_plan.json`, the setup prompt asks the agent to
start one background host from the project directory (`ekatlas console --project . --host 127.0.0.1 --port 8787 --no-open`, logging to `.ekatlas/console.log`),
leave it running for the session, and share both URLs on that single origin:

| Surface | Command | Starting URL | Log |
| --- | --- | --- | --- |
| Iteration console | `ekatlas console --project .` | `http://127.0.0.1:8787/console/` | `.ekatlas/console.log` |
| Design viewer | `ekatlas console --project .` | `http://127.0.0.1:8787/` | `.ekatlas/console.log` |

Port `8787` is the setup prompt's choice. It requests `--no-open`, binds to
loopback by default, asks the agent to choose and report a free port on
conflict, and reserves `--host 0.0.0.0` for remote access. Use the
[iteration console](/appendix/reference/iteration-console) to review events and
the [design viewer](/appendix/reference/design-viewer) to inspect the graph and
workflow. See [Serving the viewers](/appendix/reference/serving-viewers) for
details on the shared host and routes.

The viewer reads `build/workflow_plan.json` through `/snapshot`, and
`ekatlas workflow` prints to stdout by default. From the scaffold directory,
`uv run ekatlas workflow --project project --output build/workflow_plan.json`
writes the snapshot file. After a design change, rerun that command (and
restart the console host if needed so `/snapshot` serves the updated file)
before refreshing `/`.

### Continuing in autonomous mode

`/ekatlas_auto` requires a discoverable project. It sets instructions for the
current session and prompts the agent to continue. The instructions ask the
agent to work through the declarations, run `ekatlas check`,
`ekatlas workflow --project project --output build/workflow_plan.json`,
`ekatlas run --project project` and `pytest`, and reconcile the outputs. The agent
may ask for a missing fact that blocks progress. It is instructed to record
findings and proposals and leave the revision for you to record. The mode
changes session instructions; OpenCode permissions still govern tool calls.

### Session checks and request queue

In a discovered project, the plugin injects six project invariants into the
session `context` hook (declaration-first edits, `Meaning` as one composed
global argument, decode-only adapters, splitting `DerivedRelation`s at epistemic
boundaries rather than operator mechanics, consumer-backed targets, and
workspace/gate checks) and attaches the bundled `ekatlas-design` skill
(`Knowledge Atlas design`) on the first prompt and on design-related prompts.
When a top-level session goes idle and the working tree has changes, the plugin
runs `uv run ekatlas check --project <package>` and, if that succeeds,
`uv run pytest -q`. If Git status cannot be read, it attempts the checks anyway.
Attempts are limited to once per session per 30 seconds. A failure adds a short
excerpt to the session instructions; a successful run clears it.

The plugin also polls `.ekatlas/requests/` every second for pending `.json`
request files (`text`, optional `sessionID`) and queues each prompt onto the
named or newest root session, renaming processed files to `.done.json` or
`.failed.json`.
