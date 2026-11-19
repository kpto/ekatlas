import { readdir } from "node:fs/promises"

import { Plugin } from "@opencode/plugin"

/**
 * The entry point for a kg-build-system project.
 *
 * The plugin adds one command, `/kbs_init`, and it expects to run in an empty
 * directory. It does not build anything itself: it hands the agent a fixed
 * sequence so the first interaction with the framework is the one the framework
 * documents, not an improvised one.
 */

type Options = {
  frameworkUrl?: string
  frameworkDirectory?: string
  projectDirectory?: string
}

const DEFAULT_URL = "https://github.com/kpto/kg-build-system"
const DEFAULT_FRAMEWORK_DIRECTORY = "kg-build-system"
const DEFAULT_PROJECT_DIRECTORY = "graph"

function instructions(
  frameworkUrl: string,
  frameworkDirectory: string,
  projectDirectory: string,
  request: string,
): string {
  const extra = request.trim()
    ? `\nThe user also said: ${request.trim()}\n`
    : ""
  return `Initialise a kg-build-system project in this empty directory.
${extra}
A graph is an argument, so start with the argument. Before you run anything,
ask the user this, and wait for the answer:

  "What should this graph be for? Tell me the question it should answer, who
   will use it, and one thing it must not claim."

Do not run a command until the user answers. If the request above already
states the question, the user and what it must not claim, do not ask again; use
it. If the answer cannot fill the purpose the project's tests demand, ask
exactly one follow-up and then proceed with what you have; do not invent a
purpose on the user's behalf.

This is a declaration-first framework. The declaration is the product and the
build is replaceable. Read its philosophy after step 1 with
\`uv run --project ${frameworkDirectory} kbs guide\`.

Preconditions, after the user answers:
1. Run \`ls -A\`. If anything is listed, stop and say that /kbs_init expects an
   empty directory. Do not delete or move what is there.
2. If \`uv\` is not on PATH, stop and say so.

Steps, in order:
1. \`git clone ${frameworkUrl} ${frameworkDirectory}\`
2. \`uv run --project ${frameworkDirectory} kbs init ${projectDirectory}\`
3. \`cd ${projectDirectory} && uv sync\`
4. \`uv run kbs check --project project\`
5. \`uv run kbs workflow --project project\`
6. \`uv run pytest -q\`

Step 6 is expected to fail on a fresh project: the template's tests demand an
answered START-HERE.md and a graph declaration with a purpose. That failure is
the next task, not a defect.

Then encode the user's answer, and only their answer:
- fill section 1 of \`START-HERE.md\` in their words: the question, the user,
  and what the graph must not claim;
- replace the placeholder purpose in \`${projectDirectory}/project/graph/graph.py\`
  with the same purpose, keeping the declaration's existing shape;
- add a limitation for the thing the user said it must not claim;
- rerun \`uv run pytest -q\`. Stop when it is green, or when only the user can
  decide what to write. Never edit the tests, the template or the notebook to
  make a check pass.

Rules:
- Report every command with its exit status. Stop at the first failure and quote
  the failing output rather than retrying with a different command.
- Never edit a built artifact, generated notebook view or lockfile to make a step
  pass. If a check fails, read the declaration it names and change that.
- Do not invent files the template does not contain. The template is the
  starting point; the user's graph is written later.
- Finish with: the project path, \`uv run kbs notebook status\`, the two
  failing design tests, and the single next command the user should run.`
}

export default Plugin.define({
  id: "kbs",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as Options
    const frameworkUrl = options.frameworkUrl ?? DEFAULT_URL
    const frameworkDirectory =
      options.frameworkDirectory ?? DEFAULT_FRAMEWORK_DIRECTORY
    const projectDirectory =
      options.projectDirectory ?? DEFAULT_PROJECT_DIRECTORY
    const directory = ctx.location.directory

    await ctx.command.transform((editor) => {
      editor.add({
        name: "kbs_init",
        description:
          "Ask what the graph is for, then initialise a kg-build-system project in the current empty directory",
        execute: async ({ sessionID, prompt, delivery }) => {
          let entries: string[]
          try {
            entries = await readdir(directory)
          } catch (error) {
            throw new Error(`cannot read ${directory}: ${String(error)}`)
          }
          if (entries.length > 0) {
            const listed = entries.slice(0, 6).join(", ")
            throw new Error(
              `/kbs_init expects an empty directory; ${directory} contains ${listed}`,
            )
          }
          await ctx.session.prompt({
            sessionID,
            text: instructions(
              frameworkUrl,
              frameworkDirectory,
              projectDirectory,
              prompt.text,
            ),
            delivery,
          })
        },
      })
    })
  },
})
