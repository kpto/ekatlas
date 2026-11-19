# opencode-kbs

The OpenCode entry point for a `kg-build-system` project.

It adds one command:

```
/kbs_init
```

Run it in an **empty directory**. The command refuses to run when the directory
has any entry. It first asks the agent to find out what the graph is *for* — the
question it answers, who uses it, and what it must not claim — and waits for the
answer before running anything. Then it hands over a fixed sequence:

1. clone the framework into `kg-build-system/`;
2. `kbs init graph` — copy the project template and create the notebook;
3. `uv sync` in `graph/`;
4. `kbs check --project project` and `kbs workflow --project project`;
5. `pytest -q`, which on a fresh project fails on the two design-record tests by
   design: the template demands an answered `START-HERE.md` and a graph purpose.
6. encode the user's answer in `START-HERE.md` section 1 and in the graph
   declaration's purpose and limitations, then re-run `pytest` until green.

The layout it produces:

```
<project>/
  kg-build-system/   the framework checkout
  graph/             the project: project/, notebook/, tests/
```

The plugin does not build the graph itself. It fixes the first interaction so
the agent meets the framework's own order, and the framework's checks are what
decide whether the project is valid.

## Install

Add the plugin directory to the global `opencode.jsonc`:

```jsonc
{
  "plugins": [
    "/home/paul/Repos/kg-build-system/plugin"
  ]
}
```

Options (all optional):

```jsonc
{
  "plugins": [
    {
      "package": "/home/paul/Repos/kg-build-system/plugin",
      "options": {
        "frameworkUrl": "https://github.com/kpto/kg-build-system",
        "frameworkDirectory": "kg-build-system",
        "projectDirectory": "graph"
      }
    }
  ]
}
```

## Why a command and not a skill

A skill is advertised and the model chooses it; a command is a deliberate entry
point the user invokes. `/kbs_init` is the first step of the user story, so it is
a command. The design skill — how to change declarations rather than artifacts —
belongs on top of it: it is attached when design work starts, while the five
invariants ride every request.

## Viewer ↔ session queue

The console has no OpenCode dependency. It accepts `POST /api/request` with
`{ text, sessionID?, kind?, subject? }` and writes one file into
`.kbs/requests/<id>.json` under the project root. The plugin polls that
directory, claims a file by renaming it to `.processing`, prompts the session
(`sessionID` if given, otherwise the newest root session in the project), and
renames it to `.done.json` (or `.failed.json` with the error logged).

This is the bridge the viewer uses later: it posts a request, and the session
answers with the graph and the declarations in context.
